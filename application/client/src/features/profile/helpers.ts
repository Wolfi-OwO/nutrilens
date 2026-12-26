import type { IntlShape } from 'react-intl';
import type { PublicUser } from '@/types/api';

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

// `intl.formatDate`, not `toLocaleDateString(undefined, …)`: the app's language
// is a stored choice that need not match the browser's, and `undefined` follows
// the browser.
export function formatDate(iso: string, intl: IntlShape): string {
    return intl.formatDate(iso, { year: 'numeric', month: 'long', day: 'numeric' });
}

/**
 * Substring matching on a whole URL is not a host check —
 * `https://evil.example/?x=googleusercontent.com` passes it. CodeQL flagged
 * exactly that here (js/incomplete-url-substring-sanitization). Parse the URL
 * and match the hostname, anchoring the suffix on a dot so `notgoogle.com`
 * cannot pass as `google.com`. A relative `avatarUrl` (our own upload route)
 * resolves against the current origin and matches nothing here.
 */
export function isFromHost(url: string, domain: string): boolean {
    let hostname: string;
    try {
        hostname = new URL(url, window.location.origin).hostname;
    } catch {
        return false;
    }
    return hostname === domain || hostname.endsWith(`.${domain}`);
}

/**
 * `avatarUrl`/`avatarUploaded` (see application's `toAvatarUrl`) already fully
 * determine which of the four sources is live — never re-derive this from
 * anything else. An own upload always wins; between the two provider
 * sources, only GitHub/Google hot-link to their own domain, so a same-origin
 * `avatarUrl` that isn't an upload can only be Microsoft's Graph photo.
 */
export function avatarSourceCaptionId(user: PublicUser): string | null {
    if (!user.avatarUrl) return null;
    if (user.avatarUploaded) return 'profile.avatar.uploaded';
    if (isFromHost(user.avatarUrl, 'githubusercontent.com')) return 'profile.avatar.fromGitHub';
    if (
        isFromHost(user.avatarUrl, 'googleusercontent.com') ||
        isFromHost(user.avatarUrl, 'google.com')
    ) {
        return 'profile.avatar.fromGoogle';
    }
    return 'profile.avatar.fromMicrosoft';
}

// Maps status -> the shared Badge primitive's variant, replacing a local
// hand-rolled pill (and its own bg-primary/10 text-primary-strong /
// bg-destructive/10 text-destructive-strong classes) that duplicated exactly
// what components/ui/badge.tsx now provides. "active" maps to "info" rather
// than "success": this app's semantics reserve green for macro "on target",
// not account state, and Badge's info variant is the same primary-tinted
// pairing the old inline style used.
export const STATUS_BADGE_VARIANT: Record<PublicUser['status'], 'info' | 'danger' | 'neutral'> = {
    active: 'info',
    suspended: 'danger',
    deleted: 'neutral',
};
