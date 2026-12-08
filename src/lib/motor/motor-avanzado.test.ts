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
  assert.match(conAutor, /Author: Ana García </); // el autor queda fijo en el commit, como en git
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

// ---------- rebase y cherry-pick ----------

const separadas = () => t(repoVacio(), [
  'git init', 'echo base > index.html', 'git add .', 'git commit -m "Base"',
  'git switch -c postres', 'echo flan > postres.html', 'git add .', 'git commit -m "Postres"',
  'echo "flan y tres leches" > postres.html', 'git commit -am "Más postres"',
  'git switch main', 'echo lomo > lomo.html', 'git add .', 'git commit -m "Lomo"',
]).repo;

test('rebase: copia los commits propios encima de la otra rama y deja los viejos huérfanos', () => {
  const antes = separadas();
  const viejos = [resolverCommit(antes, 'postres~1')!, resolverCommit(antes, 'postres')!];
  const r = t(antes, ['git switch postres', 'git rebase main']);
  assert.match(r.salida, /Rebase aplicado satisfactoriamente y actualizado refs\/heads\/postres\./);
  const punta = resolverCommit(r.repo, 'postres')!;
  assert.equal(r.repo.commits[punta].mensaje, 'Más postres');
  assert.equal(resolverCommit(r.repo, 'postres~2'), resolverCommit(r.repo, 'main'));
  assert.ok(!viejos.includes(punta));
  const vivos = alcanzables(r.repo);
  for (const v of viejos) assert.ok(!vivos.has(v));
  assert.equal(r.repo.trabajo['lomo.html'], 'lomo');
  assert.equal(r.repo.trabajo['postres.html'], 'flan y tres leches');
  assert.match(r.repo.reflog[0].accion, /^rebase \(finish\)/);
  // Después, main puede traerla con fast-forward
  assert.match(t(r.repo, ['git switch main', 'git merge postres']).salida, /Fast-forward/);
});

test('rebase: con la rama ya encima no hace nada; con <base> <rama> cambia antes', () => {
  const r = t(separadas(), ['git rebase main postres']);
  assert.equal(r.repo.head.tipo === 'rama' && r.repo.head.rama, 'postres');
  assert.match(ejecutar(r.repo, 'git rebase main').salida, /La rama actual postres está actualizada\./);
});

test('rebase: se niega con cambios sin confirmar y no simula conflictos', () => {
  const sucio = ejecutar(t(separadas(), ['git switch postres']).repo, 'echo x >> postres.html').repo;
  assert.equal(ejecutar(sucio, 'git rebase main').error, true);
  const choque = t(repoVacio(), [
    'git init', 'echo a > t.txt', 'git add .', 'git commit -m "A"',
    'git switch -c otra', 'echo b > t.txt', 'git commit -am "B"',
    'git switch main', 'echo c > t.txt', 'git commit -am "C"', 'git switch otra',
  ]).repo;
  const r = ejecutar(choque, 'git rebase main');
  assert.equal(r.error, true);
  assert.equal(resolverCommit(r.repo, 'otra'), resolverCommit(choque, 'otra'));
  assert.equal(Object.keys(r.repo.commits).length, Object.keys(choque.commits).length);
});

test('rebase -i: plan con reword, squash, fixup y drop', () => {
  const r0 = t(repoVacio(), [
    'git init', 'echo base > index.html', 'git add .', 'git commit -m "Base"',
    'echo ceviche > ceviche.html', 'git add .', 'git commit -m "Añade ceviche"',
    'echo "ceviche clásico" > ceviche.html', 'git commit -am "Arregla ceviche"',
    'echo prueba > prueba.txt', 'git add .', 'git commit -m "Prueba temporal"',
    'echo lomo > lomo.html', 'git add .', 'git commit -m "lomo"',
  ]).repo;
  assert.equal(ejecutar(r0, 'git rebase -i HEAD~4').error, true); // sin plan no hay editor
  const r = ejecutar(r0, 'git rebase -i HEAD~4 # plan: pick 1; fixup 2; drop 3; reword 4 Añade la receta de lomo saltado');
  assert.equal(r.error, false, r.salida);
  assert.match(r.salida, /^# Plan guardado en el editor:\npick \w+ Añade ceviche\nfixup \w+ Arregla ceviche\ndrop/);
  const msgs = ejecutar(r.repo, 'git log --oneline').salida.split('\n').map((l) => l.replace(/^\w+ (\(.*?\) )?/, ''));
  assert.deepEqual(msgs, ['Añade la receta de lomo saltado', 'Añade ceviche', 'Base']);
  assert.equal(r.repo.trabajo['ceviche.html'], 'ceviche clásico');
  assert.ok(!('prueba.txt' in r.repo.trabajo));
  // squash junta mensajes
  const s = ejecutar(r0, 'git rebase -i HEAD~3 # plan: pick 1; squash 2; pick 3');
  const c = s.repo.commits[resolverCommit(s.repo, 'HEAD~1')!];
  assert.equal(c.mensaje, 'Arregla ceviche\n\nPrueba temporal');
  // un pick sin cambios conserva el mismo commit
  const igual = ejecutar(r0, 'git rebase -i HEAD~2 # plan: pick 1; pick 2');
  assert.equal(resolverCommit(igual.repo, 'HEAD'), resolverCommit(r0, 'HEAD'));
});

test('cherry-pick: copia un commit de otra rama sobre la actual', () => {
  const antes = separadas();
  const id = resolverCommit(antes, 'postres~1')!;
  const r = ejecutar(antes, `git cherry-pick ${id}`);
  assert.equal(r.error, false, r.salida);
  assert.match(r.salida, /^\[main \w+\] Postres$/);
  const nuevo = resolverCommit(r.repo, 'HEAD')!;
  assert.notEqual(nuevo, id);
  assert.equal(r.repo.trabajo['postres.html'], 'flan');
  assert.equal(r.repo.commits[nuevo].padres.length, 1);
  assert.equal(ejecutar(r.repo, `git cherry-pick ${id}`).error, true); // ya está aplicado: quedaría vacío
});

test('los comentarios de shell se ignoran, salvo dentro de comillas', () => {
  const r = t(repoVacio(), ['git init', 'echo "# título" > notas.md # crea el archivo']);
  assert.equal(r.repo.trabajo['notas.md'], '# título');
});

// ---------- tag y stash ----------

test('tag: ligera y anotada, se resuelve como commit, no se mueve y aparece en el log', () => {
  let r = t(tres(), ['git tag v1.0 HEAD~1', 'git tag -a v2.0 -m "Versión 2"']).repo;
  assert.equal(resolverCommit(r, 'v1.0'), resolverCommit(r, 'HEAD~1'));
  assert.equal(r.tags['v2.0'].mensaje, 'Versión 2');
  assert.equal(ejecutar(r, 'git tag').salida, 'v1.0\nv2.0');
  assert.equal(ejecutar(r, 'git tag v1.0').error, true);
  assert.equal(ejecutar(r, 'git tag -a v3.0').error, true); // sin -m abriría el editor
  const antes = r.tags['v2.0'].id;
  r = t(r, ['echo cuatro >> a.txt', 'git commit -am "Cuatro"']).repo;
  assert.equal(r.tags['v2.0'].id, antes);
  assert.match(ejecutar(r, 'git log --oneline').salida, /\(tag: v2\.0\) Tres/);
  // una etiqueta mantiene vivo un commit aunque ninguna rama llegue a él
  r = t(r, ['git reset --hard HEAD~3']).repo;
  assert.ok(alcanzables(r).has(antes));
  assert.match(ejecutar(r, 'git tag -d v1.0').salida, /^Etiqueta 'v1\.0' eliminada \(era \w+\)$/);
});

test('stash: guarda, deja limpio, lista y recupera con pop', () => {
  let r = t(tres(), ['echo cambio > a.txt', 'echo nuevo > b.txt', 'git add b.txt', 'echo suelto > c.txt']).repo;
  const s = ejecutar(r, 'git stash');
  assert.match(s.salida, /^Directorio de trabajo y estado de índice guardados WIP on main: \w+ Tres$/);
  r = s.repo;
  assert.equal(r.trabajo['a.txt'], 'uno\ndos\ntres');
  assert.ok(!('b.txt' in r.trabajo) && !('b.txt' in r.indice));
  assert.equal(r.trabajo['c.txt'], 'suelto'); // sin -u, lo que no tiene seguimiento se queda
  assert.match(ejecutar(r, 'git stash list').salida, /^stash@\{0\}: WIP on main:/);
  assert.equal(ejecutar(r, 'git stash').salida, 'No hay cambios locales para guardar');
  const p = ejecutar(r, 'git stash pop');
  assert.equal(p.error, false, p.salida);
  assert.match(p.salida, /Descartado refs\/stash@\{0\} \(\w+\)$/);
  assert.equal(p.repo.trabajo['a.txt'], 'cambio');
  assert.equal(p.repo.indice['b.txt'], 'nuevo'); // el archivo nuevo vuelve preparado
  assert.equal(p.repo.stash.length, 0);
});

test('stash: -m, -u, apply en otra rama, drop y clear', () => {
  let r = t(tres(), ['echo cambio > a.txt', 'git stash push -m "a medias"', 'echo x > nuevo.txt', 'git stash -u']).repo;
  assert.ok(!('nuevo.txt' in r.trabajo));
  assert.deepEqual(ejecutar(r, 'git stash list').salida.split('\n').map((l) => l.replace(/ \w+ Tres$/, '')), ['stash@{0}: WIP on main:', 'stash@{1}: On main: a medias']);
  r = t(r, ['git switch -c otra', 'git stash apply stash@{1}']).repo;
  assert.equal(r.trabajo['a.txt'], 'cambio');
  assert.equal(r.stash.length, 2); // apply no lo quita
  assert.match(ejecutar(r, 'git stash drop').salida, /^Descartado refs\/stash@\{0\}/);
  assert.equal(ejecutar(r, 'git stash clear').repo.stash.length, 0);
  assert.equal(ejecutar(repoVacio(), 'git stash pop').error, true);
});

test('alias: se expanden con sus argumentos; los de shell y los bucles no', () => {
  let r = t(tres(), ['git config --global alias.st "status -s"', 'git config --global alias.ci commit', 'git config --global alias.ultimo "log -1 --oneline"']).repo;
  r = ejecutar(r, 'echo x > b.txt').repo;
  assert.equal(ejecutar(r, 'git st').salida, '?? b.txt');
  r = t(r, ['git add .', 'git ci -m "Con alias"']).repo;
  assert.match(ejecutar(r, 'git ultimo').salida, /^\w+ \(HEAD -> main\) Con alias$/);
  assert.equal(ejecutar(t(r, ['git config alias.x "!echo hola"']).repo, 'git x').error, true);
  assert.equal(ejecutar(t(r, ['git config alias.a b', 'git config alias.b a']).repo, 'git a').error, true);
});

test('blame: cada línea con el commit y la persona que la escribió', () => {
  const r = t(repoVacio(), [
    'git init', 'git config user.name "Ana García"', 'echo "# Ceviche" > ceviche.md', 'echo "Pescado" >> ceviche.md', 'git add .', 'git commit -m "Receta"',
    'git config user.name "Luis Pérez"', 'echo "Limón" >> ceviche.md', 'git commit -am "Añade limón"',
    'echo "# Ceviche" > ceviche.md', 'echo "Pescado fresco" >> ceviche.md', 'echo "Limón" >> ceviche.md', 'git commit -am "Pescado fresco"',
  ]).repo;
  const [l1, l2, l3] = ejecutar(r, 'git blame ceviche.md').salida.split('\n');
  const id = (ref: string) => resolverCommit(r, ref)!;
  assert.ok(l1.startsWith(`^${id('HEAD~2')} (Ana García`), l1);
  assert.match(l1, /1\) # Ceviche$/);
  assert.ok(l2.startsWith(`${id('HEAD')}  (Luis Pérez`), l2);
  assert.ok(l3.startsWith(`${id('HEAD~1')}  (Luis Pérez`), l3);
  assert.match(l3, /3\) Limón$/);
  assert.equal(ejecutar(r, 'git blame nada.txt').error, true);
  assert.match(ejecutar(r, 'git log -1 HEAD~2').salida, /Author: Ana García/);
});

// ---------- buscar, bisect y referencias ----------

const recetario = () => t(repoVacio(), [
  'git init', 'echo "Recetario" > index.html', 'git add .', 'git commit -m "Primera versión"',
  'echo "Ceviche con limón" > ceviche.html', 'git add .', 'git commit -m "Añade ceviche"',
  'echo "Lomo saltado" > lomo.html', 'git add .', 'git commit -m "Añade lomo"',
  'echo "Ceviche con LIMA" > ceviche.html', 'git commit -am "Cambia limón por lima en el ceviche"',
  'echo "Ají de gallina" > aji.html', 'git add .', 'git commit -m "Añade ají"',
]).repo;

test('git grep: en los archivos, con -n, -i, -l y en un commit', () => {
  const r = recetario();
  assert.equal(ejecutar(r, 'git grep Ceviche').salida, 'ceviche.html:Ceviche con LIMA');
  assert.equal(ejecutar(r, 'git grep -n -i lima').salida, 'ceviche.html:1:Ceviche con LIMA');
  assert.deepEqual(ejecutar(r, 'git grep -l a').salida.split('\n'), ['aji.html', 'index.html', 'lomo.html']); // «Ceviche con LIMA» no tiene «a» minúscula
  assert.equal(ejecutar(r, 'git grep limón HEAD~2').salida, 'HEAD~2:ceviche.html:Ceviche con limón');
  assert.equal(ejecutar(r, 'git grep pizza').salida, '');
});

test('git log: --grep, -S, --author y -- archivo', () => {
  const r = recetario();
  const msgs = (l: string) => ejecutar(r, l).salida.split('\n').map((x) => x.replace(/^\w+ (\(.*?\) )?/, ''));
  assert.deepEqual(msgs('git log --oneline --grep Añade'), ['Añade ají', 'Añade lomo', 'Añade ceviche']);
  assert.deepEqual(msgs('git log --oneline -i --grep "LIMÓN"'), ['Cambia limón por lima en el ceviche']);
  assert.deepEqual(msgs('git log --oneline -S limón'), ['Cambia limón por lima en el ceviche', 'Añade ceviche']);
  assert.deepEqual(msgs('git log --oneline -- ceviche.html'), ['Cambia limón por lima en el ceviche', 'Añade ceviche']);
  assert.equal(ejecutar(r, 'git log --oneline --author Nadie').salida, '');
});

test('git bisect: encuentra el primer commit malo y vuelve con reset', () => {
  let r = recetario();
  const culpable = resolverCommit(r, 'HEAD~1')!;
  let s = ejecutar(r, 'git bisect start');
  assert.equal(s.error, false, s.salida);
  r = t(s.repo, ['git bisect bad']).repo;
  s = ejecutar(r, 'git bisect good HEAD~4');
  assert.match(s.salida, /^Biseccionando: falta(n \d+ revisiones| 1 revisión) por probar/);
  assert.equal(s.repo.head.tipo, 'suelto');
  r = s.repo;
  // Responder según si el ceviche lleva "LIMA" (el error que buscamos)
  for (let i = 0; i < 5 && !/primer commit malo/.test(s.salida); i++) {
    s = ejecutar(r, (r.trabajo['ceviche.html'] ?? '').includes('LIMA') ? 'git bisect bad' : 'git bisect good');
    r = s.repo;
  }
  assert.match(s.salida, new RegExp(`^${culpable} es el primer commit malo`));
  const fin = ejecutar(r, 'git bisect reset');
  assert.match(fin.salida, /Cambiado a rama 'main'$/);
  assert.equal(fin.repo.head.tipo === 'rama' && fin.repo.head.rama, 'main');
  assert.equal(fin.repo.bisect, null);
  assert.equal(ejecutar(recetario(), 'git bisect bad').error, true);
});

test('referencias: cat .git/HEAD, .git/refs y git rev-parse', () => {
  let r = t(recetario(), ['git tag v1.0', 'git switch -c postres']).repo;
  assert.equal(ejecutar(r, 'cat .git/HEAD').salida, 'ref: refs/heads/postres');
  assert.equal(ejecutar(r, 'cat .git/refs/heads/main').salida, resolverCommit(r, 'main'));
  assert.equal(ejecutar(r, 'cat .git/refs/tags/v1.0').salida, resolverCommit(r, 'v1.0'));
  assert.equal(ejecutar(r, 'git rev-parse HEAD~1').salida, resolverCommit(r, 'HEAD~1'));
  assert.equal(ejecutar(r, 'git rev-parse --abbrev-ref HEAD').salida, 'postres');
  r = ejecutar(r, 'git switch --detach HEAD~2').repo;
  assert.equal(ejecutar(r, 'cat .git/HEAD').salida, resolverCommit(r, 'HEAD'));
});

test('objetos: cat-file -t/-p/-s, ls-tree y hash-object', () => {
  const r = t(repoVacio(), ['git init', 'echo "Recetario" > index.html', 'mkdir css', 'echo "body {}" > css/estilos.css', 'git add .', 'git commit -m "Primera versión"',
    'echo "Ceviche" > ceviche.html', 'git add .', 'git commit -m "Añade ceviche"']).repo;
  assert.equal(ejecutar(r, 'git cat-file -t HEAD').salida, 'commit');
  const commit = ejecutar(r, 'git cat-file -p HEAD').salida.split('\n');
  assert.match(commit[0], /^tree \w{7}$/);
  assert.equal(commit[1], `parent ${resolverCommit(r, 'HEAD~1')}`);
  assert.equal(commit.at(-1), 'Añade ceviche');
  const arbol = ejecutar(r, 'git cat-file -p HEAD^{tree}').salida.split('\n');
  assert.deepEqual(arbol.map((l) => l.replace(/ \w{7}\t/, ' * ')), ['100644 blob * ceviche.html', '040000 tree * css', '100644 blob * index.html']);
  assert.equal(ejecutar(r, 'git ls-tree HEAD').salida, arbol.join('\n'));
  const blob = arbol[2].split(/\s/)[2];
  assert.equal(ejecutar(r, `git cat-file -t ${blob}`).salida, 'blob');
  assert.equal(ejecutar(r, `git cat-file -p ${blob}`).salida, 'Recetario');
  assert.equal(ejecutar(r, 'git cat-file -s HEAD:index.html').salida, '10');
  assert.equal(ejecutar(r, 'git hash-object index.html').salida, blob);
  // El mismo contenido es el mismo blob, en cualquier commit
  assert.equal(ejecutar(r, 'git rev-parse HEAD~1:index.html').error, true); // rev-parse con ruta no se simula
  assert.equal(ejecutar(r, 'git cat-file -p HEAD~1^{tree}').salida.includes(blob), true);
  assert.equal(ejecutar(r, 'git ls-tree HEAD:css').salida.split('	')[1], 'estilos.css');
  assert.equal(ejecutar(r, 'git cat-file -t HEAD:css').salida, 'tree');
  assert.equal(ejecutar(r, 'git cat-file -t nada').error, true);
});
