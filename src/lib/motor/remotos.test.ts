import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ejecutar, ejecutarTodo, repoVacio, resolverCommit, type Repo } from './motor.ts';

const URL = 'https://github.com/ana/recetario.git';
const t = (repo: Repo, lineas: string[]) => ejecutarTodo(repo, lineas).repo;

/** Ana tiene un recetario con un commit, conectado a GitHub y ya subido */
const subido = () => t(repoVacio(), [
  `github: new ${URL}`,
  'git init', 'echo Recetario > index.html', 'git add .', 'git commit -m "Primera versión"',
  `git remote add origin ${URL}`, 'git push -u origin main',
]);

/** Además, Luis clonó, hizo un commit y lo subió */
const conLuis = () => t(subido(), [
  `luis: git clone ${URL}`, 'luis: echo Ceviche > ceviche.html', 'luis: git add .', 'luis: git commit -m "Añade el ceviche"', 'luis: git push',
]);

test('github: new crea el repositorio vacío; con --readme trae un primer commit', () => {
  const r = ejecutar(repoVacio(), `github: new ${URL}`).repo;
  assert.deepEqual(Object.keys(r.servidor!), ['https://github.com/ana/recetario']);
  assert.deepEqual(r.servidor!['https://github.com/ana/recetario'].ramas, {});
  const c = ejecutar(t(repoVacio(), [`github: new ${URL} --readme`]), `git clone ${URL}`);
  assert.equal(c.salida, "Clonando en 'recetario'...\nhecho.");
  assert.deepEqual(c.repo.trabajo, { 'README.md': '# recetario' });
  assert.equal(c.repo.upstream!.main, 'origin/main');
});

test('remote add, -v, rename y remove', () => {
  let r = t(repoVacio(), ['git init', `git remote add origin ${URL}`]);
  assert.equal(ejecutar(r, 'git remote -v').salida, `origin\t${URL} (fetch)\norigin\t${URL} (push)`);
  assert.match(ejecutar(r, `git remote add origin ${URL}`).salida, /ya existe/);
  r = ejecutar(r, 'git remote rename origin github').repo;
  assert.equal(ejecutar(r, 'git remote').salida, 'github');
  r = ejecutar(r, 'git remote remove github').repo;
  assert.equal(ejecutar(r, 'git remote').salida, '');
});

test('push -u: crea la rama en GitHub, la de seguimiento y el upstream', () => {
  const r = subido();
  const id = r.ramas.main;
  assert.equal(r.servidor!['https://github.com/ana/recetario'].ramas.main, id);
  assert.equal(r.seguimiento!['origin/main'], id);
  assert.equal(r.upstream!.main, 'origin/main');
  assert.match(ejecutar(r, 'git status').salida, /Tu rama está actualizada con 'origin\/main'\./);
  assert.match(ejecutar(r, 'git log --oneline').salida, /\(HEAD -> main, origin\/main\)/);
  assert.equal(resolverCommit(r, 'origin/main'), id);
  assert.equal(resolverCommit(r, '@{u}'), id);
});

test('push sin upstream ni remoto: los mensajes de git', () => {
  const r = t(repoVacio(), ['git init', 'echo a > a', 'git add .', 'git commit -m "a"']);
  assert.match(ejecutar(r, 'git push').salida, /No hay un destino configurado/);
  const r2 = t(r, [`github: new ${URL}`, `git remote add origin ${URL}`]);
  assert.match(ejecutar(r2, 'git push').salida, /git push --set-upstream origin main/);
  assert.match(ejecutar(t(repoVacio(), ['git init', 'echo a > a', 'git add .', 'git commit -m "a"', 'git remote add origin https://github.com/ana/nada.git']), 'git push -u origin main').salida, /Repository not found/);
});

test('adelantada: status lo dice y push avanza la rama remota', () => {
  let r = t(subido(), ['echo Lomo > lomo.html', 'git add .', 'git commit -m "Añade el lomo"']);
  assert.match(ejecutar(r, 'git status').salida, /adelantada a 'origin\/main' por 1 commit\./);
  const p = ejecutar(r, 'git push');
  assert.match(p.salida, /^To https:\/\/github\.com\/ana\/recetario\.git\n {3}[0-9a-f]{7}\.\.[0-9a-f]{7} {2}main -> main$/);
  r = p.repo;
  assert.equal(r.servidor!['https://github.com/ana/recetario'].ramas.main, r.ramas.main);
  assert.equal(ejecutar(r, 'git push').salida, 'Todo actualizado');
});

test('Luis empuja; push de Ana rechazado (primero haz fetch); fetch y status divergido', () => {
  let r = t(conLuis(), ['echo Lomo > lomo.html', 'git add .', 'git commit -m "Añade el lomo"']);
  assert.equal(r.luis!.config['user.name'], 'Luis Pérez');
  const p = ejecutar(r, 'git push');
  assert.equal(p.error, true);
  assert.match(p.salida, /! \[rechazado\] +main -> main \(primero haz fetch\)/);
  assert.match(p.salida, /error: falló el push de algunas referencias/);
  const f = ejecutar(r, 'git fetch');
  assert.match(f.salida, /^Desde https:\/\/github\.com\/ana\/recetario\n {3}[0-9a-f]{7}\.\.[0-9a-f]{7} {2}main +-> origin\/main$/);
  r = f.repo;
  assert.match(ejecutar(r, 'git status').salida, /han divergido,\ny tienen 1 y 1 commits diferentes/);
  assert.match(ejecutar(r, 'git branch -vv').salida, /^\* main [0-9a-f]{7} \[origin\/main: adelante 1, detrás 1\] Añade el lomo$/);
  // Después del fetch el rechazo ya no es «primero haz fetch» sino «sin avance rápido»
  assert.match(ejecutar(r, 'git push').salida, /\(sin avance rápido\)/);
});

test('pull sin configurar con ramas divergentes pide elegir; con rebase queda lineal y push pasa', () => {
  const r = t(conLuis(), ['echo Lomo > lomo.html', 'git add .', 'git commit -m "Añade el lomo"']);
  const sin = ejecutar(r, 'git pull');
  assert.equal(sin.error, true);
  assert.match(sin.salida, /fatal: Necesitas especificar cómo reconciliar las ramas divergentes\./);
  const reb = ejecutar(t(r, ['git config --global pull.rebase true']), 'git pull');
  assert.equal(reb.error, false, reb.salida);
  const rr = reb.repo;
  const punta = rr.commits[rr.ramas.main];
  assert.equal(punta.mensaje, 'Añade el lomo');
  assert.equal(rr.commits[punta.padres[0]].mensaje, 'Añade el ceviche');
  assert.ok('ceviche.html' in rr.trabajo && 'lomo.html' in rr.trabajo);
  const p = ejecutar(rr, 'git push');
  assert.equal(p.error, false, p.salida);
  assert.match(ejecutar(p.repo, 'git status').salida, /actualizada con 'origin\/main'/);
});

test('pull --no-rebase crea un commit de fusión; --ff-only se niega', () => {
  const r = t(conLuis(), ['echo Lomo > lomo.html', 'git add .', 'git commit -m "Añade el lomo"']);
  const m = ejecutar(r, 'git pull --no-rebase');
  assert.equal(m.error, false, m.salida);
  const c = m.repo.commits[m.repo.ramas.main];
  assert.equal(c.padres.length, 2);
  assert.equal(c.mensaje, "Merge branch 'main' of https://github.com/ana/recetario");
  assert.match(ejecutar(r, 'git pull --ff-only').salida, /No es posible hacer fast-forward/);
});

test('pull que solo avanza (fast-forward) y autostash con cambios a medias', () => {
  const r = conLuis();
  assert.match(ejecutar(r, 'git status').salida, /actualizada/); // todavía no sabe nada: falta fetch
  const ff = ejecutar(r, 'git pull');
  assert.equal(ff.error, false, ff.salida);
  assert.match(ff.salida, /Fast-forward/);
  assert.ok('ceviche.html' in ff.repo.trabajo);
  // Con un cambio a medias y rebase.autoStash, el pull con rebase lo guarda y lo vuelve a poner
  const medias = t(conLuis(), ['echo Lomo > lomo.html', 'git add .', 'git commit -m "Lomo"', 'echo cambio >> index.html', 'git config pull.rebase true']);
  assert.match(ejecutar(medias, 'git pull').salida, /tienes cambios sin confirmar/);
  const auto = ejecutar(t(medias, ['git config rebase.autoStash true']), 'git pull');
  assert.equal(auto.error, false, auto.salida);
  assert.match(auto.repo.trabajo['index.html'], /cambio/);
});

test('ramas remotas: switch crea la local que sigue a origin/postres; push --delete y prune', () => {
  let r = t(conLuis(), ['luis: git switch -c postres', 'luis: echo Suspiro > postres.html', 'luis: git add .', 'luis: git commit -m "Postres"', 'luis: git push -u origin postres']);
  r = ejecutar(r, 'git fetch').repo;
  assert.match(ejecutar(r, 'git branch -r').salida, /origin\/postres/);
  const s = ejecutar(r, 'git switch postres');
  assert.equal(s.error, false, s.salida);
  assert.match(s.salida, /configurada para hacer seguimiento a 'origin\/postres'/);
  r = t(s.repo, ['git switch main']);
  // Luis borra la rama en GitHub; Ana todavía tiene origin/postres hasta que poda
  r = t(r, ['luis: git push origin --delete postres']);
  assert.ok('origin/postres' in r.seguimiento!);
  const f = ejecutar(r, 'git fetch --prune');
  assert.match(f.salida, /- \[eliminada\] +\(nada\) +-> origin\/postres/);
  assert.ok(!('origin/postres' in f.repo.seguimiento!));
  assert.match(ejecutar(f.repo, 'git branch -vv').salida, /postres [0-9a-f]{7} \[origin\/postres: desaparecido\]/);
});

test('push --force-with-lease: pasa si nadie empujó, se niega si cambió', () => {
  let r = t(subido(), ['echo dos >> index.html', 'git commit -am "Dos"', 'git push', 'git commit --amend -m "Dos, mejor"']);
  assert.match(ejecutar(r, 'git push').salida, /rechazado/);
  const bien = ejecutar(r, 'git push --force-with-lease');
  assert.equal(bien.error, false, bien.salida);
  assert.match(bien.salida, /\(actualización forzada\)/);
  // Si Luis empujó algo que Ana no trajo, --force-with-lease no lo pisa
  r = t(subido(), [`luis: git clone ${URL}`, 'luis: echo L > l', 'luis: git add .', 'luis: git commit -m "L"', 'luis: git push', 'git commit --amend -m "Otro"']);
  assert.match(ejecutar(r, 'git push --force-with-lease').salida, /información desactualizada/);
});

test('github: edit hace un commit en la web; los hashes de Luis y Ana no chocan', () => {
  const r = t(subido(), [`github: edit ${URL} README.md "Hola" -m "Crea el README" --autor luis`]);
  const srv = r.servidor!['https://github.com/ana/recetario'];
  const c = srv.commits[srv.ramas.main];
  assert.equal(c.autor, 'Luis Pérez');
  assert.equal(c.mensaje, 'Crea el README');
  // El mismo commit hecho por Ana y por Luis tiene otro id
  const ana = t(subido(), ['echo x > x', 'git add .', 'git commit -m "X"']);
  const luis = t(subido(), [`luis: git clone ${URL}`, 'luis: echo x > x', 'luis: git add .', 'luis: git commit -m "X"']);
  assert.notEqual(ana.ramas.main, luis.luis!.ramas.main);
});

test('objetivos de remotos: remoto, github, sincronizada, upstream y seguimiento', async () => {
  const { cumple } = await import('./objetivos.ts');
  const r = conLuis();
  assert.ok(cumple(r, { tipo: 'remoto', nombre: 'origin', url: 'https://github.com/ana/recetario' }));
  assert.ok(cumple(r, { tipo: 'upstream', rama: 'main', de: 'origin/main' }));
  assert.ok(cumple(r, { tipo: 'github', rama: 'main', mensaje: 'ceviche', lineal: true }));
  assert.ok(!cumple(r, { tipo: 'sincronizada', rama: 'main' })); // Luis empujó y Ana no lo trajo
  const al = t(r, ['git pull']);
  assert.ok(cumple(al, { tipo: 'sincronizada', rama: 'main' }));
  assert.ok(cumple(al, { tipo: 'github', rama: 'main', contieneLocal: 'main' }));
  assert.ok(cumple(al, { tipo: 'seguimiento', nombre: 'origin/postres', existe: false }));
});

test('github: rename: la dirección vieja sigue funcionando pero avisa; set-url lo arregla', () => {
  let r = t(subido(), ['github: rename https://github.com/ana/recetario.git recetas', 'echo Lomo > lomo.html', 'git add .', 'git commit -m "Lomo"']);
  const p = ejecutar(r, 'git push');
  assert.equal(p.error, false, p.salida);
  assert.match(p.salida, /^remote: This repository moved\. Please use the new location:\nremote: {3}https:\/\/github\.com\/ana\/recetas\.git\nTo /);
  assert.equal(p.repo.servidor!['https://github.com/ana/recetas'].ramas.main, p.repo.ramas.main);
  r = t(p.repo, ['git remote set-url origin https://github.com/ana/recetas.git']);
  assert.doesNotMatch(ejecutar(r, 'git fetch').salida, /moved/);
  assert.match(ejecutar(r, 'git clone https://github.com/ana/recetario.git otra').salida, /Clonando en 'otra'/);
});

test('issues: abrir, rama desde el issue, Closes #n solo al llegar a main, cerrar y reabrir', async () => {
  const { cumple } = await import('./objetivos.ts');
  let r = t(subido(), [`github: issue ${URL} "Falta la receta de causa" --etiqueta mejora`, `github: issue ${URL} "El ceviche no carga"`]);
  const srv = () => r.servidor!['https://github.com/ana/recetario'];
  assert.deepEqual(srv().issues!.map((i) => i.n), [1, 2]);
  assert.equal(ejecutar(r, `github: branch ${URL} 1`).salida, 'Rama creada en GitHub desde el issue #1: 1-falta-la-receta-de-causa');
  r = t(r, [`github: branch ${URL} 1`, 'git fetch', 'git switch 1-falta-la-receta-de-causa', 'echo Causa > causa.html', 'git add .', 'git commit -m "Añade la receta de causa (closes #1)"', 'git push']);
  assert.equal(srv().issues![0].estado, 'abierto'); // está en su rama, todavía no en main
  r = t(r, ['git switch main', 'git merge 1-falta-la-receta-de-causa', 'git push']);
  assert.equal(srv().issues![0].estado, 'cerrado');
  assert.equal(srv().issues![0].motivo, 'completado');
  assert.ok(cumple(r, { tipo: 'issue', numero: 1, estado: 'cerrado', porCommit: true }));
  r = t(r, [`github: close ${URL} 2 --motivo no-planificado`]);
  assert.ok(cumple(r, { tipo: 'issue', numero: 2, estado: 'cerrado', motivo: 'no planificado' }));
  r = t(r, [`github: reopen ${URL} 2`]);
  assert.ok(cumple(r, { tipo: 'issue', numero: 2, estado: 'abierto' }));
});

test('pull requests: abrir, fusionar de tres formas, Closes en la descripción y rama protegida', async () => {
  const { cumple } = await import('./objetivos.ts');
  const srv = (r: Repo) => r.servidor!['https://github.com/ana/recetario'];
  const conRama = (r: Repo, rama: string, archivo: string) => t(r, ['git switch main', `git switch -c ${rama}`, `echo ${archivo} > ${archivo}.html`, 'git add .', `git commit -m "Añade ${archivo}"`, `echo más >> ${archivo}.html`, 'git add .', `git commit -m "Completa ${archivo}"`, `git push -u origin ${rama}`]);
  let r = t(subido(), [`github: issue ${URL} "Falta la causa"`]);
  r = conRama(r, 'causa', 'causa');
  assert.match(ejecutar(r, 'git push').salida, /Todo actualizado/);
  r = t(r, [`github: pr ${URL} causa "Añade la causa" --cuerpo "Closes #1"`]);
  assert.equal(srv(r).prs![0].n, 2); // comparte numeración con el issue #1
  const merge = t(r, [`github: merge ${URL} 2`]);
  assert.equal(srv(merge).commits[srv(merge).ramas.main].padres.length, 2);
  assert.equal(srv(merge).issues![0].estado, 'cerrado');
  assert.ok(cumple(merge, { tipo: 'pr', numero: 2, estado: 'fusionado', metodo: 'merge' }));
  const squash = t(r, [`github: merge ${URL} 2 --squash --borrar-rama`]);
  const punta = srv(squash).commits[srv(squash).ramas.main];
  assert.equal(punta.mensaje, 'Añade la causa (#2)');
  assert.equal(punta.padres.length, 1);
  assert.ok(!('causa' in srv(squash).ramas));
  const rebase = t(r, [`github: merge ${URL} 2 --rebase`]);
  assert.equal(srv(rebase).commits[srv(rebase).ramas.main].mensaje, 'Completa causa');
  assert.notEqual(srv(rebase).ramas.main, srv(rebase).ramas.causa); // commits nuevos
  // Rama protegida: push directo rechazado, por PR sí
  let p = t(subido(), [`github: protect ${URL} main --aprobaciones 1`, 'echo x > x.html', 'git add .', 'git commit -m "Directo a main"']);
  const res = ejecutar(p, 'git push');
  assert.ok(res.error);
  assert.match(res.salida, /GH013[\s\S]*Changes must be made through a pull request/);
  p = t(p, ['git switch -c directo', 'git push -u origin directo', `github: pr ${URL} directo "Directo"`]);
  assert.ok(ejecutar(p, `github: merge ${URL} 1`).error); // falta la aprobación
  p = t(p, [`github: review ${URL} 1 --aprobar`, `github: merge ${URL} 1`]);
  assert.ok(cumple(p, { tipo: 'pr', numero: 1, estado: 'fusionado' }));
});

test('PR con conflictos: no se fusiona hasta integrar main en la rama', async () => {
  const { cumple } = await import('./objetivos.ts');
  let r = t(subido(), ['git switch -c limon', 'echo "Ceviche con mucho limón" > index.html', 'git commit -am "Más limón"', 'git push -u origin limon', `github: pr ${URL} limon "Más limón"`,
    `github: edit ${URL} index.html "Ceviche con ají" -m "Agrega ají" --autor luis`]);
  assert.ok(cumple(r, { tipo: 'pr', numero: 1, estado: 'abierto', conflictos: true }));
  assert.ok(ejecutar(r, `github: merge ${URL} 1`).error);
  r = t(r, ['git fetch']);
  r = ejecutar(r, 'git merge origin/main').repo; // conflicto, como en GitHub
  r = t(r, ['echo "Ceviche con limón y ají" > index.html', 'git add .', 'git commit --no-edit', 'git push']);
  assert.ok(cumple(r, { tipo: 'pr', numero: 1, estado: 'abierto', conflictos: false }));
  r = t(r, [`github: merge ${URL} 1`]);
  assert.ok(cumple(r, { tipo: 'pr', numero: 1, estado: 'fusionado' }));
});

test('PR apilados: squash del de abajo y rebase --onto del de arriba', async () => {
  const { cumple } = await import('./objetivos.ts');
  let r = t(subido(), ['git switch -c pagina', 'echo P > postres.html', 'git add .', 'git commit -m "Crea la página"', 'git push -u origin pagina', `github: pr ${URL} pagina "Página"`,
    'git switch -c recetas', 'echo S > suspiro.html', 'git add .', 'git commit -m "Suspiro"', 'git push -u origin recetas', `github: pr ${URL} recetas "Recetas" --base pagina`,
    `github: merge ${URL} 1 --squash --borrar-rama`]);
  assert.equal(r.servidor!['https://github.com/ana/recetario'].prs![1].base, 'main');
  r = t(r, ['git fetch', 'git rebase --onto origin/main pagina recetas', 'git push --force-with-lease']);
  assert.equal(r.head.tipo === 'rama' && r.head.rama, 'recetas');
  assert.ok(cumple(r, { tipo: 'contiene', rama: 'recetas', sobre: 'origin/main' }));
  assert.ok(cumple(r, { tipo: 'commits', rama: 'recetas', exacto: 3 }));
  assert.ok(cumple(r, { tipo: 'sincronizada', rama: 'recetas' }));
});

test('repos ajenos: 403 sin invitación, colaborador invitado, fork con upstream y PR entre repositorios', async () => {
  const { cumple } = await import('./objetivos.ts');
  const LU = 'https://github.com/luis/recetario.git';
  let r = t(repoVacio(), [`github: new ${LU}`, `luis: git init`, 'luis: echo Recetario > index.html', 'luis: git add .', 'luis: git commit -m "Primera"', `luis: git remote add origin ${LU}`, 'luis: git push -u origin main',
    `git clone ${LU} recetario`, 'echo Causa > causa.html', 'git add .', 'git commit -m "Causa"']);
  const negado = ejecutar(r, 'git push');
  assert.ok(negado.error);
  assert.match(negado.salida, /Permission to luis\/recetario\.git denied to ana[\s\S]*403/);
  r = t(r, [`github: invite ${LU} ana`, 'git push']);
  // Fork: Ana no es colaboradora de cocina/recetas
  const CO = 'https://github.com/cocina/recetas.git';
  let f = t(repoVacio(), [`github: new ${CO}`, `github: invite ${CO} luis`, 'luis: git init', 'luis: echo R > index.html', 'luis: git add .', 'luis: git commit -m "Primera"', `luis: git remote add origin ${CO}`, 'luis: git push -u origin main',
    `github: fork ${CO}`, 'git clone https://github.com/ana/recetas.git recetas', `git remote add upstream ${CO}`, 'git fetch upstream',
    'git switch -c ceviche upstream/main', 'echo Ceviche > ceviche.html', 'git add .', 'git commit -m "Añade el ceviche"', 'git push -u origin ceviche',
    `github: pr ${CO} ana:ceviche "Añade el ceviche"`]);
  const original = () => f.servidor!['https://github.com/cocina/recetas'];
  assert.equal(original().prs![0].desde, 'https://github.com/ana/recetas');
  f = t(f, ['echo "Ceviche con limón" > ceviche.html', 'git commit -am "Agrega el limón"', 'git push']);
  assert.equal(original().prs![0].cabeza, f.ramas.ceviche); // el PR sigue a la rama del fork
  assert.ok(ejecutar(f, `git push upstream ceviche`).error); // sin permiso en el original
  f = t(f, [`github: merge ${CO} 1`, 'git fetch upstream', 'git switch main', 'git merge upstream/main', 'git push']);
  assert.ok(cumple(f, { tipo: 'sincronizada', rama: 'main' }));
  assert.ok(cumple(f, { tipo: 'contiene', rama: 'main', sobre: 'upstream/main' }));
  // Del otro lado: traer un PR para probarlo
  let a = t(subido(), [`github: fork ${URL} --dueno luis`, 'luis: git clone https://github.com/luis/recetario.git rec', 'luis: git switch -c fotos', 'luis: echo F > fotos.html', 'luis: git add .', 'luis: git commit -m "Fotos"', 'luis: git push -u origin fotos',
    `github: pr ${URL} luis:fotos "Agrega fotos"`, 'git fetch origin pull/1/head:pr-1']);
  assert.ok(cumple(a, { tipo: 'mensaje', texto: 'Fotos', rama: 'pr-1' }));
  // Sync fork
  a = t(a, [`github: edit ${URL} index.html "Recetario nuevo" -m "Cambia la portada"`, 'github: sync https://github.com/luis/recetario.git']);
  assert.equal(a.servidor!['https://github.com/luis/recetario'].ramas.main, a.servidor!['https://github.com/ana/recetario'].ramas.main);
});

test('hitos y releases: progreso del hito, etiqueta subida y notas con los PR fusionados', async () => {
  const { cumple } = await import('./objetivos.ts');
  let r = t(subido(), [`github: milestone ${URL} "Versión 1.0" --fecha 2027-03-31`, `github: issue ${URL} "Falta la causa" --hito "Versión 1.0"`, `github: issue ${URL} "Faltan fotos"`, `github: hito ${URL} 2 "Versión 1.0"`]);
  const srv = () => r.servidor!['https://github.com/ana/recetario'];
  assert.deepEqual(srv().issues!.map((i) => i.hito), ['Versión 1.0', 'Versión 1.0']);
  r = t(r, ['git switch -c causa', 'echo C > causa.html', 'git add .', 'git commit -m "Añade la causa"', 'git push -u origin causa', `github: pr ${URL} causa "Añade la causa" --cuerpo "Closes #1"`, `github: merge ${URL} 3 --squash`,
    'git switch main', 'git pull', 'git tag -a v1.0 -m "Versión 1.0"']);
  assert.ok(!cumple(r, { tipo: 'tag-github', nombre: 'v1.0' }));
  r = t(r, ['git push origin v1.0', `github: release ${URL} v1.0 "Primera versión" --notas`]);
  assert.ok(cumple(r, { tipo: 'tag-github', nombre: 'v1.0', anotada: true }));
  assert.deepEqual(srv().releases![0].notas, ['Añade la causa by @ana in #3']);
  assert.equal(ejecutar(r, `github: release ${URL} v1.1 "Sin etiqueta"`).salida.includes('creada en main'), true);
});
