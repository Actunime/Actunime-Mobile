import { Play } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/tap';

/**
 * Bouton de lecture posé au centre d'un visuel (`YouTubeFacade` du site : rond `size-14` `bg-black/70`, triangle blanc
 * plein `size-6` décalé de `ml-0.5` pour paraître centré). Couvre tout le visuel : le centre de l'image est le centre
 * du bouton, quel que soit le format.
 */
export function PlayButton({ onPress, label }: Readonly<{ onPress: () => void; label: string }>) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={styles.center} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={styles.button}>
          <Play size={24} color="#ffffff" fill="#ffffff" style={styles.icon} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  button: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(0, 0, 0, 0.7)', alignItems: 'center', justifyContent: 'center' },
  icon: { marginLeft: 2 },
});
