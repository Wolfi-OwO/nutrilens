import { MAX_DISPLAY_NAME_LENGTH } from '../lib/input-limits.ts';
import argon2 from 'argon2';

import type { DatabaseConnectionPool } from '../database/connection.ts';
import {
    BadRequestError,
    ConflictError,
    ForbiddenError,
    LoginRejectedError,
    NotFoundError,
    UnauthorizedError,
} from '../lib/errors.ts';
import { normalizeAvatar } from '../lib/normalize-avatar.ts';
import type { User } from '../models/user.model.ts';
import { AdminAuditLogRepository } from '../repository/admin-audit-log.repository.ts';
import type { SearchUsersFilters, UserDataExport } from '../repository/user.repository.ts';
import { UserRepository } from '../repository/user.repository.ts';

// Verified against a real hash whether or not the account was found, so a
// login attempt against a nonexistent email takes the same time as one
// against a real email with a wrong password — otherwise argon2.verify's cost
// leaks account existence through response timing.
const DUMMY_PASSWORD_HASH = await argon2.hash('nutrilens-timing-safety-dummy');

/** What the browser puts in front of the password proof it derives (application/client/src/lib/password-proof.ts). */
const PROOF_PREFIX = 'pw1$';
const schemeOf = (password: string): 'legacy' | 'v1' =>
    password.startsWith(PROOF_PREFIX) ? 'v1' : 'legacy';

const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 8;

function assertDisplayNameLength(name: string): void {
    if (name.length > MAX_DISPLAY_NAME_LENGTH) {
        throw new BadRequestError(`displayName must be at most ${MAX_DISPLAY_NAME_LENGTH} characters.`);
    }
}

/**
 * Deliberately not a regex. `^[^\s@]+@[^\s@]+\.[^\s@]+$`-style patterns let
 * the local and domain parts both match `.` characters, so a string with
 * many repeated `@`/`.` characters has an exponential number of ways to
 * fail the match — a ReDoS on untrusted input (CodeQL flagged this as a
 * high-severity finding). Plain index/slice checks are linear by
 * construction; there's no backtracking to exploit.
 *
 * @param email - The candidate address.
 * @returns Whether `email` looks like a valid, well-formed address.
 */
function isValidEmail(email: string): boolean {
    if (email.length === 0 || email.length > MAX_EMAIL_LENGTH || /\s/.test(email)) {
        return false;
    }
    const atIndex = email.indexOf('@');
    if (atIndex <= 0 || email.indexOf('@', atIndex + 1) !== -1) {
        return false;
    }
    const domain = email.slice(atIndex + 1);
    const dotIndex = domain.indexOf('.');
    return dotIndex > 0 && dotIndex < domain.length - 1;
}

/** Postgres unique_violation — see https://www.postgresql.org/docs/current/errcodes-appendix.html */
const UNIQUE_VIOLATION = '23505';

/**
 * @param error - The value caught from a failed query.
 * @returns Whether `error` is a Postgres unique-constraint violation.
 */
function isUniqueViolation(error: unknown): boolean {
    return (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === UNIQUE_VIOLATION
    );
}

export interface RegisterUserInput {
    email: string;
    password: string;
    displayName: string;
}

export type PublicUser = Omit<User, 'passwordHash'>;

/**
 * @param user - The full domain user, including its password hash.
 * @returns The same user with `passwordHash` stripped, safe to return to a client.
 */
function toPublicUser(user: User): PublicUser {
    const { passwordHash: _passwordHash, ...publicUser } = user;
    return publicUser;
}

export interface SearchUsersResult {
    users: PublicUser[];
    total: number;
}

export interface UpdateUserRoleStatusInput {
    role?: User['role'] | undefined;
    status?: 'active' | 'suspended' | undefined;
}

export class UserService {
    readonly #repository: UserRepository;
    readonly #pool: DatabaseConnectionPool;

    /**
     * @param repository - The data-access layer for the `users` table.
     * @param pool - The connection pool, used to run
     *   {@link changeUserRoleStatus} in a transaction — the role/status
     *   update and its audit-log entry must commit together or not at all.
     */
    public constructor(repository: UserRepository, pool: DatabaseConnectionPool) {
        this.#repository = repository;
        this.#pool = pool;
    }

    /**
     * Validates and creates a new account with a hashed password.
     *
     * @param input - The registration form fields.
     * @returns The newly created account, without its password hash.
     * @throws {BadRequestError} If any field fails validation.
     * @throws {ConflictError} If an account with `input.email` already exists.
     */
    public async registerUser(input: RegisterUserInput): Promise<PublicUser> {
        const email = input.email.trim().toLowerCase();
        const displayName = input.displayName.trim();

        if (!isValidEmail(email)) {
            throw new BadRequestError('email must be a valid email address.');
        }
        if (input.password.length < MIN_PASSWORD_LENGTH) {
            throw new BadRequestError(
                `password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
            );
        }
        if (displayName.length === 0) {
            throw new BadRequestError('displayName must not be empty.');
        }
        assertDisplayNameLength(displayName);

        const passwordHash = await argon2.hash(input.password);
        const passwordScheme = schemeOf(input.password);

        try {
            const user = await this.#repository.create({ email, passwordHash, passwordScheme, displayName });
            return toPublicUser(user);
        } catch (error) {
            // The UNIQUE constraint on users.email is the source of truth — a
            // findByEmail-then-insert check would race under concurrent
            // requests, so we let the database reject the duplicate.
            if (isUniqueViolation(error)) {
                throw new ConflictError(`An account with email ${email} already exists.`);
            }
            throw error;
        }
    }

    /**
     * Verifies an email/password pair and returns the account on success.
     *
     * @param email - The address to look up.
     * @param password - The plaintext password to verify.
     * @returns The authenticated account, without its password hash.
     * @throws {UnauthorizedError} If the email is unknown, the password is
     *   wrong, or the account is not active — always the same message and,
     *   modulo the database lookup itself, the same shape of work either way,
     *   so a client can't distinguish "no such account" from "wrong password".
     */
    public async authenticateUser(
        email: string,
        password: string,
        legacyPassword?: string,
    ): Promise<PublicUser> {
        const user = await this.#repository.findByEmail(email.trim().toLowerCase());

        let passwordMatches = await argon2.verify(user?.passwordHash ?? DUMMY_PASSWORD_HASH, password);
        // An account whose password is still stored as typed is checked with the typed password the page sends on
        // its one retry, and is re-stored as a proof on this very sign-in, so the retry never happens again.
        if (
            !passwordMatches &&
            legacyPassword &&
            user?.passwordHash &&
            (await this.#repository.passwordScheme(user.id)) === 'legacy'
        ) {
            passwordMatches = await argon2.verify(user.passwordHash, legacyPassword);
            if (passwordMatches && schemeOf(password) === 'v1')
                await this.#repository.setPasswordHash(user.id, await argon2.hash(password), 'v1');
        }

        if (!user || !passwordMatches || user.status !== 'active') {
            throw new LoginRejectedError(
                'Invalid email or password.',
                await this.#repository.anyLegacyPassword(),
            );
        }

        return toPublicUser(user);
    }

    /**
     * @param id - The id from a verified access token's `sub` claim.
     * @returns The account, without its password hash.
     * @throws {NotFoundError} If the account no longer exists — the token
     *   outlived the account it was issued for (e.g. deleted since login).
     */
    public async getUserById(id: string): Promise<PublicUser> {
        const user = await this.#repository.findById(id);
        if (!user) {
            throw new NotFoundError('Account not found.');
        }
        return toPublicUser(user);
    }

    /**
     * The admin user-listing/search endpoint's backing call (#100, UC-63).
     * Admin-only — see `middlewares/auth.ts`'s `requireRole('admin')` on
     * the route this backs.
     *
     * @param filters - Search term, role/status filters, and page/pageSize
     *   (already validated — see `schemas/users.schemas.ts`).
     * @returns The matching page of users (without password hashes) and
     *   the total match count.
     */
    public async searchUsers(filters: SearchUsersFilters): Promise<SearchUsersResult> {
        const result = await this.#repository.search(filters);
        return { users: result.users.map(toPublicUser), total: result.total };
    }

    /**
     * Changes a user's role and/or status (#101, UC-65), enforcing both
     * lockout guards from `organizational/access-control.md` and writing
     * one `admin_audit_log` entry per field actually changed — all inside
     * one transaction, so a change can never commit without its audit
     * entry or vice versa.
     *
     * @param actorId - The admin performing the change (from the caller's
     *   verified session, never the request body).
     * @param targetUserId - The account being changed.
     * @param input - The field(s) to change; at least one is required
     *   (enforced structurally by `updateUserRoleStatusBodySchema`).
     * @returns The updated account, without its password hash.
     * @throws {NotFoundError} If `targetUserId` doesn't exist.
     * @throws {ForbiddenError} If an admin tries to suspend their own account.
     * @throws {ConflictError} If the change would leave zero active admins.
     */
    public async changeUserRoleStatus(
        actorId: string,
        targetUserId: string,
        input: UpdateUserRoleStatusInput,
    ): Promise<PublicUser> {
        if (targetUserId === actorId && input.status === 'suspended') {
            throw new ForbiddenError('You cannot suspend your own account.');
        }

        return this.#pool.transaction(async (client) => {
            const repository = new UserRepository(client);
            const auditLog = new AdminAuditLogRepository(client);

            const before = await repository.findById(targetUserId);
            if (!before) {
                throw new NotFoundError('Account not found.');
            }

            const demotingFromAdmin = input.role !== undefined && input.role !== 'admin' && before.role === 'admin';
            const suspendingAdmin =
                input.status !== undefined && input.status !== 'active' && before.role === 'admin';
            if ((demotingFromAdmin || suspendingAdmin) && before.status === 'active') {
                const remainingActiveAdmins = await repository.countActiveAdmins(targetUserId);
                if (remainingActiveAdmins === 0) {
                    throw new ConflictError('This is the last active admin — the change was refused.');
                }
            }

            const after = await repository.updateRoleStatus(targetUserId, input);
            if (!after) {
                throw new NotFoundError('Account not found.');
            }

            if (input.role !== undefined && input.role !== before.role) {
                await auditLog.create({
                    actorId,
                    targetUserId,
                    action: 'role_change',
                    previousValue: before.role,
                    newValue: input.role,
                });
            }
            if (input.status !== undefined && input.status !== before.status) {
                await auditLog.create({
                    actorId,
                    targetUserId,
                    action: 'status_change',
                    previousValue: before.status,
                    newValue: input.status,
                });
            }

            return toPublicUser(after);
        });
    }

    /**
     * Self-service profile edit (`PATCH /users/me`) — `displayName` only;
     * email/role/status stay read-only from this endpoint on purpose (email
     * edits would need re-verification and a uniqueness race check that's
     * out of scope here; role/status stay admin-only via
     * `changeUserRoleStatus`).
     *
     * @param userId - The caller's own id (from their verified token).
     * @param displayName - The new display name.
     * @returns The updated account, without its password hash.
     * @throws {BadRequestError} If `displayName` is empty after trimming.
     * @throws {NotFoundError} If the account no longer exists.
     */
    public async updateProfile(userId: string, displayName: string): Promise<PublicUser> {
        const trimmed = displayName.trim();
        if (trimmed.length === 0) {
            throw new BadRequestError('displayName must not be empty.');
        }
        assertDisplayNameLength(trimmed);

        const user = await this.#repository.updateDisplayName(userId, trimmed);
        if (!user) {
            throw new NotFoundError('Account not found.');
        }
        return toPublicUser(user);
    }

    /**
     * Sets the caller's own avatar from uploaded image bytes (`POST
     * /users/me/avatar`) — normalizes to a fixed-size webp first.
     *
     * @param userId - The caller's own id.
     * @param imageBytes - The raw uploaded file bytes.
     * @returns The updated account, without its password hash.
     * @throws {BadRequestError} If `imageBytes` isn't a readable image.
     * @throws {NotFoundError} If the account no longer exists.
     */
    public async setAvatar(userId: string, imageBytes: Buffer): Promise<PublicUser> {
        const normalized = await normalizeAvatar(imageBytes);
        if (!normalized) {
            throw new BadRequestError('Uploaded file is not a readable image.');
        }

        const user = await this.#repository.setAvatarUpload(userId, normalized);
        if (!user) {
            throw new NotFoundError('Account not found.');
        }
        return toPublicUser(user);
    }

    /**
     * Removes the caller's own uploaded avatar (`DELETE /users/me/avatar`)
     * — a still-linked provider avatar, if any, then takes over (see
     * `user.model.ts`'s `toAvatarUrl`).
     *
     * @param userId - The caller's own id.
     * @returns The updated account, without its password hash.
     * @throws {NotFoundError} If the account no longer exists.
     */
    public async clearAvatar(userId: string): Promise<PublicUser> {
        const user = await this.#repository.clearAvatarUpload(userId);
        if (!user) {
            throw new NotFoundError('Account not found.');
        }
        return toPublicUser(user);
    }

    /**
     * The `GET /users/:id/avatar` handler's backing call.
     *
     * @param userId - The account whose avatar bytes to fetch.
     * @returns The raw image bytes, or `undefined` if the account has no
     *   avatar of its own (upload or Microsoft-provider image) or doesn't exist.
     */
    public async getAvatarBytes(userId: string): Promise<Buffer | undefined> {
        return this.#repository.findAvatarBytes(userId);
    }

    /**
     * Self-service account deletion (GDPR Art. 17 — right to erasure). Requires
     * password confirmation if the account has a password; OAuth-only accounts
     * skip this since login already proved their identity (the requireAuth
     * middleware is the auth gate here).
     *
     * All related data (diet plans, meal logs, weight entries, OAuth provider
     * links) cascades delete. Admin audit logs are anonymised (actor/target
     * references set to NULL) rather than deleted, preserving audit history
     * while respecting the right to erasure.
     *
     * @param userId - The user deleting their own account (from verified token).
     * @param passwordInput - The password to verify, or undefined if the account
     *   has no password (OAuth-only).
     * @returns void on success.
     * @throws {UnauthorizedError} If password verification fails or a password
     *   is required but not provided.
     * @throws {NotFoundError} If the account no longer exists.
     */
    public async deleteAccount(
        userId: string,
        passwordInput?: string,
        legacyInput?: string,
    ): Promise<void> {
        // Guard against the account disappearing between auth and deletion.
        const user = await this.#repository.findById(userId);
        if (!user) {
            throw new NotFoundError('Account not found.');
        }

        // Password confirmation is required only if the account has a password
        // (i.e., not an OAuth-only account). OAuth-only users proved their
        // identity via OAuth provider to get into a logged-in state; we don't
        // ask for a password they don't have.
        if (user.passwordHash !== null) {
            if (!passwordInput) {
                throw new UnauthorizedError('Password required to delete this account.');
            }

            const proofMatches = await argon2.verify(user.passwordHash, passwordInput);
            const typedMatches =
                !proofMatches &&
                !!legacyInput &&
                (await this.#repository.passwordScheme(userId)) === 'legacy' &&
                (await argon2.verify(user.passwordHash, legacyInput));
            if (!proofMatches && !typedMatches) {
                throw new LoginRejectedError(
                    'Invalid password.',
                    await this.#repository.anyLegacyPassword(),
                );
            }
        }

        // Delete the user and cascade all related data.
        await this.#pool.transaction(async (client) => {
            const repository = new UserRepository(client);
            const deleted = await repository.deleteById(userId);
            if (!deleted) {
                throw new NotFoundError('Account not found.');
            }
        });
    }

    /**
     * Exports all user data for GDPR Art. 20 (data portability). Returns the
     * user's profile (without password hash), linked OAuth providers, diet
     * plans, meal logs with their items, and weight entries.
     *
     * @param userId - The user exporting their own data (from verified token).
     * @returns The user's complete data snapshot, or undefined if the account
     *   no longer exists.
     */
    public async exportUserData(userId: string): Promise<UserDataExport | undefined> {
        return this.#repository.exportUserData(userId);
    }
}
