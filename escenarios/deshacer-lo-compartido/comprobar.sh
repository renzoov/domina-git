#!/usr/bin/env bash
# Comprobador del escenario «Dos errores en una historia compartida» (domina.git). Solo lee tu repositorio: no cambia nada.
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
echo "Comprobando «Dos errores en una historia compartida»…"
echo

revisar "Estás en la rama main" '[ "$(git symbolic-ref -q --short HEAD)" = main ]' "Vuelve con git switch main."
revisar "Sin un revert a medias" '[ ! -e "$(git rev-parse --git-path REVERT_HEAD)" ] && [ ! -d "$(git rev-parse --git-path sequencer)" ]' "Resuelve y sigue con git revert --continue, o cancela con git revert --abort."
revisar "La historia no se reescribió" 'git log main --format=%s | grep -q "Cambia el limón por vinagre" && git log main --format=%s | grep -q "Quita archivos que sobran" && [ "$(git log -1 --format=%s main)" != "Estrena la portada nueva" ]' "Con una historia compartida no se usa reset ni rebase: git revert crea commits nuevos que deshacen los viejos."
revisar "La causa está de vuelta" 'git cat-file -e main:causa.html' "git revert <hash del commit que la borró>. Empieza por el más reciente de los dos."
revisar "Las recetas llevan limón otra vez" 'git show main:ceviche.html | grep -q "limón" && git show main:causa.html | grep -q "limón" && ! git grep -q vinagre main' "git revert <hash de «Cambia el limón por vinagre»>. Si choca con la causa borrada, deshaz primero el borrado."
revisar "El suspiro y la portada nueva siguen" 'git cat-file -e main:postres.html && git show main:index.html | grep -q "familia"' "Deshaz solo los dos commits con errores, no lo que vino después."
revisar "No queda nada pendiente" '[ -z "$(git status --porcelain)" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m git revert deshace un commit del medio sin mover los demás. Con dos, el orden importa: empezar por el más reciente evita conflictos.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
