import { requireNativeModule } from 'expo-modules-core';

interface IErrorsModule {
  start(dsn: string, release: string, environment: string): void;
}

/** Suivi natif des plantages, nettoyé avant l'envoi. À n'appeler qu'avec l'accord du membre. */
export const NativeErrors = requireNativeModule<IErrorsModule>('ActunimeErrors');
