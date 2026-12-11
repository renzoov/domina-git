#!/usr/bin/env bash
# Comprobador del escenario «Una versión mal etiquetada» (domina.git). Solo lee tus repositorios: no cambia nada.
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
echo "Comprobando «Una versión mal etiquetada»…"
echo

de() { git log --format=%H --grep="$1" main | head -1; }
en() { enGithub rev-parse -q --verify "refs/tags/$1^{commit}"; }
revisar "v1.0 sigue en la primera versión" '[ "$(en v1.0)" = "$(de "Primera versión del recetario")" ]' "La v1.0 estaba bien: no la muevas."
revisar "v1.1 está en «Prepara la versión 1.1»" '[ "$(en v1.1)" = "$(de "Prepara la versión 1.1")" ]' "Muévela con git tag -f -a v1.1 -m \"Versión 1.1\" <hash>, y súbela: git push --force origin v1.1 (una etiqueta ya publicada solo se mueve forzando)."
revisar "v1.2 está en «Prepara la versión 1.2»" '[ "$(en v1.2)" = "$(de "Prepara la versión 1.2")" ]' "git tag -a v1.2 -m \"Versión 1.2\" <hash> y git push origin v1.2."
revisar "v1.2 es una etiqueta anotada" '[ "$(enGithub cat-file -t refs/tags/v1.2 2>/dev/null)" = tag ]' "Con -a y un mensaje: git tag -a v1.2 -m \"Versión 1.2\". Si ya la creaste sin -a, recréala con -f y vuelve a subirla con --force."
revisar "Tus etiquetas son iguales a las de GitHub" 'for t in v1.0 v1.1 v1.2; do [ "$(git rev-parse -q --verify "refs/tags/$t^{commit}")" = "$(en $t)" ] || exit 1; done' "Si moviste una en GitHub desde otro lado: git fetch --tags --force."
revisar "main sigue igual en GitHub" '[ "$(enGithub log -1 --format=%s main)" = "Prepara la versión 1.2" ]' "Esta vez solo cambian las etiquetas."
revisar "No queda nada pendiente" '[ -z "$(git status --porcelain)" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m Una etiqueta publicada no se mueve sola: hay que recrearla y subirla con --force. Por eso se hace solo cuando nadie la usó todavía; si ya la usaron, se publica una versión nueva.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
