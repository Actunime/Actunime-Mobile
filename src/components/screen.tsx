import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { usePalette, useRemapGeneration, useThemeEpoch } from '@/components/theme-context';
import { MaxContentWidth } from '@/constants/theme';

/**
 * Fond de la charte, zones sûres et colonne centrée de largeur maximale. `wide` : la page prend toute la largeur
 * (tablette : grille ou deux volets, décision M-9) ; à n'utiliser que sur un écran conçu pour la largeur.
 */
export function Screen({ children, edges = ['top'], wide = false }: Readonly<{ children: React.ReactNode; edges?: Edge[]; wide?: boolean }>) {
  const palette = usePalette();
  const epoch = useThemeEpoch();
  const repaint = useRepaintAfterVisitedProfile();
  // Avec une image de fond, la page est transparente : l'image posée derrière (racine ou profil) se voit.
  return (
    <View key={repaint} style={[styles.container, { backgroundColor: palette.backgroundImage ? 'transparent' : palette.background }]}>
      <SafeAreaView key={epoch} style={styles.container} edges={edges}>
        <View style={[styles.page, wide && styles.wide]}>{children}</View>
      </SafeAreaView>
    </View>
  );
}

/**
 * En quittant le profil d'un membre à thème, l'écran qui prend la main s'est peut-être affiché avec SES couleurs :
 * il se redessine une fois, avec les miennes. Les écrans en arrière-plan ne bougent pas (rien de perdu chez eux).
 */
function useRepaintAfterVisitedProfile(): number {
  const generation = useRemapGeneration();
  const focused = useRef(false);
  const seen = useRef(generation);
  const [repaint, setRepaint] = useState(0);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
      };
    }, []),
  );
  useEffect(() => {
    if (generation === seen.current) return;
    seen.current = generation;
    if (focused.current) setRepaint((n) => n + 1);
  }, [generation]);
  return repaint;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  page: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  wide: { maxWidth: undefined },
});
