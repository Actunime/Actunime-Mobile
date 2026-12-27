/** Même clé et même forme (date de fin en millisecondes) que la pause mémorisée par le site. */
export const AUDIENCE_PAUSE_KEY = 'actunime_mature_pause';
export const AUDIENCE_PAUSE_MS = 24 * 60 * 60 * 1000;

/** Vrai pendant les 24 h de pause ; une date trop lointaine (horloge du téléphone changée) est ignorée. */
export const isAudiencePaused = (until: number, now = Date.now()): boolean => until > now && until <= now + AUDIENCE_PAUSE_MS;

/** La pause ne vaut que pour « Public averti » : une fiche en Zone rouge prévient toujours. */
export const needsAudienceWarning = (level: 'MATURE' | 'RED_ZONE' | null, ack: { accepted: boolean; paused: boolean }): boolean =>
  level !== null && !ack.accepted && (level === 'RED_ZONE' || !ack.paused);
