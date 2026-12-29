#!/usr/bin/env bash
# Envoie à GlitchTip la table de source d'une version publiée : les erreurs s'y lisent alors avec nos noms de fichiers.
# Usage : SENTRY_AUTH_TOKEN=… scripts/envoyer-table-de-source.sh 0.1.0-beta.27
# À lancer depuis le réseau autorisé : GlitchTip refuse les envois venus de GitHub.
set -euo pipefail
VERSION="${1:?version attendue, par exemple 0.1.0-beta.27}"
: "${SENTRY_AUTH_TOKEN:?jeton GlitchTip attendu}"
export SENTRY_AUTH_TOKEN SENTRY_URL="${SENTRY_URL:-https://monitoring.actunime.fr}" SENTRY_ORG="${SENTRY_ORG:-actunime}"
CLI_VERSION=v1.1.0
CLI_SHA256=530412c57dd0c7586fdbf0d6437f75c9138d31e53d1c8421b096ea227524d798

DOSSIER=$(mktemp -d)
trap 'rm -rf -- "$DOSSIER"' EXIT
gh release download "v$VERSION" -R Actunime/Actunime-Mobile -p table-de-source.zip -D "$DOSSIER"
mkdir "$DOSSIER/table"
unzip -q "$DOSSIER/table-de-source.zip" -d "$DOSSIER/table"
curl -fsSL -o "$DOSSIER/cli" "https://gitlab.com/glitchtip/glitchtip-cli/-/jobs/artifacts/$CLI_VERSION/raw/artifacts/glitchtip-cli-linux-x86_64?job=build-linux-x86_64"
echo "$CLI_SHA256  $DOSSIER/cli" | sha256sum -c -
chmod +x "$DOSSIER/cli"
"$DOSSIER/cli" sourcemaps upload --project "${SENTRY_PROJECT:-mobile}" --release "v$VERSION" --wait "$DOSSIER/table"
