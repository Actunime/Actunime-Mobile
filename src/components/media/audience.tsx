import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { Check, Flame, Info, TriangleAlert } from 'lucide-react-native';
import {
  AudienceScaleIntro,
  AudienceScaleNotes,
  AudienceScaleRows,
  AudienceScaleSources,
  AudienceScaleTitle,
  AudienceWarningText,
  MediaAudienceObj,
  type IMediaAudience,
} from '@actunime/types';

import { Button } from '@/components/button';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Tw, alpha } from '@/constants/theme';
import { AUDIENCE_PAUSE_KEY, AUDIENCE_PAUSE_MS, isAudiencePaused } from '@/lib/audience-pause';
import { WEB_URL } from '@/lib/config';

/** Même clé et même forme (`Anime:<id>`) que l'accord mémorisé par le site. */
const STORAGE_KEY = 'actunime_mature_ack';
const accepted = new Set<string>();
let pausedUntil = 0;
let loaded: Promise<void> | null = null;
let isLoaded = false;

function loadAccepted(): Promise<void> {
  loaded ??= Promise.all([AsyncStorage.getItem(STORAGE_KEY), AsyncStorage.getItem(AUDIENCE_PAUSE_KEY)])
    .then(([raw, until]) => {
      pausedUntil = Number(until);
      const parsed: unknown = JSON.parse(raw ?? '[]');
      if (Array.isArray(parsed)) parsed.forEach((v) => typeof v === 'string' && accepted.add(v));
    })
    .catch(() => undefined)
    .finally(() => {
      isLoaded = true;
    });
  return loaded;
}

export const audienceLabel = (audience: IMediaAudience): string => MediaAudienceObj[audience]?.label ?? audience;

/** Public qui demande un avertissement avant la fiche (E121, E228). */
export const warnedAudience = (audience?: IMediaAudience | null): 'MATURE' | 'RED_ZONE' | null =>
  audience === 'MATURE' || audience === 'RED_ZONE' ? audience : null;

/** Accord donné pour cette œuvre et pause de 24 h : relus au démarrage, gardés d'une ouverture de l'app à l'autre. */
export function useAudienceAck(key: string) {
  // L'accord vit dans l'état React : le compilateur React mémoïse la lecture d'un `Set` du module, qui ne se verrait pas.
  const [ready, setReady] = useState(isLoaded);
  const [ok, setOk] = useState(() => accepted.has(key));
  const [paused, setPaused] = useState(() => isAudiencePaused(pausedUntil));
  useEffect(() => {
    let alive = true;
    void loadAccepted().then(() => {
      if (!alive) return;
      setOk(accepted.has(key));
      setPaused(isAudiencePaused(pausedUntil));
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [key]);
  const accept = (pause: boolean) => {
    if (pause) {
      pausedUntil = Date.now() + AUDIENCE_PAUSE_MS;
      setPaused(true);
      AsyncStorage.setItem(AUDIENCE_PAUSE_KEY, String(pausedUntil)).catch(() => undefined);
    }
    accepted.add(key);
    setOk(true);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...accepted])).catch(() => undefined);
  };
  return { ready, accepted: ok, paused, accept };
}

/** Tableau « Comment Actunime classe le public » en panneau du bas, comme sur le site mobile (E228). */
export function AudienceScaleSheet({
  open,
  onClose,
  current,
}: Readonly<{ open: boolean; onClose: () => void; current?: IMediaAudience | null }>) {
  return (
    <BottomSheet open={open} onClose={onClose} title={AudienceScaleTitle} maxHeight={0.9}>
      <ScrollView contentContainerStyle={styles.sheet}>
        <Txt size="sm" color={Tw.color.mutedForeground}>
          {AudienceScaleIntro}
        </Txt>
        {AudienceScaleRows.map((row) => {
          const isCurrent = !!current && row.level === current;
          const red = row.level === 'RED_ZONE';
          return (
            <View
              key={row.level}
              style={[styles.level, isCurrent && styles.levelCurrent, isCurrent && red && { borderColor: Tw.color.red600 }]}
            >
              <View style={styles.levelHead}>
                <Txt
                  size="xs"
                  weight="medium"
                  color={red ? Tw.color.red500 : row.level === 'REFUSED' ? Tw.color.red400 : Tw.color.foreground}
                >
                  {row.label}
                </Txt>
                {isCurrent ? (
                  <View style={styles.currentTag}>
                    <Txt size="xs" weight="semibold" color={Tw.color.primary} style={styles.currentText}>
                      Cette œuvre
                    </Txt>
                  </View>
                ) : null}
              </View>
              <Txt size="xs" color={Tw.color.mutedForeground}>
                {row.summary ?? row.description}
              </Txt>
              {row.criteria ? (
                <View style={styles.criteria}>
                  {row.criteria.map((criterion) => (
                    <View key={criterion.name} style={styles.source}>
                      <Txt size="xs" weight="medium" style={styles.criterionName}>
                        {criterion.name}
                      </Txt>
                      <Txt size="xs" color={Tw.color.mutedForeground} style={styles.sourceValue}>
                        {criterion.text}
                      </Txt>
                    </View>
                  ))}
                </View>
              ) : null}
              {AudienceScaleSources.map(({ key, label }) => (
                <View key={key} style={styles.source}>
                  <Txt size="xs" color={Tw.color.mutedForeground} style={styles.sourceLabel}>
                    {label}
                  </Txt>
                  <Txt size="xs" style={styles.sourceValue}>
                    {row[key]}
                  </Txt>
                </View>
              ))}
            </View>
          );
        })}
        <View style={styles.notes}>
          {AudienceScaleNotes.map((note) => (
            <Txt key={note} size="xs" color={Tw.color.mutedForeground}>
              {note}
            </Txt>
          ))}
          <Pressable
            accessibilityRole="link"
            onPress={() => void WebBrowser.openBrowserAsync(`${WEB_URL}/legal/contenus`).catch(() => undefined)}
          >
            <Txt size="xs" color={Tw.color.primary} style={styles.link}>
              Lire la charte des contenus
            </Txt>
          </Pressable>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

/** Valeur de la ligne « Public » de la fiche : le libellé, puis ⓘ qui ouvre le tableau. */
export function AudienceValue({ audience }: Readonly<{ audience: IMediaAudience }>) {
  const [open, setOpen] = useState(false);
  const red = audience === 'RED_ZONE';
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${audienceLabel(audience)}. ${AudienceScaleTitle}`}
        onPress={() => setOpen(true)}
        style={styles.value}
        hitSlop={8}
      >
        <Txt
          size="sm"
          weight={audience === 'ALL' ? undefined : 'semibold'}
          color={red ? Tw.color.red500 : audience === 'ALL' ? Tw.color.foreground : Tw.color.warning}
        >
          {audienceLabel(audience)}
        </Txt>
        <Info size={14} color={Tw.color.mutedForeground} />
      </Pressable>
      <AudienceScaleSheet open={open} onClose={() => setOpen(false)} current={audience} />
    </>
  );
}

/** Avertissement plein écran avant une fiche Public averti ou Zone rouge, transposé de `MatureWarning` du site. */
export function AudienceWarning({
  level,
  title,
  onContinue,
  onBack,
}: Readonly<{ level: 'MATURE' | 'RED_ZONE'; title: string; onContinue: (pause: boolean) => void; onBack: () => void }>) {
  const [scaleOpen, setScaleOpen] = useState(false);
  const [pause, setPause] = useState(false);
  const red = level === 'RED_ZONE';
  const text = AudienceWarningText[level];
  const description = red ? `« ${title} » est en Zone rouge : ${text}` : `« ${title} » : ${text}`;
  return (
    <View style={styles.warningScreen}>
      <View style={[styles.warning, red && styles.warningRed]}>
        {red ? <Flame size={40} color={Tw.color.red600} /> : <TriangleAlert size={32} color={Tw.color.amber500} />}
        <Txt
          size={red ? 'xl' : 'lg'}
          weight="bold"
          color={red ? Tw.color.red500 : Tw.color.foreground}
          style={red ? styles.redTitle : undefined}
        >
          {red ? 'Zone rouge' : 'Public averti'}
        </Txt>
        <Txt size="sm" color={Tw.color.mutedForeground} style={styles.center}>
          {description}
        </Txt>
        <Pressable accessibilityRole="button" onPress={() => setScaleOpen(true)} hitSlop={8}>
          <Txt size="xs" color={Tw.color.primary} style={styles.link}>
            Comment Actunime classe le public ?
          </Txt>
        </Pressable>
        <View style={styles.buttons}>
          {red ? (
            <>
              <Button label="Retour" onPress={onBack} />
              <Button label="Entrer quand même" variant="destructive" onPress={() => onContinue(false)} />
            </>
          ) : (
            <>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: pause }}
                onPress={() => setPause(!pause)}
                style={styles.pause}
              >
                <View style={[styles.checkbox, pause && styles.checkboxOn]}>
                  {pause ? <Check size={14} color={Tw.color.primaryForeground} /> : null}
                </View>
                <Txt size="sm">Ne plus afficher pendant 24 h</Txt>
              </Pressable>
              <Button label="Continuer" onPress={() => onContinue(pause)} />
              <Button label="Retour" variant="outline" onPress={onBack} />
            </>
          )}
        </View>
      </View>
      <AudienceScaleSheet open={scaleOpen} onClose={() => setScaleOpen(false)} current={level} />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: 8, paddingBottom: 24 },
  level: {
    borderWidth: 1,
    borderColor: Tw.color.border,
    borderRadius: Tw.radius.md,
    backgroundColor: Tw.color.background,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  levelCurrent: { borderWidth: 2, borderColor: Tw.color.primary },
  levelHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  currentTag: {
    marginLeft: 'auto',
    borderRadius: Tw.radius.sm,
    backgroundColor: alpha(Tw.color.primary, 0.15),
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  currentText: { fontSize: 10, lineHeight: 14 },
  source: { flexDirection: 'row', gap: 8 },
  // Colonne des classifications alignée, comme la grille du site (`grid-cols-[auto_1fr]`).
  sourceLabel: { minWidth: 100 },
  sourceValue: { flex: 1 },
  criteria: { gap: 2, paddingVertical: 2 },
  criterionName: { minWidth: 64 },
  notes: { gap: 4, paddingTop: 4 },
  link: { textDecorationLine: 'underline' },
  value: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  warningScreen: { flex: 1, justifyContent: 'center', padding: 24 },
  warning: {
    alignItems: 'center',
    gap: 12,
    padding: 24,
    borderRadius: Tw.radius.lg,
    borderWidth: 1,
    borderColor: Tw.color.border,
    backgroundColor: Tw.color.card,
  },
  warningRed: {
    borderWidth: 2,
    borderColor: Tw.color.red600,
    shadowColor: Tw.color.red600,
    shadowOpacity: 0.5,
    shadowRadius: 30,
    elevation: 16,
  },
  redTitle: { textTransform: 'uppercase', letterSpacing: 1 },
  center: { textAlign: 'center' },
  buttons: { alignSelf: 'stretch', gap: 8, paddingTop: 4 },
  pause: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44 },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Tw.color.mutedForeground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: Tw.color.primary, borderColor: Tw.color.primary },
});
