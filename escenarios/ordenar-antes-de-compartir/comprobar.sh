#!/usr/bin/env bash
# Comprobador del escenario «Ordena la rama antes de pedir revisión» (domina.git). Solo lee tu repositorio: no cambia nada.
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
echo "Comprobando «Ordena la rama antes de pedir revisión»…"
echo

esperados=$'Añade la chicha morada\nAñade la limonada\nAñade el pisco sour'
revisar "Sin un rebase a medias" '[ ! -d "$(git rev-parse --git-path rebase-merge)" ] && [ ! -d "$(git rev-parse --git-path rebase-apply)" ]' "Termina con git rebase --continue o cancela con git rebase --abort."
revisar "La rama bebidas existe" 'git rev-parse -q --verify refs/heads/bebidas' "Si la perdiste, git reflog sabe dónde estaba."
revisar "main no cambió" '[ "$(git log -1 --format=%s main)" = "Añade la receta de causa" ] && [ "$(git rev-list --count main)" -eq 2 ]' "Reescribe solo bebidas: main debe quedar como estaba."
revisar "bebidas parte del main de hoy" 'git merge-base --is-ancestor main bebidas' "Estando en bebidas: git rebase -i main."
revisar "Quedan tres commits, en orden y con buenos mensajes" '[ "$(git log --reverse --format=%s main..bebidas)" = "$esperados" ]' "En el plan del rebase: «arregla la chicha» debajo de la chicha, con fixup; la limonada con reword."
revisar "El arreglo quedó dentro del commit de la chicha" 'git show bebidas~2:chicha.html | grep -q "clavo de olor"' "Mueve la línea de «arregla la chicha» justo debajo de «Añade la chicha morada» y cámbiale pick por fixup."
revisar "Las bebidas no cambiaron" 'git show bebidas:chicha.html | grep -q "clavo de olor" && git show bebidas:limonada.html | grep -q "azúcar" && git show bebidas:pisco.html | grep -q "clara de huevo" && git cat-file -e bebidas:causa.html' "Reordena y une commits, pero sin cambiar los archivos."
revisar "No queda nada pendiente" '[ -z "$(git status --porcelain)" ]' "Mira git status."

echo
if [ "$fallos" -eq 0 ]; then
  printf '\033[32m¡Misión cumplida!\033[0m Un solo git rebase -i main hizo tres cosas: poner la rama al día, esconder el arreglo dentro de su commit y corregir un mensaje. Se hace antes de compartir la rama, nunca después.\n\n'
  exit 0
fi
printf 'Te %s. Sigue: puedes ejecutar el comprobador las veces que quieras.\n\n' "$([ "$fallos" -eq 1 ] && echo 'falta 1 cosa' || echo "faltan $fallos cosas")"
exit 1
