import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/chip';
import { Field } from '@/components/form-fields';
import { StatusNote } from '@/components/settings/settings-ui';
import { errorMessage } from '@/components/states';
import { Tw } from '@/constants/theme';
import { pickImage, type IPickKind } from '@/lib/image-picker';

const SIZES = { square: { width: 72, height: 72 }, poster: { width: 72, height: 108 }, banner: { width: 180, height: 72 } } as const;

interface IImageFieldProps {
  label: string;
  /** Libellés des boutons, selon qu'une image existe déjà. */
  replaceLabel: string;
  addLabel: string;
  /** Recadrage demandé au sélecteur de photos. */
  pick: IPickKind;
  shape: keyof typeof SIZES;
  contain?: boolean;
  /** Image actuelle de la fiche. */
  current?: string | null;
  /** Image choisie par le membre, en data URL. */
  value: string | null;
  onChange: (file: string | null) => void;
}

/** Image d'une fiche dans un formulaire de proposition : aperçu, choix dans les photos, retour en arrière. */
export function ImageField({ label, replaceLabel, addLabel, pick, shape, contain, current, value, onChange }: Readonly<IImageFieldProps>) {
  const [error, setError] = useState<string | null>(null);
  const shown = value ?? current;
  const choose = () => {
    setError(null);
    pickImage(pick)
      .then((file) => file && onChange(file))
      .catch((reason: unknown) => setError(errorMessage(reason)));
  };
  return (
    <Field label={label}>
      <View style={styles.row}>
        {shown ? <Image source={{ uri: shown }} style={[styles.image, SIZES[shape]]} contentFit={contain ? 'contain' : 'cover'} /> : null}
        <Chip label={shown ? replaceLabel : addLabel} onPress={choose} />
        {value ? <Chip label="Annuler" onPress={() => onChange(null)} /> : null}
      </View>
      {error ? <StatusNote tone="error">{error}</StatusNote> : null}
    </Field>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  image: { borderRadius: Tw.radius.lg, backgroundColor: Tw.color.muted },
});
