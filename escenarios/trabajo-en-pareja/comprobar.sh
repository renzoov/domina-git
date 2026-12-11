#!/usr/bin/env bash
# Comprobador del escenario «Una rama compartida con Luis» (domina.git). Solo lee tus repositorios: no cambia nada.
# Uso, desde la carpeta recetario:  bash ../comprobar.sh

raiz=$(git rev-parse --show-toplevel 2>/dev/null)
if [ -z "$raiz" ]; then
  echo "No estás dentro del repositorio. Entra primero:  cd recetario  y luego:  bash ../comprobar.sh"
  exit 2
fi
cd "$raiz" || exit 2
gh="$raiz/../github/recetario.git"
if [ ! -d "$gh" ]; then
  echo "No encuentro el GitHub de práctica en ../github/recetario.git. Vuelve a descomprimir el zip."
  exit 2
fi
enGithub() { git --git-dir="$gh" "$@"; }
fallos=0
bien() { printf '  \033[32m✔\033[0m %s\n' "$1"; }
mal() { printf '  \033[31m✘\033[0m %s\n' "$1"; [ -n "$2" ] && printf '    \033[2mPista: %s\033[0m\n' "$2"; fallos=$((fallos + 1)); }
revisar() { if eval "$2" >/dev/null 2>&1; then bien "$1"; else mal "$1" "$3"; fi; }

echo
echo "Comprobando «Una rama compartida con Luis»…"
echo

revisar "origin sigue apuntando al GitHub de práctica" 'git remote get-url origin | grep -q "github/recetario.git$"' "Mira git remote -v. Si lo cambiaste: git remote set-url origin ../github/recetario.git"
revisar "No hay un rebase ni una fusión a medias" '[ ! -d "$(git rev-parse --git-path rebase-merge)" ] && [ ! -d "$(git rev-parse --git-path rebase-apply)" ] && [ ! -e "$(git rev-parse --git-path MERGE_HEAD)" ]' "Mira git status: te dice cómo continuar."
revisar "El arroz con leche de Luis sigue en GitHub" 'enGithub log postres --format=%s | grep -q "arroz con leche"' "Si lo borraste con --force, vuelve a descomprimir el zip: así se pierde el trabajo de otros."
revisar "Tus picarones y alfajores llegaron a GitHub" 'enGithub log postres --format=%s | grep -q "picarones" && enGithub log postres --format=%s | grep -q "alfajores"' "Estando en postres: trae lo de Luis y vuelve a hacer git push."
revisar "postres quedó en una sola línea, sin commit de fusión" '[ -z "$(enGithub rev-list --merges main..postres)" ]' "Integra con git pull --rebase en vez de git pull. Si ya subiste una fusión, no la arregles con --force: vuelve a descomprimir el zip."
revisar "Tu postres es igual a la de GitHub" '[ "$(git rev-parse postres)" = "$(enGithub rev-parse postres)" ]' "Después de integrar, falta git push."
revisar "bebidas está en GitHub, igual que la tuya" 'enGithub rev-parse -q --verify refs/heads/bebidas && [ "$(git rev-parse bebidas)" = "$(enGithub rev-parse bebidas)" ]' "Desde bebidas: git push -u origin bebidas."
revisar "bebidas está en pareja con origin/bebidas" '[ "$(git rev-parse --abbrev-ref "bebidas@{upstream}")" = origin/bebidas ]' "El -u de git push -u origin bebidas deja la pareja configurada. Si ya la subiste: git branch -u origin/bebidas bebidas."
revisar "main no cambió en GitHub" '[ "$(enGithub log -1 --format=%s main)" = "Primera versión del recetario" ]' "Esta vez se trabaja en postres y bebidas: main se queda como está."
revisar "No queda nada pendiente" '[ -z "$(git status --porcelain)" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m git pull --rebase dejó tus postres encima de los de Luis, en una sola línea, y git push -u publicó bebidas con su pareja ya configurada.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
