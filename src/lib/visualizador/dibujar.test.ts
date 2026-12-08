import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ejecutarTodo, repoVacio } from '../motor/motor.ts';
import { dibujarAreas, dibujarGrafo, esc } from './dibujar.ts';

const dosRamas = () => ejecutarTodo(repoVacio(), [
  'git init', 'echo a > index.html', 'git add .', 'git commit -m "A"',
  'git switch -c postres', 'echo b > postres.html', 'git add .', 'git commit -m "B"',
  'git switch main', 'git switch -c bebidas', 'echo c > bebidas.html', 'git add .', 'git commit -m "C"',
]).repo;

test('repo vacío: avisa que no hay commits y a qué rama apunta HEAD', () => {
  const svg = dibujarGrafo(ejecutarTodo(repoVacio(), ['git init']).repo);
  assert.match(svg, /Aún no hay commits/);
  assert.match(svg, /HEAD → main/);
});

test('el grafo no tiene números rotos y dibuja todas las ramas', () => {
  const svg = dibujarGrafo(dosRamas());
  assert.doesNotMatch(svg, /NaN|undefined/);
  for (const r of ['main', 'postres', 'bebidas', 'HEAD']) assert.match(svg, new RegExp(`>${r}<`));
  // Tres estaciones, un aro de HEAD
  assert.equal(svg.match(/class="g-punto"/g)?.length, 3);
  assert.equal(svg.match(/class="g-aro"/g)?.length, 1);
});

test('main va siempre en la fila de arriba aunque otra rama tenga commits antes', () => {
  const repo = ejecutarTodo(repoVacio(), [
    'git init', 'echo a > a', 'git add .', 'git commit -m "A"',
    'git switch -c otra', 'echo b > b', 'git add .', 'git commit -m "B"',
    'git switch main', 'echo c > c', 'git add .', 'git commit -m "C"',
  ]).repo;
  const svg = dibujarGrafo(repo);
  const y = (id: string) => Number(new RegExp(`<title>${id} [^<]*</title>[\\s\\S]*?cy="(\\d+)"`).exec(svg)![1]);
  const [a, c] = [repo.ramas.main, repo.ramas.otra];
  assert.ok(y(a) < y(c), 'la estación de main debe quedar más arriba que la de otra');
});

test('el commit nuevo se resalta', () => {
  const repo = dosRamas();
  assert.match(dibujarGrafo(repo, { nuevo: repo.ramas.bebidas }), /g-estacion es-head es-nuevo/);
});

test('las áreas muestran el estado de cada archivo', () => {
  const repo = ejecutarTodo(dosRamas(), ['echo z >> bebidas.html', 'echo n > nuevo.txt', 'git add nuevo.txt']).repo;
  const html = dibujarAreas(repo);
  assert.match(html, /bebidas\.html<\/span><span class="a-marca">modificado/);
  assert.match(html, /a-i-nuevo[^>]*><span class="a-nombre">nuevo\.txt/);
  assert.match(html, /<b>bebidas<\/b> → [0-9a-f]{7}/);
});

test('el texto de usuario se escapa', () => {
  assert.equal(esc('<b a="1">&\''), '&lt;b a=&quot;1&quot;&gt;&amp;&#39;');
  const repo = ejecutarTodo(repoVacio(), ['git init', 'echo x > a', 'git add .', 'git commit -m "<script>"']).repo;
  assert.doesNotMatch(dibujarGrafo(repo), /<script>/);
});
