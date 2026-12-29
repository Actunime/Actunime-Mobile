import { useState } from 'react';

import { PrivacyPrompt } from '@/components/privacy-prompt';
import { TermsGate, useTermsSettled } from '@/components/terms-gate';
import { UpdatePrompt } from '@/components/update-prompt';
import { useAudienceChoices } from '@/lib/analytics';
import { useErrorConsent } from '@/lib/error-consent';

/** Demandes faites à l'ouverture, une seule à la fois : conditions, puis statistiques, puis mise à jour. */
export function LaunchPrompts() {
  const { consent, ready } = useAudienceChoices();
  const errors = useErrorConsent();
  const termsSettled = useTermsSettled();
  const [privacyDismissed, setPrivacyDismissed] = useState(false);
  const free = termsSettled && ready && errors.ready;
  const privacyOpen = free && (consent === null || errors.accepted === null) && !privacyDismissed;
  return (
    <>
      <PrivacyPrompt open={privacyOpen} onDismiss={() => setPrivacyDismissed(true)} />
      <UpdatePrompt allowed={free && !privacyOpen} />
      <TermsGate />
    </>
  );
}
