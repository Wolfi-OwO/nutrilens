import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Check } from 'lucide-react';
import { FormattedDate, FormattedMessage, useIntl } from 'react-intl';
import type { IntlShape } from 'react-intl';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useUpdateProfile } from '@/hooks/use-profile';
import { ApiError } from '@/lib/api-client';
import type { PublicUser } from '@/types/api';
import { STATUS_BADGE_VARIANT } from './helpers';

// Rebuilt per render from the active locale — zod bakes messages in at schema
// construction time. Same reasoning as login.tsx.
export function buildProfileSchema(intl: IntlShape) {
    return z.object({
        displayName: z.string().min(1, intl.formatMessage({ id: 'profile.displayNameRequired' })),
    });
}

export function ProfileInfoCard({
    user,
    onUpdate,
}: {
    user: PublicUser;
    onUpdate: (u: PublicUser) => void;
}) {
    const intl = useIntl();
    const updateProfile = useUpdateProfile();
    const [formError, setFormError] = useState<string | null>(null);
    // Tracks whether the *last* submit succeeded, separate from isDirty —
    // isDirty alone can't tell "never touched" from "just saved", and the
    // save/dirty state has to say which of those it is.
    const [justSaved, setJustSaved] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        trigger,
        formState: { errors, isSubmitting, isDirty },
    } = useForm<ProfileForm>({
        resolver: zodResolver(buildProfileSchema(intl)),
        defaultValues: { displayName: user.displayName },
        // react-hook-form's actual default is onSubmit-only — a blurred
        // empty field showed no error until the button was pressed.
        // `reValidateMode` (checked directly against the installed RHF
        // build, its own docs undersell this) only takes effect for a field
        // that has already been submitted once; before a first submit,
        // mode:'onBlur' alone governs, and it fires on blur only, not on
        // every keystroke — measured live: typing a fix after a blur error
        // left the stale error on screen until the field blurred again. The
        // manual trigger() below on the fixed value's onChange is what
        // actually clears it live.
        mode: 'onBlur',
    });

    const onSubmit = async (values: ProfileForm) => {
        setFormError(null);
        try {
            const updated = await updateProfile.mutateAsync(values.displayName);
            onUpdate(updated);
            // react-hook-form's `defaultValues` are captured at mount, so
            // isDirty would stay true forever after a successful save
            // without re-baselining it here.
            reset({ displayName: updated.displayName });
            setJustSaved(true);
        } catch (error) {
            setFormError(
                error instanceof ApiError
                    ? error.message
                    : intl.formatMessage({ id: 'common.genericError' }),
            );
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <FormattedMessage id="profile.info" />
                </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
                <form
                    onSubmit={(e) => void handleSubmit(onSubmit)(e)}
                    className="flex flex-col gap-4"
                    noValidate
                >
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="displayName">
                            <FormattedMessage id="profile.displayName" />
                        </Label>
                        <Input
                            id="displayName"
                            autoComplete="name"
                            aria-invalid={!!errors.displayName}
                            aria-describedby={errors.displayName ? 'displayName-error' : undefined}
                            {...register('displayName', {
                                onChange: () => {
                                    setJustSaved(false);
                                    // Once the field is already showing an
                                    // error, re-check on every keystroke so
                                    // a fix clears it immediately instead of
                                    // waiting for the next blur.
                                    if (errors.displayName) void trigger('displayName');
                                },
                            })}
                        />
                        {errors.displayName && (
                            <p id="displayName-error" className="text-sm text-destructive">
                                {errors.displayName.message}
                            </p>
                        )}
                    </div>

                    {formError && (
                        <p
                            role="alert"
                            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive-strong"
                        >
                            {formError}
                        </p>
                    )}

                    <div className="flex items-center gap-3">
                        <Button type="submit" disabled={isSubmitting || !isDirty} className="w-fit">
                            <FormattedMessage
                                id={isSubmitting ? 'common.saving' : 'common.saveChanges'}
                            />
                        </Button>
                        {/* Dirty/saved state must be visible without relying on the
                            button's disabled colour alone. */}
                        {isDirty ? (
                            <span className="text-xs font-medium text-muted-foreground">
                                <FormattedMessage id="profile.unsavedChanges" />
                            </span>
                        ) : (
                            justSaved && (
                                <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                                    <Check size={14} strokeWidth={2.5} className="text-accent" />
                                    <FormattedMessage id="profile.saved" />
                                </span>
                            )
                        )}
                    </div>
                </form>

                {/*
                    No password-change UI here — for anyone, not just OAuth-only
                    accounts. apps/api has no change-password endpoint at all yet
                    (only email/password + displayName at registration), so there's
                    nothing this form could call; adding one is backend scope.
                */}
                <dl className="grid grid-cols-1 gap-4 border-t border-border pt-5 sm:grid-cols-2">
                    <div>
                        <dt className="text-xs font-medium text-muted-foreground">
                            <FormattedMessage id="profile.email" />
                        </dt>
                        <dd className="mt-1 text-sm text-foreground">{user.email}</dd>
                    </div>
                    <div>
                        <dt className="text-xs font-medium text-muted-foreground">
                            <FormattedMessage id="profile.role" />
                        </dt>
                        <dd className="mt-1">
                            <Badge variant="neutral">
                                <FormattedMessage id={`role.${user.role}`} />
                            </Badge>
                        </dd>
                    </div>
                    <div>
                        <dt className="text-xs font-medium text-muted-foreground">
                            <FormattedMessage id="profile.status" />
                        </dt>
                        <dd className="mt-1">
                            <Badge variant={STATUS_BADGE_VARIANT[user.status]}>
                                <FormattedMessage id={`status.${user.status}`} />
                            </Badge>
                        </dd>
                    </div>
                    <div>
                        <dt className="text-xs font-medium text-muted-foreground">
                            <FormattedMessage id="profile.memberSince" />
                        </dt>
                        <dd className="mt-1 text-sm text-foreground">
                            <FormattedDate
                                value={user.createdAt}
                                year="numeric"
                                month="long"
                                day="numeric"
                            />
                        </dd>
                    </div>
                </dl>
            </CardContent>
        </Card>
    );
}

export type ProfileForm = z.infer<ReturnType<typeof buildProfileSchema>>;
