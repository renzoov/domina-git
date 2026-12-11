#!/usr/bin/env bash
# Una solución, para «node herramientas/escenarios.mjs vivo el-workflow-que-nunca-corrio» (no va en el zip). Corre dentro de recetario.
set -e
git mv .github/workflow .github/workflows
sed -i 's/runs_on:/runs-on:/; s/\[master\]/[main]/' .github/workflows/ci.yml
sed -i 's/href="causa.html"/href="causa-limena.html"/' index.html
git commit -qam "Arregla el CI y el enlace a la causa"
git push -q
sleep 10
