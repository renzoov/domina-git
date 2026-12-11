#!/usr/bin/env bash
# Una solución, para «node herramientas/escenarios.mjs vivo la-bandeja-de-issues» (no va en el zip). Corre dentro de recetario.
set -e
gh issue edit 4 --add-label bug >/dev/null
gh issue edit 5 --add-label enhancement >/dev/null
gh issue close 2 --reason "not planned" --comment "Duplicado de #1" >/dev/null
gh issue comment 3 --body "Sí: la lima es más dulce, pero funciona." >/dev/null
gh issue close 3 --reason "not planned" >/dev/null
gh issue edit 1 --add-assignee @me >/dev/null
sed -i 's/cevche.html/ceviche.html/' index.html
git commit -qam "Arregla el enlace al ceviche (closes #4)"
git push -q
sleep 20
