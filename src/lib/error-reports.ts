import * as Sentry from '@sentry/react-native';

import { currentScreen } from './analytics';
import { API_URL } from './config';
import { hasErrorConsent, onErrorConsentChange } from './error-consent';
import { prepareBreadcrumb, prepareEvent } from './error-event';
import { NativeErrors } from '../../modules/actunime-errors/src';

/** Erreurs de l'application vers GlitchTip : inactif sans `EXPO_PUBLIC_SENTRY_DSN`, et seulement avec l'accord du membre. */
const ENVIRONMENT = 'beta';
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim() ?? '';

let started = false;
let watching = false;

export function startErrorReports(version: string): void {
  if (!dsn) return;
  if (!watching) {
    watching = true;
    onErrorConsentChange(() => (hasErrorConsent() ? startErrorReports(version) : stopErrorReports()));
  }
  if (started || !hasErrorConsent()) return;
  started = true;
  const release = `v${version}`;
  NativeErrors.start(dsn, release, ENVIRONMENT);
  Sentry.init({
    dsn,
    environment: ENVIRONMENT,
    release,
    // Déjà démarré ci-dessus, avec le nettoyage natif que cette option ne permet pas.
    autoInitializeNativeSdk: false,
    enableNativeNagger: false,
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    enableAutoSessionTracking: false,
    enableAutoPerformanceTracing: false,
    beforeSend: (event, hint) => prepareEvent(event, hint, currentScreen()),
    beforeBreadcrumb: (breadcrumb) => prepareBreadcrumb(breadcrumb, API_URL),
  });
}

function stopErrorReports(): void {
  if (!started) return;
  started = false;
  void Sentry.close();
}

/** Erreur d'affichage retenue par la garde d'un écran (`RouteError`) : elle n'atteint pas le suivi global. */
export function reportScreenError(error: unknown): void {
  if (started) Sentry.captureException(error, { mechanism: { type: 'ecran', handled: true } });
}
