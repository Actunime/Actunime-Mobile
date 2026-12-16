import * as WebBrowser from 'expo-web-browser';
import { House, RotateCcw, UserX, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AudienceSwitches } from '@/components/audience-switches';
import { Button } from '@/components/button';
import { Pressable } from '@/components/tap';
import { useTermsSettled } from '@/components/terms-gate';
import { Txt } from '@/components/tw';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Tw } from '@/constants/theme';
import { setAudienceConsent, setAudienceObjection, useAudienceChoices } from '@/lib/analytics';
import { WEB_URL } from '@/lib/config';

/** Forme choisie par le PO le 2026-12-16 : pourquoi on demande, puis trois garanties, l'anonymat en premier. */
const GUARANTEES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: UserX, title: 'C’est anonyme', text: 'Rien n’est relié à votre compte, et votre adresse IP n’est pas enregistrée.' },
  { icon: House, title: 'Ça reste chez Actunime', text: 'Ces statistiques ne sont ni vendues, ni transmises, ni utilisées pour de la publicité.' },
  { icon: RotateCcw, title: 'Vous pouvez changer d’avis', text: 'À tout moment, dans Paramètres, Confidentialité.' },
];

/**
 * Demande de statistiques, comme le bandeau du site : refuser et accepter au même rang, « Choisir en détail » déplie les choix
 * sur place. Réservée au membre connecté (l'app l'est aussi), après les conditions générales s'il doit les accepter.
 */
export function PrivacyPrompt() {
  const { consent, objection, ready } = useAudienceChoices();
  const termsSettled = useTermsSettled();
  const [dismissed, setDismissed] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const open = termsSettled && ready && consent === null && !dismissed;
  return (
    <BottomSheet open={open} onClose={() => setDismissed(true)} title={customizing ? 'Vos choix' : 'Aidez-nous à améliorer Actunime'}>
      {customizing ? (
        <AudienceChoices initialAnonymous={!objection} />
      ) : (
        <View style={styles.body}>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.switches}>
            <Txt size="sm" color={Tw.color.mutedForeground}>
              Actunime est en bêta. Savoir quels écrans et quelles fonctions servent, et dans quel ordre, nous montre quoi améliorer.
            </Txt>
            {GUARANTEES.map(({ icon: Icon, title, text }) => (
              <View key={title} style={styles.guarantee}>
                <Icon size={22} color={Tw.color.primary} />
                <View style={styles.guaranteeText}>
                  <Txt size="sm" weight="semibold">
                    {title}
                  </Txt>
                  <Txt size="sm" color={Tw.color.mutedForeground}>
                    {text}
                  </Txt>
                </View>
              </View>
            ))}
          </ScrollView>
          <View style={styles.actions}>
            <Button label="Refuser" variant="outline" style={styles.action} onPress={() => setAudienceConsent(false)} />
            <Button label="Accepter" variant="outline" style={styles.action} onPress={() => setAudienceConsent(true)} />
          </View>
          <View style={styles.links}>
            <PromptLink label="Choisir en détail" role="button" onPress={() => setCustomizing(true)} />
            <PromptLink
              label="En savoir plus"
              role="link"
              onPress={() => void WebBrowser.openBrowserAsync(`${WEB_URL}/legal/confidentialite`).catch(() => undefined)}
            />
          </View>
        </View>
      )}
    </BottomSheet>
  );
}

function AudienceChoices({ initialAnonymous }: Readonly<{ initialAnonymous: boolean }>) {
  const [usage, setUsage] = useState(false);
  const [anonymous, setAnonymous] = useState(initialAnonymous);
  return (
    <View style={styles.choices}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.switches}>
        <AudienceSwitches usage={usage} anonymous={anonymous} onUsageChange={setUsage} onAnonymousChange={setAnonymous} />
      </ScrollView>
      <Button
        label="Enregistrer mes choix"
        onPress={() => {
          setAudienceObjection(!anonymous);
          setAudienceConsent(usage);
        }}
      />
    </View>
  );
}

function PromptLink({ label, role, onPress }: Readonly<{ label: string; role: 'button' | 'link'; onPress: () => void }>) {
  return (
    <Pressable accessibilityRole={role} onPress={onPress} style={styles.link}>
      <Txt size="sm" color={Tw.color.mutedForeground} style={styles.linkText}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { flexShrink: 1, gap: 12, paddingBottom: 8 },
  guarantee: { flexDirection: 'row', gap: 12 },
  guaranteeText: { flex: 1 },
  choices: { flexShrink: 1, gap: 12, paddingBottom: 16 },
  scroll: { flexShrink: 1 },
  switches: { gap: 12 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 24 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { textDecorationLine: 'underline' },
});
