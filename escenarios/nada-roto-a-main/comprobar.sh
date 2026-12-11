#!/usr/bin/env bash
# Comprobador del escenario «Que nada roto llegue a main» (domina.git). Le pregunta a GitHub con gh: no cambia nada.
# Uso, desde la carpeta recetario:  bash ../comprobar.sh
# Sale con 0 si está resuelto, con 1 si falta algo y con 3 si un workflow todavía corre.

raiz=$(git rev-parse --show-toplevel 2>/dev/null)
if [ -z "$raiz" ]; then
  echo "No estás dentro del repositorio. Entra primero:  cd recetario  y luego:  bash ../comprobar.sh"
  exit 2
fi
cd "$raiz" || exit 2
command -v gh >/dev/null 2>&1 || { echo "Falta la CLI de GitHub (gh). Instálala desde https://cli.github.com"; exit 2; }
gh auth status >/dev/null 2>&1 || { echo "Inicia sesión en gh primero: gh auth login"; exit 2; }
git remote get-url origin >/dev/null 2>&1 || { echo "Este escenario todavía no está en GitHub. Prepáralo primero: bash ../preparar.sh"; exit 2; }
repo=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null)
[ -n "$repo" ] || { echo "No encuentro en GitHub el repositorio de origin ($(git remote get-url origin))."; exit 2; }
yo=$(gh api user -q .login)

fallos=0
corriendo=0
bien() { printf '  \033[32m✔\033[0m %s\n' "$1"; }
mal() { printf '  \033[31m✘\033[0m %s\n' "$1"; [ -n "$2" ] && printf '    \033[2mPista: %s\033[0m\n' "$2"; fallos=$((fallos + 1)); }
revisar() { if eval "$2" >/dev/null 2>&1; then bien "$1"; else mal "$1" "$3"; fi; }
# El último commit de main en GitHub, y un archivo de main tal como está en GitHub
enMain() { gh api "repos/$repo/commits/main" -q .sha 2>/dev/null; }
archivo() { gh api -H "Accept: application/vnd.github.raw" "repos/$repo/contents/$1?ref=main" 2>/dev/null; }
# La última ejecución de un workflow en main: deja id, estado, conclusión y commit en ej_id, ej_estado, ej_fin y ej_sha
ultima() {
  local u
  u=$(gh run list -R "$repo" --workflow "$1" --branch main -L 1 --json databaseId,status,conclusion,headSha -q '.[0] | "\(.databaseId) \(.status) \(.conclusion) \(.headSha)"' 2>/dev/null)
  read -r ej_id ej_estado ej_fin ej_sha <<< "$u"
  if [ -n "$ej_estado" ] && [ "$ej_estado" != completed ]; then corriendo=1; fi
}
pasos() { gh run view "$ej_id" -R "$repo" --json jobs -q "$1" 2>/dev/null; }

echo
echo "Comprobando «Que nada roto llegue a main» en $repo…"
echo

reglas() { gh api "repos/$repo/rules/branches/main" -q "$1" 2>/dev/null; }
revisar "main exige un pull request" 'reglas ".[].type" | grep -qx pull_request' "Settings → Rules → Rulesets → New branch ruleset, sobre la rama por defecto, con Require a pull request before merging."
revisar "main exige que pase el check enlaces" 'reglas ".[] | select(.type == \"required_status_checks\") | .parameters.required_status_checks[].context" | grep -qx enlaces' "En el mismo ruleset: Require status checks to pass, y agrega enlaces."
revisar "El PR #1 se fusionó" '[ "$(gh pr view 1 -R "$repo" --json state -q .state)" = MERGED ]' "Arregla el enlace en la rama limonada, espera el check y fusiona: gh pr merge 1 --squash."
revisar "Su check enlaces pasó" 'gh pr view 1 -R "$repo" --json statusCheckRollup -q ".statusCheckRollup[] | select(.name == \"enlaces\") | .conclusion" | grep -qx SUCCESS' "El último commit del PR tiene que pasar enlaces antes de fusionar."
revisar "Se fusionó con squash: main no tiene commits de fusión" '[ -z "$(gh api "repos/$repo/commits?sha=main" -q ".[] | select(.parents | length > 1) | .sha")" ]' "gh pr merge 1 --squash (o, en la web, Squash and merge)."
ultima ci.yml
revisar "La última ejecución de ci.yml en main pasó" '[ "$ej_estado" = completed ] && [ "$ej_fin" = success ]' "Después de fusionar, el CI corre en main: mira su log si falla."
revisar "Corrió sobre el último commit de main" '[ -n "$ej_sha" ] && [ "$ej_sha" = "$(enMain)" ]' "Si arreglaste algo que no está en el código (un secret, una configuración), vuelve a correrla: gh run rerun --failed, o un commit nuevo."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m Desde ahora, nada llega a main sin un PR y sin el check en verde. El enlace roto lo frenó el check, no la suerte.\n'
  printf 'Cuando quieras, borra el repositorio de prueba: mira «AL TERMINAR» en LEEME.txt.\n\n'
  exit 0
fi
if [ "$corriendo" -eq 1 ]; then
  printf '\033[33mUn workflow todavía está corriendo.\033[0m Espera con  gh run watch  y vuelve a comprobar.\n\n'
  exit 3
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
