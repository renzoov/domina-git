import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ejecutarTodo, repoVacio } from './motor.ts';
import { cumple } from './objetivos.ts';

const r = (l: string[]) => ejecutarTodo(repoVacio(), l).repo;

test('objetivos: commits, mensajes, ramas y archivos', () => {
  const x = r(['git init', 'echo "# Recetario" > index.html', 'echo secreto > notas.txt', 'echo notas.txt > .gitignore', 'git add .', 'git commit -m "Primera versión"',
    'git switch -c postres', 'echo "Suspiro" > postres.html', 'git add .', 'git commit -m "Añade los postres"']);
  assert.ok(cumple(x, { tipo: 'commits', exacto: 2 }));
  assert.ok(cumple(x, { tipo: 'commits', rama: 'main', exacto: 1 }));
  assert.ok(cumple(x, { tipo: 'mensaje', texto: 'añade LOS postres' }));
  assert.ok(!cumple(x, { tipo: 'mensaje', texto: 'postres', rama: 'main' }));
  assert.ok(cumple(x, { tipo: 'ultimo', texto: 'postres' }));
  assert.ok(cumple(x, { tipo: 'en-rama', rama: 'postres' }));
  assert.ok(cumple(x, { tipo: 'rama', nombre: 'otra', existe: false }));
  assert.ok(cumple(x, { tipo: 'archivo', nombre: 'postres.html', donde: 'commit', contiene: 'Suspiro' }));
  assert.ok(cumple(x, { tipo: 'archivo', nombre: 'postres.html', donde: 'commit', rama: 'main', existe: false }));
  assert.ok(cumple(x, { tipo: 'ignorado', nombre: 'notas.txt' }));
  assert.ok(cumple(x, { tipo: 'limpio', sinNuevos: true }));
  assert.ok(!cumple(x, { tipo: 'fusionada', rama: 'postres', en: 'main' }));
  assert.ok(cumple(x, { tipo: 'contiene', rama: 'postres', sobre: 'main' }));
});

test('objetivos: fusión, historia lineal, staging, tags y stash', () => {
  const x = r(['git init', 'echo a > a.txt', 'git add .', 'git commit -m "Uno"', 'git switch -c x', 'echo b > b.txt', 'git add .', 'git commit -m "Dos"',
    'git switch main', 'echo c > c.txt', 'git add .', 'git commit -m "Tres"', 'git merge x -m "Fusiona x"', 'git tag -a v1 -m "Versión 1"', 'echo z >> a.txt']);
  assert.ok(cumple(x, { tipo: 'fusionada', rama: 'x', en: 'main' }));
  assert.ok(cumple(x, { tipo: 'hay-fusion', rama: 'main' }));
  assert.ok(!cumple(x, { tipo: 'lineal', rama: 'main' }));
  assert.ok(cumple(x, { tipo: 'lineal', rama: 'x' }));
  assert.ok(!cumple(x, { tipo: 'limpio' }));
  assert.ok(cumple(x, { tipo: 'preparado', nada: true }));
  assert.ok(cumple(x, { tipo: 'tag', nombre: 'v1', anotada: true, mensaje: 'fusiona' }));
  const y = ejecutarTodo(x, ['git stash']).repo;
  assert.ok(cumple(y, { tipo: 'stash', cantidad: 1 }));
  assert.ok(cumple(y, { tipo: 'limpio' }));
});

test('objetivos: un commit que cambió exactamente ciertos archivos', () => {
  const x = r(['git init', 'echo a > index.html', 'git add .', 'git commit -m "Uno"', 'echo b > index.html', 'echo l > lomo.html',
    'git add lomo.html', 'git commit -m "Añade lomo"', 'git commit -am "Cambia el título"']);
  assert.ok(cumple(x, { tipo: 'cambios', texto: 'lomo', archivos: ['lomo.html'] }));
  assert.ok(cumple(x, { tipo: 'cambios', texto: 'título', archivos: ['index.html'] }));
  assert.ok(!cumple(x, { tipo: 'cambios', texto: 'lomo', archivos: ['lomo.html', 'index.html'] }));
});
