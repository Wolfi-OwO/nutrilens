import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Beef, Droplet, Wheat } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { MacroBar } from '@/components/dashboard/macro-bar';
import { PasswordInput } from '@/components/auth/password-input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useActiveDietPlan } from '@/hooks/use-active-diet-plan';
import { useAuth } from '@/hooks/use-auth';
import { useDeleteAccount, useExportData } from '@/hooks/use-profile';
import { ApiError } from '@/lib/api-client';

// Show the active plan's daily targets at a glance; there's no edit form here
// because /plan is the single owner of plan changes (one owner per job).
export function PlanTargetsCard() {
    const dietPlan = useActiveDietPlan();

    if (dietPlan.isLoading) {
        return (
            <Card>
                <CardContent className="space-y-3 pt-6">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-full" />
                </CardContent>
            </Card>
        );
    }

    if (!dietPlan.data) return null;

    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <FormattedMessage id="profile.dailyTargets" />
                </CardTitle>
            </CardHeader>
            <CardContent>
                <p className="mb-3 text-sm text-muted-foreground">
                    <FormattedMessage
                        id="profile.dailyTargetsValue"
                        values={{ calories: dietPlan.data.dailyCalorieTarget }}
                    />
                </p>
                <div className="space-y-3">
                    <MacroBar
                        labelId="macro.protein"
                        icon={Beef}
                        consumed={0}
                        target={dietPlan.data.proteinTargetGrams}
                        barClassName="bg-chart-protein"
                        iconClassName="bg-chart-protein/15 text-chart-protein"
                    />
                    <MacroBar
                        labelId="macro.carbs"
                        icon={Wheat}
                        consumed={0}
                        target={dietPlan.data.carbTargetGrams}
                        barClassName="bg-chart-carb"
                        iconClassName="bg-chart-carb/15 text-chart-carb"
                    />
                    <MacroBar
                        labelId="macro.fat"
                        icon={Droplet}
                        consumed={0}
                        target={dietPlan.data.fatTargetGrams}
                        barClassName="bg-chart-fat"
                        iconClassName="bg-chart-fat/15 text-chart-fat"
                    />
                </div>
            </CardContent>
        </Card>
    );
}

// No endpoint exists yet to list a user's linked OAuth providers (only
// GET /auth/providers, which lists providers the *app* has configured, not
// which ones *this account* has linked — see repository/auth-provider.repository.ts,
// which has no listByUserId). Rather than fake a list from the avatar URL
// (a user who uploaded a photo after linking GitHub would then wrongly show
// as having no linked accounts), this section states that plainly instead
// of guessing.
export function ConnectedAccountsCard() {
    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <FormattedMessage id="profile.connectedAccounts" />
                </CardTitle>
            </CardHeader>
            <CardContent>
                <p className="text-base text-muted-foreground">
                    <FormattedMessage id="profile.connectedAccountsBody" />
                </p>
            </CardContent>
        </Card>
    );
}

// GDPR Art. 17 (erasure) and Art. 20 (portability) self-service — see
// useExportData/useDeleteAccount in hooks/use-profile.ts. No dialog
// primitive exists in this codebase (components/ui has no Dialog), so the
// delete confirmation expands inline in the card rather than pulling in a
// new dependency for one destructive action. A typed "DELETE" confirmation
// plus an optional password field (required server-side only for
// password-based accounts — see deleteAccountHandler in application) guards
// against a misclick on an irreversible action.
export function DataPrivacyCard() {
    const intl = useIntl();
    const exportData = useExportData();
    const deleteAccount = useDeleteAccount();
    const { logout } = useAuth();
    const navigate = useNavigate();

    const [confirming, setConfirming] = useState(false);
    const [password, setPassword] = useState('');
    const [confirmText, setConfirmText] = useState('');
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [exportError, setExportError] = useState<string | null>(null);

    // The confirmation word is translated too: typing an English word to
    // confirm on an otherwise-German page is a needless barrier, and the guard
    // is against a misclick, not against someone who cannot read the label.
    const confirmWord = intl.formatMessage({ id: 'profile.deleteConfirmWord' });
    const canDelete = confirmText.trim().toLocaleUpperCase(intl.locale) === confirmWord;

    const resetConfirmState = () => {
        setConfirming(false);
        setPassword('');
        setConfirmText('');
        setDeleteError(null);
    };

    const onExport = () => {
        setExportError(null);
        exportData.mutate(undefined, {
            onError: (err) => {
                setExportError(
                    err instanceof ApiError
                        ? err.message
                        : intl.formatMessage({ id: 'profile.exportFailed' }),
                );
            },
        });
    };

    const onDelete = () => {
        setDeleteError(null);
        deleteAccount.mutate(password, {
            onSuccess: () => {
                logout();
                void navigate('/login', { replace: true });
            },
            onError: (err) => {
                setDeleteError(
                    err instanceof ApiError
                        ? err.message
                        : intl.formatMessage({ id: 'common.genericError' }),
                );
            },
        });
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <FormattedMessage id="profile.yourData" />
                </CardTitle>
                <CardDescription>
                    <FormattedMessage id="profile.yourDataDescription" />
                </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
                <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <p className="text-sm font-medium text-foreground">
                            <FormattedMessage id="profile.download" />
                        </p>
                        <p className="text-xs text-muted-foreground">
                            <FormattedMessage id="profile.downloadBody" />
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={exportData.isPending}
                        onClick={onExport}
                    >
                        <FormattedMessage
                            id={
                                exportData.isPending
                                    ? 'profile.preparing'
                                    : 'profile.downloadAction'
                            }
                        />
                    </Button>
                </div>
                {exportError && (
                    <p role="alert" className="text-sm text-destructive">
                        {exportError}
                    </p>
                )}

                <div className="border-t border-border pt-5">
                    <p className="text-sm font-medium text-foreground">
                        <FormattedMessage id="profile.deleteAccount" />
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        <FormattedMessage id="profile.deleteAccountBody" />
                    </p>

                    {!confirming ? (
                        <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            className="mt-3"
                            onClick={() => setConfirming(true)}
                        >
                            <FormattedMessage id="profile.deleteMyAccount" />
                        </Button>
                    ) : (
                        <div className="mt-3 flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="delete-password">
                                    <FormattedMessage id="profile.deletePasswordLabel" />{' '}
                                    <span className="font-normal text-muted-foreground">
                                        <FormattedMessage id="profile.deletePasswordHint" />
                                    </span>
                                </Label>
                                <PasswordInput
                                    id="delete-password"
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="delete-confirm">
                                    <FormattedMessage id="profile.deleteConfirmLabel" />
                                </Label>
                                <Input
                                    id="delete-confirm"
                                    autoComplete="off"
                                    aria-describedby="delete-confirm-hint"
                                    value={confirmText}
                                    onChange={(e) => setConfirmText(e.target.value)}
                                />
                                {/* Requirement stated up front, not only after a failed
                                    attempt — the button below is simply disabled until
                                    this is met, so there is no separate error state to
                                    show. */}
                                <p
                                    id="delete-confirm-hint"
                                    className="text-xs text-muted-foreground"
                                >
                                    <FormattedMessage id="profile.deleteConfirmHint" />
                                </p>
                            </div>
                            {deleteError && (
                                <p role="alert" className="text-sm text-destructive">
                                    {deleteError}
                                </p>
                            )}
                            <div className="flex gap-2">
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    disabled={!canDelete || deleteAccount.isPending}
                                    onClick={onDelete}
                                >
                                    <FormattedMessage
                                        id={
                                            deleteAccount.isPending
                                                ? 'profile.deleting'
                                                : 'profile.deleteSubmit'
                                        }
                                    />
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={resetConfirmState}
                                >
                                    <FormattedMessage id="common.cancel" />
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
