#!/usr/bin/env bash
# Comprobador del escenario «Primer commit sin secretos» (domina.git). Solo lee tu repositorio: no cambia nada.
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
echo "Comprobando «Primer commit sin secretos»…"
echo

revisar "Hay al menos un commit" 'git rev-parse -q --verify HEAD' "Prepara con git add y confirma con git commit -m \"…\"."
revisar "Las recetas están en el último commit" 'git cat-file -e HEAD:index.html && git cat-file -e HEAD:ceviche.html && git cat-file -e HEAD:lomo.html' "Revisa con git show --stat qué entró en el commit."
revisar ".env nunca entró en un commit" '[ -z "$(git log --all --format=%H -- .env)" ]' "Si ya lo confirmaste, no basta con borrarlo: tiene que salir de la historia. Lo más simple aquí: vuelve a descomprimir el zip y crea el .gitignore antes del primer git add."
revisar "node_modules/ nunca entró en un commit" '[ -z "$(git log --all --format=%H -- node_modules)" ]' "Agrega node_modules/ al .gitignore antes de git add."
revisar "Hay un .gitignore confirmado que ignora .env y node_modules/" 'git cat-file -e HEAD:.gitignore && git check-ignore -q .env && git check-ignore -q node_modules/servidor/index.js' "Crea .gitignore con una línea .env y otra node_modules/ y confírmalo."
revisar "No queda nada pendiente (git status limpio)" '[ -z "$(git status --porcelain)" ]' "Mira git status: prepara y confirma lo que falte."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m Ignorar antes del primer git add es la forma segura de que un secreto no entre nunca en la historia.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
