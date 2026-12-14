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
const HOSTNAME = 'app.actunime.fr';
const SENSITIVE_PARAM = /([?&](?:token|code|state|password|email|key|secret)=)[^&#]*/gi;

const websiteId = process.env.EXPO_PUBLIC_UMAMI_WEBSITE_ID?.trim() ?? '';

let objection = false;
let cacheToken: string | undefined;
let currentPath = '/';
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
    emit();
  } catch {
    objection = false;
  }
  markReady();
}

export function userAgentFor(version: string, androidVersion: string | number): string {
  return `Actunime-Mobile/${version} (Android ${String(androidVersion)})`;
}

export function isAudienceMeasured(): boolean {
  return !objection;
}

export function setAudienceObjection(next: boolean): void {
  objection = next;
  emit();
  void device?.storage.setItem(OBJECTION_KEY, next ? '1' : '0').catch(() => undefined);
}

export function useAudienceMeasured(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => !objection
  );
}

export function scrubPath(path: string): string {
  return path.replace(SENSITIVE_PARAM, '$1[Filtered]');
}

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

async function send(payload: Record<string, unknown>): Promise<void> {
  await audienceReady;
  if (!websiteId || objection || !device) return;
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'User-Agent': device.userAgent };
  if (cacheToken) headers['x-umami-cache'] = cacheToken;
  try {
    const res = await fetch(`${WEB_URL}/a/api/send`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        type: 'event',
        payload: {
          website: websiteId,
          hostname: HOSTNAME,
          language: language(),
          screen: device.screen(),
          url: scrubPath(currentPath),
          ...payload,
        },
      }),
    });
    const body = (await res.json().catch(() => null)) as { cache?: string } | null;
    if (body?.cache) cacheToken = body.cache;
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
  if (objection) return;
  void send({ name, data: { depuis: pageSource(), ...data } });
}
