#!/usr/bin/env bash
# Una solución, para «node herramientas/escenarios.mjs vivo el-sitio-que-no-se-publica» (no va en el zip). Corre dentro de recetario.
set -e
repo=$(gh repo view --json nameWithOwner -q .nameWithOwner)
gh api "repos/$repo/pages" -X POST -f build_type=workflow >/dev/null
sed -i 's/^  contents: read$/  contents: read\n  pages: write\n  id-token: write/' .github/workflows/publicar.yml
sed -i 's|^      - uses: actions/upload-pages-artifact@v5$|      - uses: actions/upload-pages-artifact@v5\n        with:\n          path: sitio/|' .github/workflows/publicar.yml
git commit -qam "Publica la carpeta sitio en Pages"
git push -q
sleep 10
