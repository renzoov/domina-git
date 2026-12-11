#!/usr/bin/env bash
# Comprobador del escenario «El sitio que no se publica» (domina.git). Le pregunta a GitHub con gh: no cambia nada.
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
echo "Comprobando «El sitio que no se publica» en $repo…"
echo

revisar "Pages publica desde GitHub Actions" '[ "$(gh api "repos/$repo/pages" -q .build_type 2>/dev/null)" = workflow ]' "Settings → Pages → Build and deployment → Source: GitHub Actions."
ultima publicar.yml
revisar "La última ejecución de publicar.yml en main pasó" '[ "$ej_estado" = completed ] && [ "$ej_fin" = success ]' "Abre el job que falla: gh run view --log-failed. Fíjate en la carpeta que sube upload-pages-artifact y en los permisos que pide deploy-pages."
revisar "Corrió sobre el último commit de main" '[ -n "$ej_sha" ] && [ "$ej_sha" = "$(enMain)" ]' "Si arreglaste algo que no está en el código (un secret, una configuración), vuelve a correrla: gh run rerun --failed, o un commit nuevo."
url=$(gh api "repos/$repo/pages" -q .html_url 2>/dev/null)
revisar "El sitio responde, con el recetario" 'curl -fsSL "$url" | grep -q "Recetario de la familia"' "La dirección es $url. Si la ejecución acaba de terminar, espera un minuto: Pages tarda un poco la primera vez."
revisar "Y la página del ceviche también" 'curl -fsSL "${url%/}/ceviche.html" | grep -q "Ceviche"' "Se publica lo que hay en la carpeta que sube upload-pages-artifact (con path:)."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m Hacían falta tres cosas: la fuente de Pages en Settings, los permisos pages e id-token, y decirle a upload-pages-artifact qué carpeta subir. Desde ahora, cada push a main vuelve a publicar el sitio.\n'
  printf 'Cuando quieras, borra el repositorio de prueba: mira «AL TERMINAR» en LEEME.txt.\n\n'
  exit 0
fi
if [ "$corriendo" -eq 1 ]; then
  printf '\033[33mUn workflow todavía está corriendo.\033[0m Espera con  gh run watch  y vuelve a comprobar.\n\n'
  exit 3
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
