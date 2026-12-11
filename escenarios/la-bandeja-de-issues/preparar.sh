#!/usr/bin/env bash
# Prepara el escenario «La bandeja de issues» (domina.git) en tu cuenta de GitHub: crea el repositorio
# público domina-la-bandeja-de-issues, sube el recetario y deja el problema listo.
# Uso, desde la carpeta del escenario:  bash preparar.sh

cd "$(dirname "$0")/recetario" || exit 2
command -v gh >/dev/null 2>&1 || { echo "Falta la CLI de GitHub (gh). Instálala desde https://cli.github.com"; exit 2; }
gh auth status >/dev/null 2>&1 || { echo "Inicia sesión en gh primero: gh auth login"; exit 2; }
yo=$(gh api user -q .login) || exit 2
nombre=domina-la-bandeja-de-issues
if git remote get-url origin >/dev/null 2>&1; then
  echo "Este escenario ya está preparado: su repositorio es $(git remote get-url origin)"
  exit 2
fi
if gh repo view "$yo/$nombre" >/dev/null 2>&1; then
  echo "Ya tienes un repositorio $yo/$nombre, de un intento anterior. Bórralo primero (mira «AL TERMINAR» en LEEME.txt)."
  exit 2
fi
set -e
echo "Creando $yo/$nombre…"
gh repo create "$nombre" --public --description "Escenario de domina.git: La bandeja de issues" --source=. --remote=origin >/dev/null
git push -q -u origin main
nuevo() { gh issue create -R "$yo/$nombre" --title "$1" --body "$2" >/dev/null; }
nuevo "Falta la receta de ají de gallina" "Es la receta de la abuela: sería bueno tenerla en el recetario."
nuevo "No encuentro el ají de gallina" "Lo busqué en la portada y no está."
nuevo "¿Se puede usar lima en vez de limón en el ceviche?" "Es una duda, no un error: en mi ciudad no hay limón."
nuevo "El enlace al ceviche está roto" "En la portada, «Ceviche» lleva a una página que no existe."
nuevo "Agregar una sección de bebidas" "Una página con chicha morada y limonada."
echo "Se crearon los issues #1 a #5."
echo
echo "Listo: https://github.com/$yo/$nombre"
echo "Entra con  cd recetario  y resuelve la misión. Comprueba con  bash ../comprobar.sh"
