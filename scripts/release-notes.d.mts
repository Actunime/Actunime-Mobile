export interface IReleaseNotes {
  markdown: string;
  text: string;
}
export const NOTES_FILE: string;
export const NOTHING: string;
export const MAX_ITEMS: number;
export const MAX_LENGTH: number;
export function readNotes(): string;
export function parseNotes(source: string): { sections: { title: string; items: string[] }[]; unknown: string[] };
export function noteProblems(source: string): string[];
export function buildReleaseNotes(source: string): IReleaseNotes;
export function notesForRelease(input: { source: string; previousSource?: string; subjects: readonly string[] }): IReleaseNotes;
