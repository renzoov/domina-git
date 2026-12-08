import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  repoVacio, ejecutar, ejecutarTodo, separar, commitDeHead, estadoTrabajo, cambiosPreparados, resolverCommit,
} from './motor.ts';

const base = () => ejecutarTodo(repoVacio(), [
  'git init',
  'echo "Recetario" > index.html',
  'git add index.html',
  'git commit -m "Primera versión"',
]).repo;

test('separar respeta comillas', () => {
  assert.deepEqual(separar('git commit -m "Añade el menú de otoño"'), ['git', 'commit', '-m', 'Añade el menú de otoño']);
  assert.deepEqual(separar("echo 'a b' > x.txt"), ['echo', 'a b', '>', 'x.txt']);
  assert.deepEqual(separar('git commit -m ""'), ['git', 'commit', '-m', '']);
});

test('primer commit: crea main y deja el índice igual al commit', () => {
  const repo = base();
  assert.deepEqual(repo.ordenRamas, ['main']);
  const id = commitDeHead(repo)!;
  assert.match(id, /^[0-9a-f]{7}$/);
  assert.deepEqual(repo.commits[id].arbol, { 'index.html': 'Recetario' });
  assert.deepEqual(cambiosPreparados(repo), {});
});

test('el primer commit avisa que es la raíz', () => {
  const r = ejecutarTodo(repoVacio(), ['git init', 'echo hola > a.txt', 'git add .', 'git commit -m "Inicio"']);
  assert.match(r.salida, /^\[main \(commit-raíz\) [0-9a-f]{7}\] Inicio$/);
});

test('los hashes son deterministas', () => {
  assert.equal(commitDeHead(base()), commitDeHead(base()));
});

test('estado de los archivos en las tres áreas', () => {
  let repo = base();
  repo = ejecutarTodo(repo, ['echo "Ceviche" >> index.html', 'echo "Postres" > postres.html']).repo;
  assert.deepEqual(estadoTrabajo(repo), { 'index.html': 'modificado', 'postres.html': 'sin-seguimiento' });
  repo = ejecutar(repo, 'git add postres.html').repo;
  assert.deepEqual(cambiosPreparados(repo), { 'postres.html': 'nuevo' });
  assert.equal(repo.trabajo['index.html'], 'Recetario\nCeviche');
});

test('commit sin cambios falla sin tocar el repo', () => {
  const repo = base();
  const r = ejecutar(repo, 'git commit -m "Nada"');
  assert.equal(r.error, true);
  assert.match(r.salida, /nada para hacer commit/);
  assert.equal(Object.keys(r.repo.commits).length, 1);
});

test('git branch crea la etiqueta pero no te cambia de rama', () => {
  const r = ejecutar(base(), 'git branch postres');
  assert.equal(r.error, false);
  assert.deepEqual(r.repo.head, { tipo: 'rama', rama: 'main' });
  assert.equal(r.repo.ramas.postres, r.repo.ramas.main);
  assert.equal(ejecutar(r.repo, 'git branch').salida, '* main\n  postres');
});

test('git branch rechaza nombres repetidos o inválidos', () => {
  const repo = ejecutar(base(), 'git branch postres').repo;
  assert.match(ejecutar(repo, 'git branch postres').salida, /ya existe una rama llamada 'postres'/);
  assert.equal(ejecutar(repo, 'git branch "mi rama"').error, true);
  assert.equal(ejecutar(repo, 'git branch a..b').error, true);
});

test('crear una rama sin commits falla como en git', () => {
  const r = ejecutar(repoVacio(), 'git branch postres');
  assert.equal(r.error, true);
});

test('switch mueve HEAD; los commits nuevos avanzan solo esa rama', () => {
  let repo = ejecutarTodo(base(), ['git branch postres', 'git switch postres']).repo;
  assert.deepEqual(repo.head, { tipo: 'rama', rama: 'postres' });
  const mainAntes = repo.ramas.main;
  repo = ejecutarTodo(repo, ['echo "Tres leches" > postres.html', 'git add postres.html', 'git commit -m "Postres"']).repo;
  assert.equal(repo.ramas.main, mainAntes);
  assert.notEqual(repo.ramas.postres, mainAntes);
  assert.deepEqual(repo.commits[repo.ramas.postres].padres, [mainAntes]);
});

test('al volver a main desaparecen los archivos que solo existen en la otra rama', () => {
  const repo = ejecutarTodo(base(), [
    'git switch -c postres', 'echo "Tres leches" > postres.html', 'git add .', 'git commit -m "Postres"', 'git switch main',
  ]).repo;
  assert.equal('postres.html' in repo.trabajo, false);
  assert.equal('postres.html' in repo.indice, false);
  const vuelta = ejecutar(repo, 'git switch postres').repo;
  assert.equal(vuelta.trabajo['postres.html'], 'Tres leches');
});

test('los cambios sin confirmar viajan contigo si no chocan', () => {
  const r = ejecutarTodo(base(), ['git branch postres', 'echo "Ceviche" >> index.html', 'echo nota > nota.txt', 'git switch postres']);
  assert.equal(r.salida, "Cambiado a rama 'postres'");
  assert.equal(r.repo.trabajo['index.html'], 'Recetario\nCeviche');
  assert.equal(r.repo.trabajo['nota.txt'], 'nota');
});

test('switch se niega si perderías cambios locales', () => {
  const repo = ejecutarTodo(base(), [
    'git switch -c postres', 'echo "Tres leches" >> index.html', 'git commit -am "Postres en el índice"',
    'git switch main', 'echo "Ceviche" >> index.html',
  ]).repo;
  const r = ejecutar(repo, 'git switch postres');
  assert.equal(r.error, true);
  assert.match(r.salida, /serían sobrescritos/);
  assert.deepEqual(r.repo.head, { tipo: 'rama', rama: 'main' });
});

test('switch a una rama inexistente o a la actual', () => {
  assert.match(ejecutar(base(), 'git switch nada').salida, /referencia no válida: nada/);
  assert.equal(ejecutar(base(), 'git switch main').salida, "Ya en 'main'");
});

test('switch -c en un repo sin commits renombra la rama por nacer', () => {
  const r = ejecutarTodo(repoVacio(), ['git init', 'git switch -c trunk', 'echo a > a', 'git add a', 'git commit -m "A"']);
  assert.deepEqual(r.repo.ordenRamas, ['trunk']);
});

test('log --oneline marca HEAD y las ramas', () => {
  const r = ejecutarTodo(base(), ['git switch -c postres', 'echo b > b', 'git add b', 'git commit -m "B"', 'git log --oneline']);
  const [primera, segunda] = r.salida.split('\n');
  assert.match(primera, /^[0-9a-f]{7} \(HEAD -> postres\) B$/);
  assert.match(segunda, /^[0-9a-f]{7} \(main\) Primera versión$/);
});

test('status resume las tres áreas', () => {
  const r = ejecutarTodo(base(), ['echo x >> index.html', 'echo y > nuevo.txt', 'git status']);
  assert.match(r.salida, /^En la rama main/);
  assert.match(r.salida, /Cambios no rastreados para el commit:\n(?: {2}\(.*\n)+\tmodificados:\s+index\.html/);
  assert.match(r.salida, /Archivos sin seguimiento:\n(?: {2}\(.*\n)+\tnuevo\.txt/);
});

test('resolverCommit acepta ramas, HEAD y prefijos', () => {
  const repo = base();
  const id = commitDeHead(repo)!;
  assert.equal(resolverCommit(repo, 'main'), id);
  assert.equal(resolverCommit(repo, 'HEAD'), id);
  assert.equal(resolverCommit(repo, id.slice(0, 4)), id);
  assert.equal(resolverCommit(repo, 'zz'), null);
});

test('ejecutar nunca modifica el estado original', () => {
  const repo = base();
  const copia = structuredClone(repo);
  ejecutar(repo, 'echo z > z.txt');
  ejecutar(repo, 'git switch -c otra');
  assert.deepEqual(repo, copia);
});
