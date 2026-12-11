#!/usr/bin/env bash
# Una solución, para «node herramientas/escenarios.mjs vivo lo-que-el-workflow-necesita» (no va en el zip). Corre dentro de recetario.
set -e
gh variable set CIUDAD --body Lima >/dev/null
gh secret set CLAVE_RECETARIO --body "una-clave-de-prueba" >/dev/null
sed -i 's/^  contents: read$/  contents: read\n  issues: write/' .github/workflows/revision.yml
git commit -qam "Da permiso para etiquetar issues"
git push -q
sleep 10
