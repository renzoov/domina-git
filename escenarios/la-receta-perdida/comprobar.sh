#!/usr/bin/env bash
# Comprobador del escenario «La receta que desapareció» (domina.git). Solo lee tu repositorio: no cambia nada.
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
echo "Comprobando «La receta que desapareció»…"
echo

objetivo=$(git log --format=%H --diff-filter=D -- tacu-tacu.html | tail -1)
revisar "Existe respuesta.txt" '[ -f respuesta.txt ]' "Créalo dentro de recetario, por ejemplo: echo <hash> > respuesta.txt"
respuesta=$([ -f respuesta.txt ] && head -1 respuesta.txt | tr -d ' \r\n')
completo=$(git rev-parse -q --verify "${respuesta}^{commit}" 2>/dev/null)
revisar "La primera línea de respuesta.txt es el hash de un commit" '[ -n "$completo" ]' "Cópialo tal como sale en git log --oneline (al menos 7 caracteres)."
revisar "Es el commit que borró tacu-tacu.html" '[ "$completo" = "$objetivo" ]' "El mensaje no lo dice. git log -- tacu-tacu.html muestra los commits que tocaron el archivo; git log --stat, qué archivos cambió cada uno."
revisar "La segunda línea es su autora" 'sed -n 2p respuesta.txt | grep -qi "marta"' "El autor sale en git log y en git show <hash>. Ojo: no fue quien escribió la receta."
revisar "tacu-tacu.html está de vuelta, confirmado" 'git cat-file -e HEAD:tacu-tacu.html' "Recupera el archivo y haz el commit «Recupera el tacu tacu»."
revisar "Es la versión de justo antes de borrarse" '[ -n "$objetivo" ] && [ "$(git rev-parse HEAD:tacu-tacu.html)" = "$(git rev-parse "$objetivo~1:tacu-tacu.html")" ]' "La última versión es la del commit anterior al que lo borró: git show <hash>~1:tacu-tacu.html > tacu-tacu.html"
revisar "El commit dice «Recupera el tacu tacu»" 'git log -1 --format=%s | grep -qi "recupera el tacu tacu"' "Si ya lo hiciste con otro mensaje: git commit --amend -m \"Recupera el tacu tacu\""
revisar "No queda nada pendiente (salvo respuesta.txt)" '[ -z "$(git status --porcelain | grep -v " respuesta.txt$")" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m «Ordena las recetas» también borraba una. git log -- archivo encuentra hasta los commits que lo borraron, y git show <commit>:archivo trae cualquier versión del pasado.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
