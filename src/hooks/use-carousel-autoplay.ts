import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

const KEY = 'actunime_hero_autoplay';

/** Choix du membre, gardé sur l'appareil (même préférence que le carrousel du site) ; `null` : jamais choisi. */
let choice: 'on' | 'off' | null = null;
let reduceMotion = false;
let ready = false;
let loading = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function load() {
  if (loading) return;
  loading = true;
  void Promise.all([AsyncStorage.getItem(KEY).catch(() => null), AccessibilityInfo.isReduceMotionEnabled().catch(() => false)]).then(([value, reduced]) => {
    if (choice === null && (value === 'on' || value === 'off')) choice = value;
    reduceMotion = reduced;
    ready = true;
    emit();
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
/** À l'arrêt tant que le choix n'est pas lu, puis selon le choix ; sans choix, le réglage « Supprimer les animations » du téléphone décide. */
const isStopped = () => !ready || (choice === null ? reduceMotion : choice === 'off');

/** Défilement automatique du carrousel : à l'arrêt ou non, et le bouton qui le change. */
export function useCarouselAutoplay(): { stopped: boolean; toggle: () => void } {
  useEffect(load, []);
  const stopped = useSyncExternalStore(subscribe, isStopped);
  const toggle = () => {
    choice = isStopped() ? 'on' : 'off';
    emit();
    AsyncStorage.setItem(KEY, choice).catch(() => undefined);
  };
  return { stopped, toggle };
}
