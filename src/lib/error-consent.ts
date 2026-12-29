import { useSyncExternalStore } from 'react';

import { CONSENT_VERSION, parseConsent, type IAnalyticsStorage } from './analytics';

/**
 * Accord au suivi des erreurs, à part des statistiques : même règle que la catégorie « Suivi des erreurs » du site.
 * `null` : jamais répondu, donc rien n'est envoyé.
 */
const ERRORS_KEY = 'actunime_errors_consent';

let accepted: boolean | null = null;
let ready = false;
let storage: IAnalyticsStorage | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function loadErrorConsent(from: IAnalyticsStorage): Promise<void> {
  storage = from;
  try {
    accepted = parseConsent(await from.getItem(ERRORS_KEY), Date.now());
  } catch {
    accepted = null;
  }
  ready = true;
  emit();
}

export function setErrorConsent(next: boolean): void {
  accepted = next;
  emit();
  const value = JSON.stringify({ version: CONSENT_VERSION, savedAt: Date.now(), accepted: next });
  void storage?.setItem(ERRORS_KEY, value).catch(() => undefined);
}

export const hasErrorConsent = (): boolean => accepted === true;

export const onErrorConsentChange = subscribe;

export function useErrorConsent(): { accepted: boolean | null; ready: boolean } {
  const a = useSyncExternalStore(subscribe, () => accepted);
  const r = useSyncExternalStore(subscribe, () => ready);
  return { accepted: a, ready: r };
}
