import { SettingsSwitch } from '@/components/settings/settings-ui';

interface IAudienceSwitchesProps {
  usage: boolean;
  anonymous: boolean;
  onUsageChange: (next: boolean) => void;
  onAnonymousChange: (next: boolean) => void;
}

/** Les deux choix de mesure d'audience, les mêmes dans la demande de statistiques et dans Paramètres › Confidentialité. */
export function AudienceSwitches({ usage, anonymous, onUsageChange, onAnonymousChange }: Readonly<IAudienceSwitchesProps>) {
  return (
    <>
      <SettingsSwitch
        label="Statistiques d’usage"
        hint="Écrans ouverts, fonctions utilisées et parcours dans l’application, avec notre outil Umami hébergé par Actunime. Rien n’est relié à votre compte ni transmis à un tiers ; aucun texte que vous tapez n’est envoyé. Actunime est en bêta : ça nous aide à l’améliorer."
        value={usage}
        onChange={onUsageChange}
      />
      <SettingsSwitch
        label="Comptage anonyme"
        hint="Sans votre accord aux statistiques d’usage, nous comptons seulement les écrans et les fonctions utilisées, chacun à part : aucun parcours n’est reconstitué. La loi ne demande pas votre accord pour ce comptage ; décochez pour vous y opposer."
        value={anonymous}
        onChange={onAnonymousChange}
      />
    </>
  );
}
