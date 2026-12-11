#!/usr/bin/env bash
# Comprobador del escenario «El enlace roto» (domina.git). Solo lee tu repositorio: no cambia nada.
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
echo "Comprobando «El enlace roto»…"
echo

objetivo=$(git log --no-renames --diff-filter=D --format=%H -- papa-a-la-huancaina.html | tail -1)
revisar "No quedó una bisección a medias" '[ ! -e "$(git rev-parse --git-path BISECT_START)" ]' "Cuando Git te diga cuál es el primer commit malo, termina con git bisect reset."
revisar "Estás de vuelta en main" '[ "$(git symbolic-ref -q --short HEAD)" = main ]' "git bisect reset te devuelve; si no, git switch main."
revisar "Existe respuesta.txt" '[ -f respuesta.txt ]' "Créalo dentro de recetario, por ejemplo: echo <hash> > respuesta.txt"
respuesta=$([ -f respuesta.txt ] && head -1 respuesta.txt | tr -d ' \r\n')
completo=$(git rev-parse -q --verify "${respuesta}^{commit}" 2>/dev/null)
revisar "La primera línea de respuesta.txt es el hash de un commit" '[ -n "$completo" ]' "Cópialo tal como sale en git log --oneline (al menos 7 caracteres)."
revisar "Es el primer commit que rompe la prueba" '[ "$completo" = "$objetivo" ]' "git bisect start, git bisect bad, git bisect good <primer commit> y, en cada parada, bash prueba.sh. O que lo haga Git: git bisect run bash prueba.sh"
revisar "La historia sigue entera" 'git merge-base --is-ancestor "$objetivo" main' "Arregla con un commit nuevo, sin reescribir lo anterior."
revisar "La prueba pasa en main" 'bash prueba.sh' "Mira qué enlace falla con bash prueba.sh y corrige index.html."
revisar "La huancaína sigue en el menú" 'git show main:index.html | grep -qi "huanca"' "Arregla el enlace en vez de quitarlo: el archivo cambió de nombre."
revisar "No queda nada pendiente (salvo respuesta.txt)" '[ -z "$(git status --porcelain | grep -v " respuesta.txt$")" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m «Acorta los nombres de archivo» renombró dos páginas y actualizó un solo enlace. Con git bisect run, Git probó los commits por ti y lo encontró en unos cinco pasos.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
