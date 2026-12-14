import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';

/** Origine annoncée à YouTube : sans page d'origine, le lecteur intégré refuse la vidéo (erreur 153). */
const EMBED_ORIGIN = 'https://actunime.fr';

const playerHtml = (videoId: string) => `<!DOCTYPE html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style></head>
<body><iframe src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></body></html>`;

/**
 * Bande-annonce YouTube jouée dans l'app, sans quitter l'écran (`YouTubeTrailer` du site : domaine sans cookies
 * youtube-nocookie.com). Se lance dès qu'elle s'affiche : on ne la monte qu'au toucher de ▶.
 */
export function YouTubePlayer({ videoId, style }: Readonly<{ videoId: string; style?: StyleProp<ViewStyle> }>) {
  return (
    <View style={[styles.frame, style]}>
      <WebView
        source={{ html: playerHtml(videoId), baseUrl: EMBED_ORIGIN }}
        originWhitelist={['*']}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        setSupportMultipleWindows={false}
        style={styles.web}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { aspectRatio: 16 / 9, width: '100%', backgroundColor: '#000', overflow: 'hidden' },
  web: { flex: 1, backgroundColor: '#000' },
});
