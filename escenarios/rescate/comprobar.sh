#!/usr/bin/env bash
# Comprobador del escenario «Rescate con reflog» (domina.git). Solo lee tu repositorio: no cambia nada.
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
echo "Comprobando «Rescate con reflog»…"
echo

revisar "Estás en la rama main" '[ "$(git symbolic-ref -q --short HEAD)" = main ]' "Vuelve con git switch main."
revisar "La portada nueva sigue en main" 'git log main --format=%s | grep -q "portada nueva"' "No uses reset --hard hacia los postres: perderías la portada. Trae los commits encima, por ejemplo con git cherry-pick."
revisar "main tiene el suspiro y la mazamorra" 'git show main:postres.html | grep -q "Suspiro" && git show main:postres.html | grep -q "Mazamorra"' "Busca los commits perdidos con git reflog y cópialos con git cherry-pick <hash>."
revisar "Sin operaciones a medias" '[ ! -e "$(git rev-parse --git-path CHERRY_PICK_HEAD)" ] && [ ! -e "$(git rev-parse --git-path MERGE_HEAD)" ] && [ ! -d "$(git rev-parse --git-path rebase-merge)" ]' "Termina lo que empezaste (git cherry-pick --continue) o cancélalo (--abort)."
revisar "No queda nada pendiente" '[ -z "$(git status --porcelain)" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m Los commits no se habían borrado: el reflog sabía dónde estaban. Con cherry-pick los trajiste encima, sin tocar la portada.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
