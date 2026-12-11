#!/usr/bin/env bash
# Una solución, para «node herramientas/escenarios.mjs vivo linux-y-windows» (no va en el zip). Corre dentro de recetario.
set -e
cat > .github/workflows/ci.yml <<'EOF'
name: CI
on:
  push:
    branches: [main]

jobs:
  probar:
    strategy:
      fail-fast: false
      matrix:
        os: [ubuntu-latest, windows-latest]
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 24
      - run: npm test
EOF
sed -i "s|join('recetas', archivo)|\`recetas/\${archivo}\`|" prueba.mjs
git commit -qam "Prueba en Linux y en Windows"
git push -q
sleep 10
