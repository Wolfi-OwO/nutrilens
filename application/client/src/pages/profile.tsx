import { useState } from 'react';
import { FormattedMessage } from 'react-intl';
import { OnboardingTutorial } from '@/components/onboarding-tutorial';
import { PasskeysCard } from '@/components/profile/passkeys-card';
import { TwoFactorCard } from '@/components/profile/two-factor-card';
import { useAuth } from '@/hooks/use-auth';
import { AvatarCard, PreferencesCard } from '@/features/profile/account-cards';
import { ProfileInfoCard } from '@/features/profile/profile-info-card';
import {
    ConnectedAccountsCard,
    DataPrivacyCard,
    PlanTargetsCard,
} from '@/features/profile/settings-cards';
import { StatsSection } from '@/features/profile/stats-section';

export default function ProfilePage() {
    const { user, setUser } = useAuth();
    const [guideOpen, setGuideOpen] = useState(false);

    // ProtectedRoute (see App.tsx) never renders this page without a user —
    // this guard is purely for TypeScript's benefit, not a real fallback UI.
    if (!user) return null;

    return (
        <div className="flex flex-col gap-6">
            <div className="border-b border-border pb-6">
                <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
                    <FormattedMessage id="profile.title" />
                </h1>
                {/* text-base: genuine prose under the h1, same call as
                login.tsx's subtitle. */}
                <p className="mt-1 text-base text-muted-foreground">
                    <FormattedMessage id="profile.subtitle" />
                </p>
            </div>

            <AvatarCard user={user} onUpdate={setUser} />
            <ProfileInfoCard user={user} onUpdate={setUser} />
            <PlanTargetsCard />
            <PreferencesCard onReplayGuide={() => setGuideOpen(true)} />
            <ConnectedAccountsCard />
            <PasskeysCard />
            <TwoFactorCard />
            <DataPrivacyCard />
            <StatsSection user={user} />

            <OnboardingTutorial open={guideOpen} onOpenChange={setGuideOpen} userId={user.id} />
        </div>
    );
}
