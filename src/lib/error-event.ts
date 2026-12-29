import type { Breadcrumb, ErrorEvent, ReactNativeOptions } from '@sentry/react-native';

import { ApiError } from './api-error';

type EventHint = Parameters<NonNullable<ReactNativeOptions['beforeSend']>>[1];

/** Une adresse peut dire quel site est lu, ou nommer un membre : jamais dans un rapport. */
const URL_IN_TEXT = /\b[a-z][a-z\d+.-]*:\/\/[^\s"'<>)]+/gi;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const QUOTED = /«[^»]*»/g;

export function scrubText(text: string): string {
  return text.replace(URL_IN_TEXT, '[adresse]').replace(EMAIL, '[courriel]').replace(QUOTED, '« … »');
}

/** Seules informations d'appareil envoyées ; la même liste est tenue côté natif (`EventCleaner.kt`). */
const KEPT: Record<string, string[]> = {
  device: ['manufacturer', 'brand', 'model', 'archs', 'memory_size', 'low_memory'],
  app: ['app_version', 'app_build', 'in_foreground'],
  os: ['name', 'version'],
};

function keepTechnical(contexts: ErrorEvent['contexts']): ErrorEvent['contexts'] {
  const kept: NonNullable<ErrorEvent['contexts']> = {};
  for (const [name, fields] of Object.entries(KEPT)) {
    const entries = Object.entries(contexts?.[name] ?? {}).filter(([field]) => fields.includes(field));
    if (entries.length > 0) kept[name] = Object.fromEntries(entries);
  }
  return kept;
}

/** Rapport technique seul : ni compte, ni appareil nommé, ni contenu. Les refus de l'API sont déjà suivis par l'API. */
export function prepareEvent(event: ErrorEvent, hint: EventHint, route: string): ErrorEvent | null {
  if (hint.originalException instanceof ApiError) return null;
  delete event.user;
  delete event.request;
  delete event.extra;
  delete event.server_name;
  event.contexts = keepTechnical(event.contexts);
  if (event.message) event.message = scrubText(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = scrubText(exception.value);
  }
  event.tags = { ...event.tags, app: 'mobile', route };
  return event;
}

/** Fil d'Ariane : les appels à notre API seulement, sans leurs paramètres. Le navigateur de lecture n'y figure jamais. */
export function prepareBreadcrumb(breadcrumb: Breadcrumb, apiUrl: string): Breadcrumb | null {
  const url = breadcrumb.data?.url;
  if (typeof url !== 'string' || !url.startsWith(`${apiUrl}/`)) return null;
  const path = url
    .slice(apiUrl.length)
    .split(/[?#]/)[0]
    .replace(/(\/members\/(?:profile\/)?)[^/]+/, '$1[membre]');
  return {
    type: breadcrumb.type,
    category: breadcrumb.category,
    level: breadcrumb.level,
    timestamp: breadcrumb.timestamp,
    data: { url: path, method: breadcrumb.data?.method, status_code: breadcrumb.data?.status_code },
  };
}
