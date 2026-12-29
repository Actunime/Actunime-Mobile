import { useSyncExternalStore } from 'react';

import { WEB_URL } from './config';

type IEventData = Record<string, string | number | boolean>;

export interface IAnalyticsStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface IAnalyticsDevice {
  userAgent: string;
  screen: () => string;
  storage: IAnalyticsStorage;
}

const OBJECTION_KEY = 'actunime_audience_objection';
const CONSENT_KEY = 'actunime_audience_consent';
export const CONSENT_VERSION = 1;
const CONSENT_DURATION_MS = 6 * 30 * 24 * 60 * 60 * 1000;
const HOSTNAME = 'app.actunime.fr';
/** Un pseudo désigne une personne : l'écran « profil » est compté, jamais le membre dont on regarde le profil. */
const MEMBER_PATH = /^(\/member\/)[^/?#]+/;
const SENSITIVE_PARAM = /([?&](?:token|code|state|password|email|key|secret)=)[^&#]*/gi;

const websiteId = process.env.EXPO_PUBLIC_UMAMI_WEBSITE_ID?.trim() ?? '';
const anonymousWebsiteId = process.env.EXPO_PUBLIC_UMAMI_ANON_WEBSITE_ID?.trim() ?? '';

let objection = false;
let consent: boolean | null = null;
let ready = false;
let cacheToken: string | undefined;
let currentPath = '';
let device: IAnalyticsDevice | undefined;
let markReady: () => void = () => undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const audienceReady: Promise<void> = new Promise((resolve) => {
  markReady = resolve;
});

export async function configureAnalytics(next: IAnalyticsDevice): Promise<void> {
  device = next;
  try {
    objection = (await next.storage.getItem(OBJECTION_KEY)) === '1';
    consent = parseConsent(await next.storage.getItem(CONSENT_KEY), Date.now());
  } catch {
    objection = false;
  }
  ready = true;
  emit();
  markReady();
}

export function userAgentFor(version: string, androidVersion: string | number): string {
  return `Actunime-Mobile/${version} (Android ${String(androidVersion)})`;
}

export function parseConsent(raw: string | null, now: number): boolean | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { version?: number; savedAt?: number; accepted?: boolean };
    if (parsed.version !== CONSENT_VERSION || typeof parsed.savedAt !== 'number') return null;
    if (now - parsed.savedAt > CONSENT_DURATION_MS) return null;
    return parsed.accepted === true;
  } catch {
    return null;
  }
}

export type AudienceMode = 'complete' | 'anonymous' | 'off';

export function audienceMode(): AudienceMode {
  if (consent === true) return 'complete';
  return objection ? 'off' : 'anonymous';
}

export function isAudienceMeasured(): boolean {
  return audienceMode() !== 'off';
}

export function setAudienceConsent(accepted: boolean): void {
  consent = accepted;
  emit();
  const value = JSON.stringify({ version: CONSENT_VERSION, savedAt: Date.now(), accepted });
  void device?.storage.setItem(CONSENT_KEY, value).catch(() => undefined);
}

export function useAudienceChoices(): { consent: boolean | null; objection: boolean; ready: boolean } {
  const c = useSyncExternalStore(subscribe, () => consent);
  const o = useSyncExternalStore(subscribe, () => objection);
  const r = useSyncExternalStore(subscribe, () => ready);
  return { consent: c, objection: o, ready: r };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setAudienceObjection(next: boolean): void {
  objection = next;
  emit();
  void device?.storage.setItem(OBJECTION_KEY, next ? '1' : '0').catch(() => undefined);
}

export function scrubPath(path: string): string {
  return path.replace(SENSITIVE_PARAM, '$1[Filtered]').replace(MEMBER_PATH, '$1[membre]');
}

/** Écran affiché, sans pseudo ni paramètre : dit où une erreur est arrivée. */
export const currentScreen = (): string => scrubPath(currentPath || '/').split('?')[0];

export function pageSource(path: string = currentPath): string {
  const [section = '', item] = path.split('?')[0].split('/').filter(Boolean);
  if (!section) return 'suivi';
  if (section === 'media') return item ? 'fiche' : 'catalogue';
  if (['character', 'person', 'company', 'track'].includes(section)) return 'fiche-liee';
  if (section === 'member') return 'profil';
  if (section === 'list') return 'liste';
  if (section === 'reading') return 'lecture';
  if (section === 'search') return 'recherche';
  if (section === 'agenda') return 'planning';
  if (['notifications', 'communaute', 'propositions', 'settings'].includes(section)) return section;
  return 'autre';
}

function language(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || 'fr-FR';
  } catch {
    return 'fr-FR';
  }
}

export function roundedScreen(screen: string): string {
  const match = screen.match(/^(\d+)x(\d+)$/);
  if (!match) return screen;
  const round = (n: string) => Math.round(Number(n) / 100) * 100;
  return `${round(match[1])}x${round(match[2])}`;
}

function randomSalt(): string {
  let salt = '';
  for (let i = 0; i < 32; i++) salt += Math.floor(Math.random() * 16).toString(16);
  return salt;
}

async function send(payload: Record<string, unknown>): Promise<void> {
  await audienceReady;
  const mode = audienceMode();
  if (mode === 'off' || !device) return;
  const complete = mode === 'complete';
  const website = complete ? websiteId : anonymousWebsiteId;
  if (!website) return;
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'User-Agent': device.userAgent };
  if (complete && cacheToken) headers['x-umami-cache'] = cacheToken;
  try {
    const res = await fetch(`${WEB_URL}/a/api/send`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        type: 'event',
        payload: {
          website,
          hostname: HOSTNAME,
          language: language(),
          screen: complete ? device.screen() : roundedScreen(device.screen()),
          url: scrubPath(currentPath || '/'),
          ...payload,
          ...(complete ? {} : { salt: randomSalt() }),
        },
      }),
    });
    const body = (await res.json().catch(() => null)) as { cache?: string } | null;
    if (complete && body?.cache) cacheToken = body.cache;
  } catch {
    return;
  }
}

export function trackScreen(path: string): void {
  const previous = currentPath;
  currentPath = path;
  if (previous === path) return;
  void send({ url: scrubPath(path) });
}

export function trackEvent(name: string, data?: IEventData): void {
  if (!isAudienceMeasured()) return;
  void send({ name, data: { depuis: pageSource(), ...data } });
}
