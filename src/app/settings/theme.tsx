import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { RouterBackButton } from '@/components/back-button';
import { Screen } from '@/components/screen';
import { SettingsPage, StatusNote } from '@/components/settings/settings-ui';
import { ErrorState, Loading, errorMessage } from '@/components/states';
import { usePalette, useMyAppearance } from '@/components/theme-context';
import { SwitchRow } from '@/components/theme/controls';
import { SaveBar } from '@/components/theme/save-bar';
import { BackgroundSection, ColorsSection, FontSection, PhotoSection, PresetsSection } from '@/components/theme/sections';
import { ThemePreview } from '@/components/theme/theme-preview';
import { Txt } from '@/components/tw';
import { ScreenGutter } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useThemeDraft } from '@/hooks/use-theme-draft';
import { api } from '@/lib/api';
import { billingApi } from '@/lib/billing';
import { setThemeDraft, setThemePref, useThemeState } from '@/lib/theme-store';
import type { IMemberAppearanceBody } from '@actunime/validations';

/** Thème et signature (`settings/theme` du site, E242) : l'aperçu reste en vue, tout s'essaie, seul ce qui est débloqué s'enregistre. */
export default function ThemeSettings() {
  const palette = usePalette();
  const query = useMyAppearance();
  const me = useQuery({ queryKey: ['me', 'profile'], queryFn: () => api.getMyProfile(), staleTime: 60_000 });
  const client = useQueryClient();
  const { twoPane, gutter } = useLayout();
  const { applyOwnTheme, showProfileThemes } = useThemeState();
  const [everywhere, setEverywhere] = useState(true);
  const editor = useThemeDraft(query.data);
  const { draft, data, dirty } = editor;

  useEffect(() => {
    setThemeDraft(everywhere && dirty ? draft : null);
  }, [draft, dirty, everywhere]);
  useEffect(() => () => setThemeDraft(null), []);

  const save = useMutation({
    mutationFn: (value: IMemberAppearanceBody) => billingApi.saveAppearance(value),
    onSuccess: (saved) => {
      client.setQueryData(['my-appearance'], saved);
      editor.reset();
      void client.invalidateQueries({ queryKey: ['member'] });
    },
  });

  if (query.isPending || me.isPending) {
    return (
      <SettingsPage title="Thème & signature">
        <Loading />
      </SettingsPage>
    );
  }
  if (query.isError || me.isError || !data || !draft || !me.data) {
    return (
      <SettingsPage title="Thème & signature">
        <ErrorState
          error={query.error ?? me.error ?? new Error('Thème indisponible')}
          onRetry={() => {
            void query.refetch();
            void me.refetch();
          }}
        />
      </SettingsPage>
    );
  }

  const member = { name: me.data.displayName ?? me.data.username, avatarUrl: me.data.avatarUrl, bannerUrl: me.data.bannerUrl };
  const preview = <ThemePreview member={member} draft={draft} tier={data.tier} isSupporter={data.isSupporter} />;
  const bar = <SaveBar editor={editor} saving={save.isPending} error={save.isError ? errorMessage(save.error) : null} onSave={() => editor.outcome && save.mutate(editor.outcome.allowed)} onTiers={() => router.push('/contributeurs')} />;

  return (
    <Screen wide={twoPane}>
      <View style={[styles.top, { paddingHorizontal: gutter }]}>
        <View style={styles.head}>
          <RouterBackButton fallback="/settings" style={!palette.isDefault ? { backgroundColor: palette.input } : undefined} />
          <Txt size="lg" weight="bold" accessibilityRole="header">
            Thème & signature
          </Txt>
        </View>
        {twoPane ? null : preview}
      </View>
      <View style={[styles.body, twoPane && styles.panes, { paddingHorizontal: twoPane ? gutter : 0 }]}>
        <ScrollView style={styles.flex} contentContainerStyle={[styles.content, { paddingHorizontal: twoPane ? 0 : gutter }]} keyboardShouldPersistTaps="handled">
          <StatusNote tone="info">Période de test. Les avantages débloqués par les paliers de contribution sont en test : ils peuvent changer, évoluer ou être retirés.</StatusNote>
          {save.isSuccess && !dirty ? <StatusNote tone="success">Tout est enregistré.</StatusNote> : null}
          <PresetsSection editor={editor} draft={draft}>
            <SwitchRow label="Mon thème dans toute l’application, pas seulement mon profil" checked={applyOwnTheme} onChange={(value) => setThemePref({ applyOwnTheme: value })} />
            <SwitchRow label="Montrer mes essais dans toute l’application" checked={everywhere} onChange={setEverywhere} />
            <SwitchRow label="Voir les thèmes des autres sur leur profil" checked={showProfileThemes} onChange={(value) => setThemePref({ showProfileThemes: value })} />
          </PresetsSection>
          <ColorsSection editor={editor} draft={draft} />
          <PhotoSection editor={editor} draft={draft} member={member} onAnimated={() => router.push('/settings/profile')} />
          <BackgroundSection editor={editor} draft={draft} />
          <FontSection editor={editor} draft={draft} />
        </ScrollView>
        {twoPane ? (
          <View style={styles.side}>
            {preview}
            {bar}
          </View>
        ) : null}
      </View>
      {!twoPane && dirty ? <View style={[styles.save, { paddingHorizontal: gutter }]}>{bar}</View> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Haut à 8 dp : le bouton « Retour » à la même hauteur que partout ailleurs (règle C4).
  top: { paddingTop: 8, paddingBottom: 10, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  body: { flex: 1 },
  panes: { flexDirection: 'row', gap: 24 },
  side: { width: 400, gap: ScreenGutter },
  content: { gap: 16, paddingBottom: 32 },
  save: { paddingVertical: 8 },
});

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
