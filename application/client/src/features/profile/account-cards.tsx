import { useRef, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { useRemoveAvatar, useUploadAvatar } from '@/hooks/use-profile';
import { ApiError } from '@/lib/api-client';
import { useTheme, type Theme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { PublicUser } from '@/types/api';
import { MAX_AVATAR_BYTES, avatarSourceCaptionId } from './helpers';

// Appearance + profile-time settings. Theme lives in lib/theme; the guide
// replay just drops the per-user completion flag and lets OnboardingTutorial's
// own open prop take it from there.
export function PreferencesCard({ onReplayGuide }: { onReplayGuide: () => void }) {
    const { theme, setTheme } = useTheme();

    const themes: { value: Theme; labelId: string; icon: LucideIcon }[] = [
        { value: 'light', labelId: 'profile.theme.light', icon: Sun },
        { value: 'dark', labelId: 'profile.theme.dark', icon: Moon },
        { value: 'system', labelId: 'profile.theme.system', icon: Monitor },
    ];

    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <FormattedMessage id="profile.preferences" />
                </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
                <div>
                    <Label className="text-muted-foreground">
                        <FormattedMessage id="profile.appearance" />
                    </Label>
                    <div className="mt-2 flex flex-wrap gap-2">
                        {themes.map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                onClick={() => setTheme(option.value)}
                                className={cn(
                                    // hover:bg-primary-hover, not hover:bg-primary/90: an
                                    // alpha hover composites with whatever sits behind the
                                    // button rather than being backdrop-independent — the
                                    // exact failure mode button.tsx's own comment documents.
                                    'inline-flex items-center gap-2 rounded-full border border-input px-4 py-2 pointer-coarse:min-h-[44px] text-sm font-medium transition-colors hover:bg-muted',
                                    theme === option.value &&
                                        'border-primary bg-primary text-primary-foreground hover:bg-primary-hover',
                                )}
                            >
                                <option.icon size={16} strokeWidth={2} />
                                <FormattedMessage id={option.labelId} />
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-4">
                    <div>
                        <p className="text-sm font-medium text-foreground">
                            <FormattedMessage id="profile.replayGuideTitle" />
                        </p>
                        <p className="text-xs text-muted-foreground">
                            <FormattedMessage id="profile.replayGuideBody" />
                        </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={onReplayGuide}>
                        <FormattedMessage id="profile.replayGuide" />
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}

// Hero section — the avatar and display name are the frozen, must-stay-
// visible identity of this page (see the task's hard constraints), so they
// render as large, unconditional heading content here rather than being
// buried in the edit form below.
export function AvatarCard({
    user,
    onUpdate,
}: {
    user: PublicUser;
    onUpdate: (u: PublicUser) => void;
}) {
    const intl = useIntl();
    const uploadAvatar = useUploadAvatar();
    const removeAvatar = useRemoveAvatar();
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const captionId = avatarSourceCaptionId(user);
    const pending = uploadAvatar.isPending || removeAvatar.isPending;

    const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = ''; // reset so picking the same file twice still fires onChange
        if (!file) return;

        setError(null);
        if (file.size > MAX_AVATAR_BYTES) {
            setError(intl.formatMessage({ id: 'profile.avatar.tooLarge' }));
            return;
        }

        uploadAvatar.mutate(file, {
            onSuccess: onUpdate,
            onError: (err) => {
                setError(
                    err instanceof ApiError
                        ? err.message
                        : intl.formatMessage({ id: 'profile.avatar.uploadFailed' }),
                );
            },
        });
    };

    return (
        <Card>
            <CardContent className="flex flex-col items-center gap-6 pt-6 text-center sm:flex-row sm:items-center sm:text-left">
                <Avatar name={user.displayName} seed={user.id} src={user.avatarUrl} size="xl" />
                <div className="flex flex-1 flex-col items-center gap-3 sm:items-start">
                    <div>
                        <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
                            {user.displayName}
                        </h2>
                        <p className="mt-0.5 text-sm text-muted-foreground">{user.email}</p>
                        {captionId && (
                            <p className="mt-1 text-xs font-semibold text-muted-foreground">
                                <FormattedMessage id={captionId} />
                            </p>
                        )}
                    </div>
                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={pending}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <FormattedMessage
                                id={
                                    uploadAvatar.isPending
                                        ? 'profile.avatar.uploading'
                                        : 'profile.avatar.change'
                                }
                            />
                        </Button>
                        {user.avatarUploaded && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={pending}
                                onClick={() => {
                                    setError(null);
                                    removeAvatar.mutate(undefined, {
                                        onSuccess: onUpdate,
                                        onError: (err) => {
                                            setError(
                                                err instanceof ApiError
                                                    ? err.message
                                                    : intl.formatMessage({
                                                          id: 'common.genericError',
                                                      }),
                                            );
                                        },
                                    });
                                }}
                            >
                                <FormattedMessage
                                    id={
                                        removeAvatar.isPending
                                            ? 'profile.avatar.removing'
                                            : 'profile.avatar.remove'
                                    }
                                />
                            </Button>
                        )}
                    </div>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={onFileChange}
                        className="hidden"
                        aria-label={intl.formatMessage({ id: 'profile.avatar.uploadLabel' })}
                    />
                    {error && <p className="text-sm text-destructive">{error}</p>}
                </div>
            </CardContent>
        </Card>
    );
}
