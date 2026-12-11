#!/usr/bin/env bash
# Comprobador del escenario «Lo que no debía estar en la historia» (domina.git). Solo lee tu repositorio: no cambia nada.
# Uso, desde la carpeta recetario:  bash ../comprobar.sh

raiz=$(git rev-parse --show-toplevel 2>/dev/null)
if [ -z "$raiz" ]; then
  echo "No estás dentro del repositorio. Entra primero:  cd recetario  y luego:  bash ../comprobar.sh"
  exit 2
fi
cd "$raiz" || exit 2
fallos=0
bien() { printf '  \033[32m✔\033[0m %s\n' "$1"; }
mal() { printf '  \033[31m✘\033[0m %s\n' "$1"; [ -n "$2" ] && printf '    \033[2mPista: %s\033[0m\n' "$2"; fallos=$((fallos + 1)); }
revisar() { if eval "$2" >/dev/null 2>&1; then bien "$1"; else mal "$1" "$3"; fi; }

echo
echo "Comprobando «Lo que no debía estar en la historia»…"
echo

revisar "Los borradores y config.local.json siguen en tu carpeta" '[ -f borradores/lomo.html ] && [ -f borradores/aji.html ] && [ -f config.local.json ]' "git rm --cached los suelta sin borrarlos. Si los borraste, vuelve a descomprimir el zip."
revisar "El último commit ya no los tiene" '[ -z "$(git ls-tree -r --name-only HEAD | grep -E "^(borradores/|config\.local\.json$)")" ]' "git rm -r --cached borradores config.local.json, y después un commit."
revisar "Las recetas siguen en el último commit" 'git cat-file -e HEAD:index.html && git cat-file -e HEAD:ceviche.html && git cat-file -e HEAD:causa.html' "Suelta solo lo que sobra, no las recetas."
revisar "El .gitignore está confirmado" 'git cat-file -e HEAD:.gitignore' "Agrégalo con git add .gitignore y confírmalo."
revisar "Git ignora los borradores, la configuración y los .log" 'git check-ignore -q borradores/nuevo.html && git check-ignore -q config.local.json && git check-ignore -q otro.log' "Una línea por patrón: borradores/, config.local.json y *.log. Pruébalo con git check-ignore -v <archivo>."
revisar "No queda nada pendiente" '[ -z "$(git status --porcelain)" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m .gitignore solo actúa sobre lo que Git no sigue: para lo que ya estaba confirmado hace falta git rm --cached. Ojo: los commits viejos todavía los tienen.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
