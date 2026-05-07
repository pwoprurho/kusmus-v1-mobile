/**
 * KUSMUS V1.0 — Onboarding Wrapper
 * Intercepts app entry to ensure the user completes the sovereign onboarding flow.
 */
import React from 'react';
import {observer} from 'mobx-react';
import {kusmusStore} from '../store/KusmusStore';
import {OnboardingScreen} from '../screens/OnboardingScreen/OnboardingScreen';

interface OnboardingWrapperProps {
  children: React.ReactNode;
}

export const OnboardingWrapper = observer(
  ({children}: OnboardingWrapperProps) => {
    if (!kusmusStore.hasCompletedOnboarding) {
      return <OnboardingScreen />;
    }

    return <>{children}</>;
  },
);
