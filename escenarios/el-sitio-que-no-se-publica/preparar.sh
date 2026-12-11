#!/usr/bin/env bash
# Prepara el escenario «El sitio que no se publica» (domina.git) en tu cuenta de GitHub: crea el repositorio
# público domina-el-sitio-que-no-se-publica, sube el recetario y deja el problema listo.
# Uso, desde la carpeta del escenario:  bash preparar.sh

cd "$(dirname "$0")/recetario" || exit 2
command -v gh >/dev/null 2>&1 || { echo "Falta la CLI de GitHub (gh). Instálala desde https://cli.github.com"; exit 2; }
gh auth status >/dev/null 2>&1 || { echo "Inicia sesión en gh primero: gh auth login"; exit 2; }
yo=$(gh api user -q .login) || exit 2
nombre=domina-el-sitio-que-no-se-publica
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
gh repo create "$nombre" --public --description "Escenario de domina.git: El sitio que no se publica" --source=. --remote=origin >/dev/null
git push -q -u origin main
echo
echo "Listo: https://github.com/$yo/$nombre"
echo "Entra con  cd recetario  y resuelve la misión. Comprueba con  bash ../comprobar.sh"
