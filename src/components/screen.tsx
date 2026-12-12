import { StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { usePalette, useThemeEpoch } from '@/components/theme-context';
import { MaxContentWidth } from '@/constants/theme';

/**
 * Fond de la charte, zones sûres et colonne centrée de largeur maximale. `wide` : la page prend toute la largeur
 * (tablette : grille ou deux volets, décision M-9) ; à n'utiliser que sur un écran conçu pour la largeur.
 */
export function Screen({ children, edges = ['top'], wide = false }: Readonly<{ children: React.ReactNode; edges?: Edge[]; wide?: boolean }>) {
  const palette = usePalette();
  const epoch = useThemeEpoch();
  // Avec une image de fond, la page est transparente : l'image posée derrière (racine ou profil) se voit.
  return (
    <View style={[styles.container, { backgroundColor: palette.backgroundImage ? 'transparent' : palette.background }]}>
      <SafeAreaView key={epoch} style={styles.container} edges={edges}>
        <View style={[styles.page, wide && styles.wide]}>{children}</View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  page: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  wide: { maxWidth: undefined },
});
