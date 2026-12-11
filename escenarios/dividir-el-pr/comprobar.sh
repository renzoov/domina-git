#!/usr/bin/env bash
# Comprobador del escenario «Un PR demasiado grande» (domina.git). Solo lee tus repositorios: no cambia nada.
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
echo "Comprobando «Un PR demasiado grande»…"
echo

postres=$'Añade el suspiro limeño\nAñade la mazamorra morada'
portada=$'Corrige el título de la portada\nAgrega un pie a la portada'
revisar "Sin un rebase, una fusión ni un cherry-pick a medias" '[ ! -d "$(git rev-parse --git-path rebase-merge)" ] && [ ! -d "$(git rev-parse --git-path rebase-apply)" ] && [ ! -e "$(git rev-parse --git-path MERGE_HEAD)" ] && [ ! -e "$(git rev-parse --git-path CHERRY_PICK_HEAD)" ]' "Mira git status: te dice cómo continuar o cancelar."
revisar "main sigue igual en GitHub" '[ "$(enGithub log -1 --format=%s main)" = "Primera versión del recetario" ]' "main está protegida: los cambios llegan por PR, no con un push directo."
revisar "postres está en GitHub, desde main, con sus dos commits" 'enGithub rev-parse -q --verify refs/heads/postres && [ "$(enGithub log --reverse --format=%s main..postres)" = "$postres" ]' "git switch -c postres main, y trae los dos commits de postres con git cherry-pick <hash> <hash>. Después, git push -u origin postres."
revisar "postres no toca la portada" '[ "$(enGithub rev-parse postres:index.html)" = "$(enGithub rev-parse main:index.html)" ]' "En postres solo van el suspiro y la mazamorra."
revisar "portada está en GitHub, desde main, con sus dos commits" 'enGithub rev-parse -q --verify refs/heads/portada && [ "$(enGithub log --reverse --format=%s main..portada)" = "$portada" ]' "Lo mismo para portada: desde main, con el título y el pie."
revisar "portada no trae postres" '! enGithub cat-file -e portada:suspiro.html && ! enGithub cat-file -e portada:mazamorra.html' "En portada solo van los dos cambios de index.html."
revisar "cambios ya no está en GitHub" '! enGithub rev-parse -q --verify refs/heads/cambios' "git push origin --delete cambios"
revisar "Tus ramas están iguales que las de GitHub" '[ "$(git rev-parse postres)" = "$(enGithub rev-parse postres)" ] && [ "$(git rev-parse portada)" = "$(enGithub rev-parse portada)" ]' "Sube las dos con git push -u origin <rama>."
revisar "No queda nada pendiente" '[ -z "$(git status --porcelain)" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m Dos PR chicos se revisan mejor que uno grande. cherry-pick arma cada rama desde main, y borrar la rama vieja en GitHub cierra su PR.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
