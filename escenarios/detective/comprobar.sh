#!/usr/bin/env bash
# Comprobador del escenario «El detective de la historia» (domina.git). Solo lee tu repositorio: no cambia nada.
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
echo "Comprobando «El detective de la historia»…"
echo

objetivo=$(git log --format=%H -S'limón' -- ceviche.html | head -1)
revisar "Existe respuesta.txt" '[ -f respuesta.txt ]' "Créalo dentro de recetario: echo <hash> > respuesta.txt"
respuesta=$([ -f respuesta.txt ] && tr -d ' \r\n' < respuesta.txt)
completo=$(git rev-parse -q --verify "${respuesta}^{commit}" 2>/dev/null)
revisar "respuesta.txt tiene el hash de un commit del repositorio" '[ -n "$completo" ]' "Copia el hash tal como sale en git log --oneline (al menos 7 caracteres)."
revisar "Es el commit que cambió el limón por lima" '[ "$completo" = "$objetivo" ]' "El mensaje no lo dice. Abre los commits con git show y busca el cambio en ceviche.html. Atajo: git log -p -- ceviche.html."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m El commit se llamaba «Ordena las recetas»: por eso conviene un commit por idea, y por eso existen git log -S y git log -p.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
