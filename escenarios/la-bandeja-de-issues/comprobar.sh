#!/usr/bin/env bash
# Comprobador del escenario «La bandeja de issues» (domina.git). Le pregunta a GitHub con gh: no cambia nada.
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
echo "Comprobando «La bandeja de issues» en $repo…"
echo

iss() { gh issue view "$1" -R "$repo" --json "$2" -q "$3" 2>/dev/null; }
cerrado() { [ "$(iss "$1" state .state)" = CLOSED ]; }
sinCompletar() { r=$(iss "$1" stateReason .stateReason); [ "$r" = NOT_PLANNED ] || [ "$r" = DUPLICATE ]; }
revisar "#4 tiene la etiqueta bug" 'iss 4 labels ".labels[].name" | grep -qx bug' "gh issue edit 4 --add-label bug (o desde la web, en Labels)."
revisar "El enlace al ceviche está arreglado en main" 'archivo index.html | grep -q "href=\"ceviche.html\""' "Corrige index.html, confírmalo y súbelo a main."
revisar "Un commit de main cierra el #4" 'gh api "repos/$repo/commits?sha=main" -q ".[].commit.message" | grep -Eqi "(close[sd]?|fix(e[sd])?|resolve[sd]?) #4"' "El mensaje del commit lleva una palabra de cierre: «Arregla el enlace al ceviche (closes #4)»."
revisar "#4 está cerrado como completado" 'cerrado 4 && [ "$(iss 4 stateReason .stateReason)" = COMPLETED ]' "Se cierra solo cuando el commit con «closes #4» llega a main. Si acabas de subirlo, espera unos segundos."
revisar "#5 tiene la etiqueta enhancement y sigue abierto" 'iss 5 labels ".labels[].name" | grep -qx enhancement && ! cerrado 5' "gh issue edit 5 --add-label enhancement"
revisar "#2 está cerrado sin completar" 'cerrado 2 && sinCompletar 2' "gh issue close 2 --reason \"not planned\", o en la web: Close as duplicate."
revisar "#2 dice de qué es duplicado" 'iss 2 comments ".comments[].body" | grep -q "#1"' "Un comentario: «Duplicado de #1». gh issue close acepta --comment."
revisar "#3 tiene una respuesta y está cerrado como not planned" 'cerrado 3 && sinCompletar 3 && [ "$(iss 3 comments ".comments | length")" -ge 1 ]' "gh issue comment 3 --body \"…\" y gh issue close 3 --reason \"not planned\"."
revisar "#1 sigue abierto y está asignado a ti" '! cerrado 1 && iss 1 assignees ".assignees[].login" | grep -qx "$yo"' "gh issue edit 1 --add-assignee @me"

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m Cada issue terminó donde corresponde: el error, cerrado por el commit que lo arregla; el duplicado y la pregunta, cerrados sin completar; la mejora y el pedido, abiertos y ordenados.\n'
  printf 'Cuando quieras, borra el repositorio de prueba: mira «AL TERMINAR» en LEEME.txt.\n\n'
  exit 0
fi
if [ "$corriendo" -eq 1 ]; then
  printf '\033[33mUn workflow todavía está corriendo.\033[0m Espera con  gh run watch  y vuelve a comprobar.\n\n'
  exit 3
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
