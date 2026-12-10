import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ejecutar, ejecutarTodo, repoVacio, secretoEn, type Repo } from './motor.ts';
import { evaluar } from './objetivos.ts';

const URL = 'https://github.com/ana/recetario.git';
const CLAVE = 'https://github.com/ana/recetario';
const TOKEN = 'ghp_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8';
const t = (repo: Repo, lineas: string[]) => ejecutarTodo(repo, lineas).repo;

const subido = () => t(repoVacio(), [
  `github: new ${URL}`,
  'git init', 'echo Recetario > index.html', 'git add .', 'git commit -m "Primera versión"',
  `git remote add origin ${URL}`, 'git push -u origin main',
]);

test('secretoEn reconoce los patrones simulados', () => {
  assert.equal(secretoEn(`TOKEN=${TOKEN}`), 'GitHub Personal Access Token');
  assert.equal(secretoEn('AKIA' + 'ABCDEFGHIJKLMNOP'), 'Amazon AWS Access Key ID');
  assert.equal(secretoEn('ghp_corto'), null);
});

test('push protection: rechaza un push con un secreto, aunque un commit posterior lo borre', () => {
  let r = t(subido(), [`echo "TOKEN=${TOKEN}" > config.js`, 'git add .', 'git commit -m "Conecta con la API"']);
  const res = ejecutar(r, 'git push');
  assert.equal(res.error, true);
  assert.match(res.salida, /GH013/);
  assert.match(res.salida, /Push cannot contain secrets/);
  assert.match(res.salida, /path: config\.js:1/);
  // Borrarlo en un commit nuevo no alcanza: el secreto sigue en la historia que se sube
  r = t(r, ['echo "TOKEN=process.env.TOKEN" > config.js', 'git add .', 'git commit -m "Quita el token"']);
  assert.equal(ejecutar(r, 'git push').error, true);
  // Reescribir los commits sin subir, sí
  r = t(r, ['git reset --soft HEAD~2', 'git commit -m "Conecta con la API"']);
  const bien = ejecutar(r, 'git push');
  assert.equal(bien.error, false, bien.salida);
  assert.deepEqual(evaluar(bien.repo, [{ que: '', comprobar: { tipo: 'sincronizada', rama: 'main' } }]), [true]);
});

test('github: dependabot abre un PR que sube la versión en package.json', () => {
  let r = t(subido(), [`echo '{ "dependencies": { "marked": "^4.0.0" } }' > package.json`, 'git add .', 'git commit -m "Agrega marked"', 'git push']);
  r = ejecutar(r, `github: dependabot ${URL} marked 4.0.10`).repo;
  const srv = r.servidor![CLAVE];
  const pr = srv.prs!.at(-1)!;
  assert.equal(pr.titulo, 'Bump marked from 4.0.0 to 4.0.10');
  assert.equal(pr.rama, 'dependabot/npm_and_yarn/marked-4.0.10');
  assert.equal(pr.autor, 'dependabot[bot]');
  const punta = srv.commits[srv.ramas[pr.rama]];
  assert.equal(punta.autor, 'dependabot[bot]');
  assert.match(punta.arbol['package.json'], /"marked": "\^4\.0\.10"/);
  r = t(r, [`github: merge ${URL} ${pr.n} --squash --borrar-rama`, 'git pull']);
  assert.match(r.trabajo['package.json'], /4\.0\.10/);
  assert.equal(ejecutar(r, `github: dependabot ${URL} react 19.0.0`).error, true);
});

test('github: edit en una rama que no existe la crea desde la rama por defecto, con el autor dado', () => {
  const r = ejecutar(subido(), `github: edit ${URL} index.html "Recetario v2" -m "Mejora la portada" --rama copilot/fix-1 --autor Copilot`).repo;
  const srv = r.servidor![CLAVE];
  assert.ok('copilot/fix-1' in srv.ramas);
  assert.equal(srv.commits[srv.ramas['copilot/fix-1']].autor, 'Copilot');
  assert.equal(srv.commits[srv.ramas['copilot/fix-1']].padres[0], srv.ramas.main);
});

test('gh repo create --source=. --push crea el repositorio, el remoto y sube', () => {
  const r = t(repoVacio(), ['git init', 'echo Recetario > index.html', 'git add .', 'git commit -m "Primera versión"']);
  const res = ejecutar(r, 'gh repo create recetario --public --source=. --push');
  assert.equal(res.error, false, res.salida);
  assert.match(res.salida, /Created repository ana\/recetario/);
  assert.equal(res.repo.remotos!.origin, URL);
  assert.deepEqual(evaluar(res.repo, [{ que: '', comprobar: { tipo: 'sincronizada', rama: 'main' } }]), [true]);
});

test('gh: issue, develop, pr create, pr merge con --delete-branch, todo desde la terminal', () => {
  let res = ejecutar(subido(), 'gh issue create --title "Receta de causa" --body "Falta la causa"');
  assert.match(res.salida, /issues\/1$/);
  res = ejecutar(res.repo, 'gh issue develop 1 --checkout');
  assert.equal(res.error, false, res.salida);
  assert.equal(res.repo.head.tipo === 'rama' && res.repo.head.rama, '1-receta-de-causa');
  let r = t(res.repo, ['echo Causa > causa.html', 'git add .', 'git commit -m "Añade la causa"']);
  assert.match(ejecutar(r, 'gh pr create --fill').salida, /must first push/);
  r = t(r, ['git push']);
  res = ejecutar(r, 'gh pr create --fill --body "Closes #1"');
  assert.equal(res.error, false, res.salida);
  assert.match(res.salida, /pull\/2$/);
  assert.match(ejecutar(res.repo, 'gh pr list').salida, /#2  Añade la causa  1-receta-de-causa/);
  assert.match(ejecutar(res.repo, 'gh pr merge').salida, /--squash required/);
  res = ejecutar(res.repo, 'gh pr merge --squash --delete-branch');
  assert.equal(res.error, false, res.salida);
  assert.match(res.salida, /Deleted local branch 1-receta-de-causa and switched to branch main/);
  r = res.repo;
  assert.deepEqual(evaluar(r, [
    { que: '', comprobar: { tipo: 'issue', numero: 1, estado: 'cerrado' } },
    { que: '', comprobar: { tipo: 'pr', numero: 2, estado: 'fusionado', metodo: 'squash' } },
    { que: '', comprobar: { tipo: 'rama', nombre: '1-receta-de-causa', existe: false } },
    { que: '', comprobar: { tipo: 'archivo', nombre: 'causa.html', donde: 'commit', rama: 'main' } },
  ]), [true, true, true, true]);
});

test('gh pr checkout trae la rama de un PR ajeno; gh pr review lo aprueba', () => {
  let r = t(subido(), [`luis: git clone ${URL}`, 'luis: git switch -c postres', 'luis: echo Suspiro > suspiro.html', 'luis: git add .', 'luis: git commit -m "Añade el suspiro"', 'luis: git push -u origin postres',
    `github: pr ${URL} postres "Añade el suspiro" --autor luis`]);
  const res = ejecutar(r, 'gh pr checkout 1');
  assert.equal(res.error, false, res.salida);
  assert.equal(res.repo.head.tipo === 'rama' && res.repo.head.rama, 'postres');
  r = ejecutar(res.repo, 'gh pr review 1 --approve').repo;
  assert.equal(r.servidor![CLAVE].prs![0].revision, 'aprobado');
  assert.match(ejecutar(r, 'gh pr view 1').salida, /Open • luis wants to merge into main from postres/);
});

test('gh release create exige subir antes la etiqueta local', () => {
  let r = t(subido(), ['git tag -a v1.0 -m "Versión 1.0"']);
  assert.match(ejecutar(r, 'gh release create v1.0').salida, /has not been pushed/);
  r = t(r, ['git push origin v1.0', 'gh release create v1.0 --title "Recetario 1.0" --generate-notes']);
  assert.equal(r.servidor![CLAVE].releases![0].titulo, 'Recetario 1.0');
});
