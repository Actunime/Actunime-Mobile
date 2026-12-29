import { SettingsSwitch } from '@/components/settings/settings-ui';

interface IAudienceSwitchesProps {
  usage: boolean;
  anonymous: boolean;
  errors: boolean;
  onUsageChange: (next: boolean) => void;
  onAnonymousChange: (next: boolean) => void;
  onErrorsChange: (next: boolean) => void;
}

/** Les choix de mesure d'audience et de suivi des erreurs, les mêmes dans la demande de statistiques et dans Paramètres › Confidentialité. */
export function AudienceSwitches({
  usage,
  anonymous,
  errors,
  onUsageChange,
  onAnonymousChange,
  onErrorsChange,
}: Readonly<IAudienceSwitchesProps>) {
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
      <SettingsSwitch
        label="Suivi des erreurs"
        hint="Quand l’application plante ou qu’un écran ne s’affiche pas, un rapport technique est envoyé à notre outil GlitchTip, hébergé par Actunime, pour nous aider à corriger. Il ne contient ni votre compte, ni les sites que vous lisez."
        value={errors}
        onChange={onErrorsChange}
      />
    </>
  );
}
