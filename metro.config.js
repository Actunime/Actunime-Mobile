const path = require('path');
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

// Configuration d'Expo, plus l'identifiant qui relie le code compilé à sa table de source (GlitchTip).
const config = getSentryExpoConfig(__dirname, { includeWebReplay: false });
const upstream = config.resolver.resolveRequest;

// Thème global : React Native normalise toutes ses couleurs par ce module ; on le remplace par un branchement qui
// applique le thème du membre aux couleurs de la charte (voir `src/lib/color-remap.ts`).
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@react-native/normalize-colors') {
    return { type: 'sourceFile', filePath: path.resolve(__dirname, 'src/lib/normalize-colors-remap.js') };
  }
  return (upstream ?? context.resolveRequest)(context, moduleName, platform);
};

// Hermes V1 rend `undefined` à la place du résultat d'un `await` dans une fonction fléchée `async` qui a un paramètre par
// défaut (facebook/hermes#1761). Expo contourne le défaut, mais le minifieur recrée cette forme ensuite en changeant les
// méthodes en fonctions fléchées : on le lui interdit (E249 ; listes vides et « Serveur Actunime inaccessible »).
const { minifierConfig } = config.transformer;
config.transformer.minifierConfig = { ...minifierConfig, compress: { ...minifierConfig?.compress, arrows: false } };

module.exports = config;
