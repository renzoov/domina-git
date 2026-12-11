#!/usr/bin/env bash
# Comprobador del escenario «Commits en el main de tu fork» (domina.git). Solo lee tus repositorios: no cambia nada.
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
og="$raiz/../github/original.git"
enOriginal() { git --git-dir="$og" "$@"; }
fallos=0
bien() { printf '  \033[32m✔\033[0m %s\n' "$1"; }
mal() { printf '  \033[31m✘\033[0m %s\n' "$1"; [ -n "$2" ] && printf '    \033[2mPista: %s\033[0m\n' "$2"; fallos=$((fallos + 1)); }
revisar() { if eval "$2" >/dev/null 2>&1; then bien "$1"; else mal "$1" "$3"; fi; }

echo
echo "Comprobando «Commits en el main de tu fork»…"
echo

esperados=$'Añade la causa limeña\nAñade los tamales'
revisar "Sin un rebase, una fusión ni un cherry-pick a medias" '[ ! -d "$(git rev-parse --git-path rebase-merge)" ] && [ ! -d "$(git rev-parse --git-path rebase-apply)" ] && [ ! -e "$(git rev-parse --git-path MERGE_HEAD)" ] && [ ! -e "$(git rev-parse --git-path CHERRY_PICK_HEAD)" ]' "Mira git status: te dice cómo continuar o cancelar."
revisar "Los remotos siguen bien" 'git remote get-url origin | grep -q "github/recetario.git$" && git remote get-url upstream | grep -q "github/original.git$"' "Mira git remote -v: origin es tu fork y upstream, el original."
revisar "El original no cambió" '[ "$(enOriginal log -1 --format=%s main)" = "Ordena la portada por regiones" ]' "Al original no se sube nada: los cambios se proponen con un PR desde tu fork."
revisar "El main de tu fork es igual al del original" '[ "$(enGithub rev-parse main)" = "$(enOriginal rev-parse main)" ]' "Con tu main igual que upstream/main, súbelo con git push --force-with-lease origin main (es tu fork: ahí sí se puede reescribir)."
revisar "Tu main local también" '[ "$(git rev-parse main)" = "$(enOriginal rev-parse main)" ]' "git fetch upstream y, estando en main, git reset --hard upstream/main. Antes, guarda los commits en la rama nueva."
revisar "causa-y-tamales está en tu fork" 'enGithub rev-parse -q --verify refs/heads/causa-y-tamales' "git push -u origin causa-y-tamales"
revisar "Parte del main actual del original" 'enGithub merge-base --is-ancestor "$(enOriginal rev-parse main)" causa-y-tamales' "Pon la rama encima del original: git rebase upstream/main, estando en ella."
revisar "Tiene tus dos commits, y nada más" '[ "$(enGithub log --reverse --format=%s main..causa-y-tamales)" = "$esperados" ]' "Primero crea la rama donde está tu main (git branch causa-y-tamales), y después mueve main."
revisar "Tu rama local es igual a la de tu fork" '[ "$(git rev-parse causa-y-tamales)" = "$(enGithub rev-parse causa-y-tamales)" ]' "Falta un git push."
revisar "No queda nada pendiente" '[ -z "$(git status --porcelain)" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m Un fork se trabaja como cualquier repositorio: main queda igual que el original y cada propuesta va en su rama. --force-with-lease reescribió tu main sin riesgo de pisar nada que no hubieras visto.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
