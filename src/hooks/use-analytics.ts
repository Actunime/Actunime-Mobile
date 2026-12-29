import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Dimensions, Platform } from 'react-native';

import { configureAnalytics, pageSource, trackEvent, trackScreen, userAgentFor } from '@/lib/analytics';
import { instrumentClient } from '@/lib/analytics-events';
import { api } from '@/lib/client';
import { loadErrorConsent } from '@/lib/error-consent';
import { startErrorReports } from '@/lib/error-reports';

import { Updater } from '../../modules/actunime-updater/src';

const VERSION_KEY = 'actunime_analytics_version';
const NOTIFICATION_PARAM = 'via=notification';

function appVersion(): string {
  try {
    return Updater.getInstalled().versionName;
  } catch {
    return '0';
  }
}

function screenSize(): string {
  const { width, height } = Dimensions.get('screen');
  return `${Math.round(width)}x${Math.round(height)}`;
}

function trackNotificationLink(url: string | null): void {
  if (!url?.includes(NOTIFICATION_PARAM)) return;
  const path = `/${url.replace(/^actunime:\/\//, '').split('?')[0]}`;
  trackEvent('notification-ouverte', { ecran: pageSource(path) });
}

async function trackInstalledUpdate(): Promise<void> {
  const version = appVersion();
  const previous = await AsyncStorage.getItem(VERSION_KEY);
  if (previous && previous !== version) trackEvent('mise-a-jour', { etape: 'installee' });
  if (previous !== version) await AsyncStorage.setItem(VERSION_KEY, version);
}

export function useAnalytics(): void {
  const pathname = usePathname();

  useEffect(() => {
    trackScreen(pathname);
  }, [pathname]);

  useEffect(() => {
    instrumentClient(api());
    void configureAnalytics({ userAgent: userAgentFor(appVersion(), Platform.Version), screen: screenSize, storage: AsyncStorage });
    void loadErrorConsent(AsyncStorage).then(() => startErrorReports(appVersion()));
    void trackInstalledUpdate().catch(() => undefined);
    void Linking.getInitialURL().then(trackNotificationLink).catch(() => undefined);
    const subscription = Linking.addEventListener('url', ({ url }) => trackNotificationLink(url));
    return () => subscription.remove();
  }, []);
}
