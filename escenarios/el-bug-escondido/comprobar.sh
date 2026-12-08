#!/usr/bin/env bash
# Comprobador del escenario «El bug escondido» (domina.git). Solo lee tu repositorio: no cambia nada.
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
echo "Comprobando «El bug escondido»…"
echo

objetivo=$(git log --format=%H -S'pescado y limón' main | head -1)
revisar "No quedó una bisección a medias" '[ ! -e "$(git rev-parse --git-path BISECT_START)" ]' "Cuando Git te diga cuál es el primer commit malo, termina con git bisect reset."
revisar "Estás de vuelta en main" '[ "$(git symbolic-ref -q --short HEAD)" = main ]' "git bisect reset te devuelve; si no, git switch main."
revisar "Existe respuesta.txt" '[ -f respuesta.txt ]' "Créalo dentro de recetario: echo <hash> > respuesta.txt"
respuesta=$([ -f respuesta.txt ] && tr -d ' \r\n' < respuesta.txt)
completo=$(git rev-parse -q --verify "${respuesta}^{commit}" 2>/dev/null)
revisar "respuesta.txt tiene el hash del primer commit que rompe la prueba" '[ -n "$completo" ] && [ "$completo" = "$objetivo" ]' "git bisect start, git bisect bad, git bisect good <primer commit>, y en cada parada: bash prueba.sh. O deja que Git lo haga solo: git bisect run bash prueba.sh"

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m Veinte commits, unas cinco pruebas. Y con git bisect run, ninguna a mano.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
