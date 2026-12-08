import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alcanzables, ejecutar, ejecutarTodo, estadoTrabajo, repoVacio, resolverCommit, diffLineas, type Repo } from './motor.ts';

const t = (repo: Repo, lineas: string[]) => ejecutarTodo(repo, lineas);
const tres = () => t(repoVacio(), [
  'git init', 'echo uno > a.txt', 'git add .', 'git commit -m "Uno"',
  'echo dos >> a.txt', 'git commit -am "Dos"',
  'echo tres >> a.txt', 'git commit -am "Tres"',
]).repo;

test('referencias relativas: HEAD~n, ^ y HEAD@{n}', () => {
  const r = tres();
  const log = Object.values(r.commits).sort((a, b) => a.orden - b.orden).map((c) => c.id);
  assert.equal(resolverCommit(r, 'HEAD'), log[2]);
  assert.equal(resolverCommit(r, 'HEAD~1'), log[1]);
  assert.equal(resolverCommit(r, 'HEAD^'), log[1]);
  assert.equal(resolverCommit(r, 'main~2'), log[0]);
  assert.equal(resolverCommit(r, 'HEAD~3'), null);
  assert.equal(resolverCommit(r, 'HEAD@{1}'), log[1]);
});

test('diff: sin opciones, --staged y entre commits', () => {
  let r = ejecutar(tres(), 'echo cuatro >> a.txt').repo;
  assert.match(ejecutar(r, 'git diff').salida, /\n uno\n dos\n tres\n\+cuatro$/);
  assert.equal(ejecutar(r, 'git diff --staged').salida, '');
  r = ejecutar(r, 'git add a.txt').repo;
  assert.equal(ejecutar(r, 'git diff').salida, '');
  assert.match(ejecutar(r, 'git diff --staged').salida, /\+cuatro/);
  assert.match(ejecutar(r, 'git diff HEAD~2 HEAD').salida, /^diff --git a\/a\.txt b\/a\.txt[\s\S]*\+dos\n\+tres/);
  assert.deepEqual(diffLineas(['a', 'b'], ['a', 'c']), [' a', '-b', '+c']);
});

test('log: largo por defecto, --oneline, -n y desde una rama', () => {
  const r = tres();
  const largo = ejecutar(r, 'git log').salida;
  assert.match(largo, /^commit [0-9a-f]{7} \(HEAD -> main\)\nAuthor: Ana García <ana@ejemplo\.com>\nDate: /);
  assert.equal(ejecutar(r, 'git log --oneline').salida.split('\n').length, 3);
  assert.equal(ejecutar(r, 'git log --oneline -2').salida.split('\n').length, 2);
  assert.match(ejecutar(r, 'git log --oneline --graph -n 1').salida, /^\* [0-9a-f]{7} \(HEAD -> main\) Tres$/);
  const conAutor = ejecutarTodo(r, ['git config --global user.name "Luis"', 'git log -1']).salida;
  assert.match(conAutor, /Author: Luis </);
});

test('show: el commit con su diff, y commit:archivo', () => {
  const r = tres();
  assert.match(ejecutar(r, 'git show').salida, /    Tres\n\ndiff --git[\s\S]*\+tres$/);
  assert.equal(ejecutar(r, 'git show HEAD~2:a.txt').salida, 'uno');
});

test('restore descarta cambios del trabajo; --staged saca del staging', () => {
  let r = ejecutarTodo(tres(), ['echo mal >> a.txt']).repo;
  r = ejecutar(r, 'git restore a.txt').repo;
  assert.equal(estadoTrabajo(r)['a.txt'], 'igual');
  r = ejecutarTodo(r, ['echo bien >> a.txt', 'git add a.txt', 'git restore --staged a.txt']).repo;
  assert.equal(estadoTrabajo(r)['a.txt'], 'modificado');
  assert.ok(r.trabajo['a.txt'].endsWith('bien'), 'el cambio sigue en el directorio de trabajo');
});

test('commit --amend reemplaza el último commit y deja el viejo huérfano', () => {
  const r0 = tres();
  const viejo = r0.ramas.main;
  const r = ejecutarTodo(r0, ['echo extra > b.txt', 'git add b.txt', 'git commit --amend --no-edit']).repo;
  assert.notEqual(r.ramas.main, viejo);
  assert.equal(r.commits[r.ramas.main].mensaje, 'Tres');
  assert.deepEqual(r.commits[r.ramas.main].padres, r0.commits[viejo].padres);
  assert.ok(!alcanzables(r).has(viejo));
  assert.match(ejecutar(r, 'git reflog').salida, /HEAD@\{0\}: commit \(amend\): Tres/);
});

test('reset --soft, --mixed y --hard', () => {
  const r0 = ejecutar(tres(), 'echo sucio > b.txt').repo;
  const soft = ejecutar(r0, 'git reset --soft HEAD~1').repo;
  assert.equal(soft.commits[soft.ramas.main].mensaje, 'Dos');
  assert.match(ejecutar(soft, 'git status').salida, /Cambios a ser confirmados:[\s\S]*a\.txt/);
  const mixed = ejecutar(r0, 'git reset HEAD~1').repo;
  assert.equal(estadoTrabajo(mixed)['a.txt'], 'modificado');
  const hard = ejecutar(r0, 'git reset --hard HEAD~1');
  assert.match(hard.salida, /^HEAD está ahora en [0-9a-f]{7} Dos$/);
  assert.equal(hard.repo.trabajo['a.txt'], 'uno\ndos');
  assert.equal(hard.repo.trabajo['b.txt'], 'sucio', 'lo que no tenía seguimiento se queda');
  // Y el reflog permite volver
  const vuelta = ejecutar(hard.repo, 'git reset --hard HEAD@{1}').repo;
  assert.equal(vuelta.trabajo['a.txt'], 'uno\ndos\ntres');
});

test('reset de un archivo lo saca del staging', () => {
  const r = ejecutarTodo(tres(), ['echo x >> a.txt', 'git add a.txt', 'git reset a.txt']).repo;
  assert.equal(estadoTrabajo(r)['a.txt'], 'modificado');
});

test('revert crea un commit que deshace otro', () => {
  const r0 = t(tres().constructor === Object ? tres() : tres(), ['echo b > b.txt', 'git add .', 'git commit -m "Añade b"', 'echo c > c.txt', 'git add .', 'git commit -m "Añade c"']).repo;
  const r = ejecutar(r0, 'git revert HEAD~1');
  assert.match(r.salida, /\] Revert "Añade b"$/);
  assert.ok(!('b.txt' in r.repo.trabajo));
  assert.ok('c.txt' in r.repo.trabajo);
  assert.equal(Object.keys(r.repo.commits).length, Object.keys(r0.commits).length + 1);
});

test('rm, rm --cached y mv', () => {
  let r = ejecutar(tres(), 'git rm a.txt');
  assert.equal(r.salida, "rm 'a.txt'");
  assert.ok(!('a.txt' in r.repo.trabajo));
  r = ejecutar(tres(), 'git rm --cached a.txt');
  assert.equal(estadoTrabajo(r.repo)['a.txt'], 'sin-seguimiento');
  const m = ejecutar(tres(), 'git mv a.txt b.txt').repo;
  assert.match(ejecutar(m, 'git status').salida, /borrados:\s+a\.txt[\s\S]*nuevos archivos:\s+b\.txt/);
});

test('.gitignore: no sale en status ni entra con add .', () => {
  const r = t(tres(), ['echo "*.log" > .gitignore', 'echo error > app.log', 'git add .']).repo;
  assert.ok(!('app.log' in r.indice));
  assert.ok('.gitignore' in r.indice);
  assert.equal(estadoTrabajo(r)['app.log'], 'ignorado');
  const forzado = ejecutar(r, 'git add app.log');
  assert.ok(forzado.error);
  assert.match(forzado.salida, /ignoradas por uno de tus archivos \.gitignore/);
});

test('HEAD desacoplado: switch pide --detach; los commits sueltos se avisan al salir', () => {
  const r0 = tres();
  const atras = resolverCommit(r0, 'HEAD~1')!;
  const sin = ejecutar(r0, `git switch ${atras}`);
  assert.ok(sin.error);
  assert.match(sin.salida, /se esperaba una rama/);
  let r = ejecutar(r0, `git switch --detach ${atras}`);
  assert.equal(r.repo.head.tipo, 'suelto');
  assert.match(r.salida, /HEAD está ahora en/);
  r = ejecutarTodo(r.repo, ['echo prueba > p.txt', 'git add .', 'git commit -m "Prueba"']);
  assert.match(r.salida, /^\[HEAD desacoplado [0-9a-f]{7}\] Prueba$/);
  const salir = ejecutar(r.repo, 'git switch main');
  assert.match(salir.salida, /estás dejando 1 commit atrás/);
  assert.equal(ejecutar(r0, `git checkout ${atras}`).repo.head.tipo, 'suelto');
});

test('merge fast-forward solo mueve la etiqueta', () => {
  const r0 = t(tres(), ['git switch -c postres', 'echo flan > postres.txt', 'git add .', 'git commit -m "Postres"', 'git switch main']).repo;
  const n = Object.keys(r0.commits).length;
  const r = ejecutar(r0, 'git merge postres');
  assert.match(r.salida, /Fast-forward/);
  assert.equal(r.repo.ramas.main, r.repo.ramas.postres);
  assert.equal(Object.keys(r.repo.commits).length, n);
  assert.equal(r.repo.trabajo['postres.txt'], 'flan');
  assert.equal(ejecutar(r.repo, 'git merge postres').salida, 'Ya está actualizado.');
});

test('merge de tres vías crea un commit con dos padres', () => {
  const r0 = t(tres(), [
    'git switch -c postres', 'echo flan > postres.txt', 'git add .', 'git commit -m "Postres"',
    'git switch main', 'echo agua > bebidas.txt', 'git add .', 'git commit -m "Bebidas"',
  ]).repo;
  const r = ejecutar(r0, 'git merge postres');
  assert.equal(r.salida, "Merge hecho por la estrategia 'ort'.");
  const c = r.repo.commits[r.repo.ramas.main];
  assert.equal(c.padres.length, 2);
  assert.equal(c.mensaje, "Merge branch 'postres'");
  assert.deepEqual(Object.keys(c.arbol).sort(), ['a.txt', 'bebidas.txt', 'postres.txt']);
});

test('merge con conflicto: marcas, status, resolver y confirmar', () => {
  const r0 = t(tres(), [
    'git switch -c titulo', 'echo "Recetas de Ana" > titulo.txt', 'git add .', 'git commit -m "Título A"',
    'git switch main', 'echo "Mis recetas" > titulo.txt', 'git add .', 'git commit -m "Título B"',
  ]).repo;
  const r = ejecutar(r0, 'git merge titulo');
  assert.ok(r.error);
  assert.match(r.salida, /CONFLICTO \(contenido\): Conflicto de fusión en titulo\.txt/);
  assert.equal(r.repo.trabajo['titulo.txt'], '<<<<<<< HEAD\nMis recetas\n=======\nRecetas de Ana\n>>>>>>> titulo');
  assert.equal(estadoTrabajo(r.repo)['titulo.txt'], 'conflicto');
  assert.match(ejecutar(r.repo, 'git status').salida, /Tienes rutas no fusionadas[\s\S]*ambos modificados:\s+titulo\.txt/);
  assert.ok(ejecutar(r.repo, 'git commit -m "x"').error);
  assert.ok(ejecutar(r.repo, 'git switch titulo').error);
  const fin = ejecutarTodo(r.repo, ['echo "Recetas de Ana" > titulo.txt', 'git add titulo.txt', 'git commit --no-edit']);
  assert.equal(fin.repo.commits[fin.repo.ramas.main].padres.length, 2);
  assert.equal(fin.repo.fusion, null);
  // Y abortar deja todo como antes
  const ab = ejecutar(r.repo, 'git merge --abort').repo;
  assert.equal(ab.trabajo['titulo.txt'], 'Mis recetas');
  assert.equal(ab.fusion, null);
});

test('branch -d, -D y -m', () => {
  const r0 = t(tres(), ['git switch -c postres', 'echo flan > p.txt', 'git add .', 'git commit -m "P"', 'git switch main']).repo;
  const d = ejecutar(r0, 'git branch -d postres');
  assert.ok(d.error);
  assert.match(d.salida, /no está fusionada por completo/);
  assert.match(ejecutar(r0, 'git branch -D postres').salida, /^Eliminada la rama postres \(era [0-9a-f]{7}\)\.$/);
  assert.ok(ejecutar(ejecutar(r0, 'git switch postres').repo, 'git branch -d postres').error, 'no se borra la rama actual');
  const fusionada = ejecutarTodo(r0, ['git merge postres', 'git branch -d postres']).repo;
  assert.ok(!('postres' in fusionada.ramas));
  const ren = ejecutar(r0, 'git branch -m postres dulces').repo;
  assert.ok('dulces' in ren.ramas && !('postres' in ren.ramas));
  assert.equal(ren.colores.dulces, r0.colores.postres, 'conserva su color');
  const actual = ejecutar(r0, 'git branch -m principal').repo;
  assert.deepEqual(actual.head, { tipo: 'rama', rama: 'principal' });
});

test('switch - vuelve a la rama anterior', () => {
  const r = t(tres(), ['git switch -c otra', 'git switch main', 'git switch -']).repo;
  assert.deepEqual(r.head, { tipo: 'rama', rama: 'otra' });
});

test('status -s y comandos de archivos', () => {
  const r = t(tres(), ['echo x >> a.txt', 'echo n > n.txt', 'touch vacio.txt', 'mv vacio.txt otro.txt']).repo;
  assert.equal(ejecutar(r, 'git status -s').salida, ' M a.txt\n?? n.txt\n?? otro.txt');
  assert.equal(ejecutar(r, 'cat n.txt').salida, 'n');
  assert.equal(ejecutar(r, 'ls').salida, 'a.txt  n.txt  otro.txt');
});

test('git init conserva los archivos que ya había en la carpeta', () => {
  const r = t(repoVacio(), ['echo hola > index.html', 'git init']).repo;
  assert.equal(estadoTrabajo(r)['index.html'], 'sin-seguimiento');
});
