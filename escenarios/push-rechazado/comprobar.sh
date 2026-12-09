#!/usr/bin/env bash
# Comprobador del escenario «Alguien empujó antes» (domina.git). Solo lee tus repositorios: no cambia nada.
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
echo "Comprobando «Alguien empujó antes»…"
echo

revisar "origin sigue apuntando al GitHub de práctica" 'git remote get-url origin | grep -q "github/recetario.git$"' "Mira git remote -v. Si lo cambiaste: git remote set-url origin ../github/recetario.git"
revisar "No hay un rebase ni una fusión a medias" '[ ! -d "$(git rev-parse --git-path rebase-merge)" ] && [ ! -d "$(git rev-parse --git-path rebase-apply)" ] && [ ! -e "$(git rev-parse --git-path MERGE_HEAD)" ]' "Mira git status: te dice cómo continuar."
revisar "El lomo de Luis sigue en GitHub" 'enGithub log main --format=%s | grep -q "lomo saltado"' "Si lo borraste con --force, vuelve a descomprimir el zip: así se pierde el trabajo de otros."
revisar "Tu receta de causa llegó a GitHub" 'enGithub log main --format=%s | grep -q "causa"' "Trae lo de Luis (git pull) y vuelve a hacer git push."
revisar "Tu main tiene el lomo de Luis" 'git log main --format=%s | grep -q "lomo saltado"' "git pull trae su commit y lo integra con el tuyo."
revisar "Tu main y el de GitHub están en el mismo commit" '[ "$(git rev-parse main)" = "$(enGithub rev-parse main)" ]' "Después de integrar, falta git push."
revisar "origin/main está al día" '[ "$(git rev-parse origin/main)" = "$(enGithub rev-parse main)" ]' "git fetch actualiza origin/main."
revisar "No queda nada pendiente" '[ -z "$(git status --porcelain)" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  if [ "$(git rev-list --merges --count main)" -eq 0 ]; then forma='con rebase: tu commit quedó encima del de Luis, en línea recta'; else forma='con un commit de fusión que une tu trabajo con el de Luis'; fi
  printf '\033[32m¡Misión cumplida!\033[0m Lo resolviste %s. Un push rechazado no es un error tuyo: es Git cuidando el trabajo de los demás.\n\n' "$forma"
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
