#!/usr/bin/env bash
# Comprobador del escenario «Una fusión a medias» (domina.git). Solo lee tu repositorio: no cambia nada.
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
echo "Comprobando «Una fusión a medias»…"
echo

revisar "La fusión está terminada" '[ ! -e "$(git rev-parse --git-path MERGE_HEAD)" ]' "Cuando el archivo esté resuelto: git add ceviche.html y git commit."
revisar "picante quedó fusionada en main" 'git merge-base --is-ancestor picante main' "La fusión se hace estando en main: git merge picante."
revisar "El último commit de main es un commit de fusión" '[ "$(git rev-list --parents -n 1 main | wc -w)" -eq 3 ]' "Si abortaste la fusión, vuelve a hacer git merge picante y resuélvela."
revisar "Sin marcas de conflicto en ceviche.html" '! git show main:ceviche.html | grep -qE "^(<<<<<<<|=======|>>>>>>>)"' "Borra las líneas <<<<<<<, ======= y >>>>>>> al editar el archivo."
revisar "El ceviche lleva cebolla y ají" 'git show main:ceviche.html | grep -q "cebolla" && git show main:ceviche.html | grep -q "ají"' "Quédate con las dos cosas en la misma línea, por ejemplo: Jugo de limón, cebolla morada y ají limo."
revisar "No queda nada pendiente" '[ -z "$(git status --porcelain)" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m Un conflicto no es un error: Git te pide decidir. Editas, marcas con git add y el commit cierra la fusión.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
