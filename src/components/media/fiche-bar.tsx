import { ChevronDown, LayoutList, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { ScreenGutter, Selected, Tw, alpha } from '@/constants/theme';

export interface IFicheTab {
  id: string;
  label: string;
  icon: LucideIcon;
}

export interface IFicheAction {
  id: string;
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  /** Couleur de l'icône pleine quand l'action est active (favori posé). */
  activeColor?: string;
}

interface IFicheBarProps {
  /** Action principale, sur toute la largeur (suivi d'une œuvre, favori d'une autre fiche). */
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  tabs: IFicheTab[];
  onTab: (id: string) => void;
  actions: IFicheAction[];
  /** Actions rangées sous « ⋯ ». */
  more?: IFicheAction[];
}

export const GENERAL_TAB: IFicheTab = { id: 'general', label: 'Général', icon: LayoutList };

/** Barre d'actions de toutes les fiches (œuvre, personnage, personne, société, musique) : une seule, pour qu'elles ne divergent pas (E249). */
export function FicheBar({ leading, trailing, tabs, onTab, actions, more = [] }: Readonly<IFicheBarProps>) {
  const [tabsOpen, setTabsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  return (
    <>
      <View style={styles.bar}>
        {leading}
        {tabs.length > 1 ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Aller à une section" onPress={() => setTabsOpen(true)} style={styles.tabButton}>
            <LayoutList size={16} color={Tw.color.foreground} />
            <Txt size="sm">Général</Txt>
            <ChevronDown size={14} color={alpha(Tw.color.foreground, 0.6)} style={styles.chevron} />
          </Pressable>
        ) : null}
        {trailing}
      </View>
      <View style={styles.actions}>
        {actions.map((action) => (
          <ActionButton key={action.id} action={action} />
        ))}
        {more.length > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Plus d'actions" accessibilityState={{ expanded: moreOpen }} onPress={() => setMoreOpen((open) => !open)} style={styles.action}>
            <Txt size="sm" weight="bold">
              ⋯
            </Txt>
          </Pressable>
        ) : null}
      </View>
      {moreOpen ? (
        <View style={styles.actions}>
          {more.map((action) => (
            <ActionButton key={action.id} action={action} />
          ))}
        </View>
      ) : null}

      <BottomSheet open={tabsOpen} onClose={() => setTabsOpen(false)} title="Navigation">
        <View style={styles.tabList}>
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = id === GENERAL_TAB.id;
            const color = active ? Selected.color : Tw.color.mutedForeground;
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                onPress={() => {
                  setTabsOpen(false);
                  onTab(id);
                }}
                style={[styles.tabItem, active && styles.tabItemSelected]}
              >
                <Icon size={20} color={color} />
                <Txt size="sm" weight="semibold" color={color} style={styles.flex}>
                  {label}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </>
  );
}

function ActionButton({ action }: Readonly<{ action: IFicheAction }>) {
  const { icon: Icon, activeColor } = action;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!activeColor }} onPress={action.onPress} style={styles.action}>
      <Icon size={16} color={activeColor ?? Tw.color.foreground} fill={activeColor ?? 'transparent'} />
      <Txt size="sm" weight="medium">
        {action.label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: ScreenGutter, borderTopWidth: 1, borderBottomWidth: 1, borderColor: alpha(Tw.color.foreground, 0.05), marginTop: 8 },
  tabButton: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 12, borderRadius: Tw.radius.lg, backgroundColor: Tw.color.card },
  chevron: { marginLeft: 'auto' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: ScreenGutter, paddingTop: 8 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 12, borderRadius: Tw.radius.lg, borderWidth: 1, borderColor: Tw.color.border },
  tabList: { paddingBottom: 24, gap: 4 },
  tabItem: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: Tw.radius.lg, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: 16, paddingVertical: 14 },
  tabItemSelected: { backgroundColor: Selected.backgroundColor, borderColor: Selected.borderColor },
});
