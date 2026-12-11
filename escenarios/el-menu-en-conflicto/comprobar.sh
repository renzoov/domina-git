#!/usr/bin/env bash
# Comprobador del escenario «Tres ramas y un menú» (domina.git). Solo lee tu repositorio: no cambia nada.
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
echo "Comprobando «Tres ramas y un menú»…"
echo

revisar "Estás en la rama main" '[ "$(git symbolic-ref -q --short HEAD)" = main ]' "Las fusiones se hacen estando en main: git switch main."
revisar "Sin una fusión a medias" '[ ! -e "$(git rev-parse --git-path MERGE_HEAD)" ]' "Cuando index.html esté resuelto: git add index.html y git commit."
revisar "main tiene la chicha y el suspiro" 'git cat-file -e main:chicha.html && git cat-file -e main:suspiro.html' "git merge bebidas y, después, git merge postres."
revisar "El menú tiene todas las recetas" 'm=$(git show main:index.html); echo "$m" | grep -q "Ceviche" && echo "$m" | grep -q "Causa" && echo "$m" | grep -q "Chicha morada" && echo "$m" | grep -q "Suspiro"' "Al resolver el conflicto, deja las dos líneas nuevas: la de la chicha y la del suspiro."
revisar "Sin marcas de conflicto en el menú" '! git show main:index.html | grep -qE "^(<<<<<<<|=======|>>>>>>>)"' "Borra las líneas <<<<<<<, ======= y >>>>>>>."
revisar "bebidas y postres ya no existen" '! git rev-parse -q --verify refs/heads/bebidas && ! git rev-parse -q --verify refs/heads/postres' "Ya están en main: git branch -d bebidas postres."
revisar "experimento sigue ahí, sin fusionar" 'git rev-parse -q --verify refs/heads/experimento && ! git merge-base --is-ancestor experimento main' "git branch -d experimento se niega a borrarla: así te avisa Git que perderías trabajo. Si la borraste con -D, vuelve a descomprimir el zip."
revisar "No queda nada pendiente" '[ -z "$(git status --porcelain)" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m La primera fusión fue un avance rápido y la segunda pidió resolver el menú. Y git branch -d solo borra lo que ya está a salvo en otra rama.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
