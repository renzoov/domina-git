#!/usr/bin/env bash
# Comprobador del escenario «Limpia la rama antes de compartirla» (domina.git). Solo lee tu repositorio: no cambia nada.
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
echo "Comprobando «Limpia la rama antes de compartirla»…"
echo

revisar "La rama postres existe" 'git rev-parse -q --verify refs/heads/postres' "Si la borraste, la etiqueta original apunta a donde estaba: git branch postres original."
revisar "Sin rebase a medias" '[ ! -d "$(git rev-parse --git-path rebase-merge)" ] && [ ! -d "$(git rev-parse --git-path rebase-apply)" ]' "Termina con git rebase --continue o cancela con git rebase --abort."
revisar "postres tiene un solo commit encima de main" '[ "$(git rev-list --count main..postres)" -eq 1 ] && [ "$(git rev-parse postres~1)" = "$(git rev-parse main)" ]' "Con git rebase -i main, deja el primero en pick y los demás en squash (o fixup)."
revisar "El mensaje es «Añade la página de postres»" 'git log -1 --format=%s postres | grep -qi "página de postres"' "Cámbialo con git commit --amend -m \"Añade la página de postres\" estando en postres."
revisar "Los archivos quedaron exactamente igual" '[ "$(git rev-parse "postres^{tree}")" = "$(git rev-parse "original^{tree}")" ]' "Compara con git diff original postres: no debería mostrar nada."
revisar "main no cambió" '[ "$(git rev-parse main)" = "$(git rev-parse original~4)" ]' "Reescribe solo postres; main debe quedar como estaba."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m Cuatro commits de «trabajo en curso» se volvieron uno con un buen mensaje. Recuerda la regla de oro: esto se hace antes de compartir la rama.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
