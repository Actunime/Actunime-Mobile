import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StyleSheet, Switch, View } from 'react-native';

import { SettingsCard, SettingsPage, StatusNote } from '@/components/settings/settings-ui';
import { ErrorState, Loading, errorMessage } from '@/components/states';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Colors, Selected, Tw, alpha } from '@/constants/theme';
import { setAudienceConsent, setAudienceObjection, useAudienceChoices } from '@/lib/analytics';
import { api, type ProfileVisibility } from '@/lib/api';

const OPTIONS: { value: ProfileVisibility; label: string; description: string }[] = [
  { value: 'PUBLIC', label: 'Public', description: 'Ton profil et toutes ses sections publiques sont visibles par tout le monde.' },
  { value: 'FOLLOWERS_ONLY', label: 'Abonnés seulement', description: 'Seuls les membres qui te suivent voient ton profil, tes listes et tes activités.' },
  { value: 'FRIENDS_ONLY', label: 'Amis seulement', description: 'Seuls tes amis acceptés voient ton profil, tes listes et tes activités.' },
  { value: 'PRIVATE', label: 'Privé', description: 'Ton profil est masqué pour les autres : tes données ne sont visibles que par toi.' },
];

/** Confidentialité (`settings/confidentialite` du site) : qui voit ton profil, tes listes et tes activités. */
export default function PrivacySettings() {
  const client = useQueryClient();
  const privacy = useQuery({ queryKey: ['privacy', 'me'], queryFn: () => api.getMyPrivacy() });
  const change = useMutation({
    mutationFn: (value: ProfileVisibility) => api.setMyPrivacy(value),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['privacy', 'me'] }),
  });
  const current = privacy.data?.profileVisibility ?? 'PUBLIC';

  return (
    <SettingsPage title="Confidentialité" description="Qui peut voir ton profil, tes listes et tes activités.">
      {privacy.isPending ? (
        <Loading />
      ) : privacy.isError ? (
        <ErrorState error={privacy.error} onRetry={() => void privacy.refetch()} />
      ) : (
        <SettingsCard>
          {OPTIONS.map((option) => {
            const selected = current === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                disabled={change.isPending}
                onPress={() => change.mutate(option.value)}
                style={[styles.option, selected && styles.optionSelected]}
              >
                <View style={[styles.radio, selected && styles.radioSelected]} />
                <View style={styles.flex}>
                  <Txt size="sm" weight="semibold">
                    {option.label}
                  </Txt>
                  <Txt size="xs" color={Tw.color.mutedForeground}>
                    {option.description}
                  </Txt>
                </View>
              </Pressable>
            );
          })}
          {change.isError ? <StatusNote tone="error">{errorMessage(change.error)}</StatusNote> : null}
          <StatusNote tone="info">Le changement s’applique tout de suite aux nouvelles activités ; tes activités passées peuvent mettre un peu de temps à suivre.</StatusNote>
        </SettingsCard>
      )}
      <AudienceCard />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  audienceRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1, gap: 2 },
  option: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 12, minHeight: 64, borderRadius: Tw.radius.lg, borderWidth: 1, borderColor: Tw.color.border },
  optionSelected: { borderColor: Selected.borderColor, backgroundColor: Selected.backgroundColor },
  radio: { width: 20, height: 20, marginTop: 2, borderRadius: 10, borderWidth: 2, borderColor: Tw.color.mutedForeground },
  radioSelected: { borderColor: Tw.color.primary, backgroundColor: Tw.color.primary },
});

function AudienceCard() {
  const { consent, objection } = useAudienceChoices();
  return (
    <SettingsCard>
      <AudienceSwitch
        label="Statistiques d’usage"
        hint="Écrans ouverts, fonctions utilisées et parcours dans l’app, avec notre outil Umami hébergé par Actunime. Rien n’est relié à ton compte ni transmis à un tiers ; aucun texte que tu tapes n’est envoyé. Actunime est en bêta : ça nous aide à l’améliorer."
        value={consent === true}
        onChange={setAudienceConsent}
      />
      <AudienceSwitch
        label="Comptage anonyme"
        hint="Sans ton accord aux statistiques d’usage, nous comptons seulement les écrans et les fonctions utilisées, chacun à part : aucun parcours n’est reconstitué. La loi ne demande pas ton accord pour ce comptage ; décoche pour t’y opposer."
        value={!objection}
        onChange={(next) => setAudienceObjection(!next)}
      />
    </SettingsCard>
  );
}

function AudienceSwitch({ label, hint, value, onChange }: Readonly<{ label: string; hint: string; value: boolean; onChange: (next: boolean) => void }>) {
  return (
    <View style={styles.audienceRow}>
      <View style={styles.flex}>
        <Txt size="sm" weight="semibold">
          {label}
        </Txt>
        <Txt size="xs" color={Tw.color.mutedForeground}>
          {hint}
        </Txt>
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ false: Colors.backgroundSelected, true: Colors.primary }} thumbColor={Colors.text} />
    </View>
  );
}

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
