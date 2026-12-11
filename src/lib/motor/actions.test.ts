import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerYaml, ErrorYaml } from './yaml.ts';
import { leerWorkflow, checksDe } from './actions.ts';
import { ejecutar, ejecutarTodo, repoVacio, type Repo } from './motor.ts';
import { evaluar } from './objetivos.ts';

const URL = 'https://github.com/ana/recetario.git';
const CLAVE = 'https://github.com/ana/recetario';
const t = (repo: Repo, lineas: string[]) => ejecutarTodo(repo, lineas).repo;

const WF = `name: Revisar HTML
on:
  push:
    branches: [main]
jobs:
  validar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npx html-validate *.html
  publicar:
    needs: validar
    runs-on: ubuntu-latest
    steps:
      - run: echo "Publicando ${'${{ github.sha }}'}"
`;

const subido = () => t(repoVacio(), [
  `github: new ${URL}`,
  'git init', 'echo "<p>Recetario</p>" > index.html', 'git add .', 'git commit -m "Primera versión"',
  `git remote add origin ${URL}`, 'git push -u origin main',
]);

test('leerYaml: mapas, listas, listas en línea, comillas, bloques y comentarios', () => {
  const n = leerYaml(`# comentario
a: 1
b: "dos # no es comentario"
c: [x, y]
d:
  - uno
  - e: 3
    f: cuatro
g: |
  línea 1
  línea 2
`);
  assert.equal(n.tipo, 'mapa');
  const plano = JSON.parse(JSON.stringify(n, (k, v) => (k === 'linea' ? undefined : v)));
  assert.equal(plano.entradas[1].valor.valor, 'dos # no es comentario');
  assert.deepEqual(plano.entradas[2].valor.items.map((x: { valor: string }) => x.valor), ['x', 'y']);
  assert.equal(plano.entradas[3].valor.items[1].entradas[1].valor.valor, 'cuatro');
  assert.equal(plano.entradas[4].valor.valor, 'línea 1\nlínea 2');
});

test('leerYaml: errores con su línea', () => {
  assert.throws(() => leerYaml('a: 1\n\tb: 2'), (e: ErrorYaml) => e.linea === 2 && /tabulaciones/.test(e.message));
  assert.throws(() => leerYaml('a: 1\n  b: 2'), (e: ErrorYaml) => e.linea === 2 && /Sangría/.test(e.message));
  assert.throws(() => leerYaml('a: 1\nsolo texto'), (e: ErrorYaml) => e.linea === 2 && /Falta «:»/.test(e.message));
  assert.throws(() => leerYaml('a: 1\na: 2'), (e: ErrorYaml) => /repetida/.test(e.message));
});

test('leerWorkflow: un workflow válido', () => {
  const { workflow, problemas } = leerWorkflow(WF);
  assert.deepEqual(problemas, []);
  assert.equal(workflow!.nombre, 'Revisar HTML');
  assert.deepEqual(workflow!.on.push.ramas, ['main']);
  assert.deepEqual(workflow!.jobs.map((j) => [j.id, j.needs]), [['validar', []], ['publicar', ['validar']]]);
});

test('leerWorkflow: los errores típicos, con línea y sugerencia', () => {
  const p = (y: string) => leerWorkflow(y).problemas;
  assert.match(p(WF.replace('needs: validar', 'need: validar'))[0].mensaje, /«need».*¿Quisiste decir «needs»\?/);
  assert.equal(p(WF.replace('needs: validar', 'need: validar'))[0].linea, 12);
  assert.match(p(WF.replace('  push:', '  pusj:'))[0].mensaje, /¿Quisiste decir «push»\?/);
  assert.match(p(WF.replace('    runs-on: ubuntu-latest\n    steps:\n      - uses', '    steps:\n      - uses'))[0].mensaje, /falta «runs-on»/);
  assert.match(p(WF.replace('needs: validar', 'needs: validr'))[0].mensaje, /no existe.*«validar»/);
  assert.match(p(WF.replace('actions/checkout@v5', 'actions/checkout'))[0].mensaje, /dueño\/nombre@versión/);
  assert.match(p(WF.replace('ubuntu-latest', 'ubuntu'))[0].mensaje, /no es un runner/);
  assert.match(p('jobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo hola')[0].mensaje, /Falta «on»/);
});

test('un push con un workflow lo corre: validar falla y publicar no corre', () => {
  let r = t(subido(), [`editor: .github/workflows/revisar.yml\n${WF}`, 'echo "<p>Causa limeña" > causa.html', 'git add .', 'git commit -m "Agrega el workflow y la causa"', 'git push']);
  const srv = r.servidor![CLAVE];
  const e = srv.ejecuciones!.at(-1)!;
  assert.equal(e.workflow, 'Revisar HTML');
  assert.equal(e.estado, 'falla');
  assert.deepEqual(e.jobs.map((j) => [j.id, j.estado]), [['validar', 'falla'], ['publicar', 'saltado']]);
  const paso = e.jobs[0].pasos.find((x) => x.estado === 'falla')!;
  assert.match(paso.log.join('\n'), /causa\.html\n {2}1:2 {2}error {2}Element <p> is implicitly closed by document ending {2}no-implicit-close/);
  assert.equal(checksDe(srv, srv.ramas.main), 'falla');
  // Se arregla y se vuelve a subir: los dos jobs pasan
  r = t(r, ['echo "<p>Causa limeña</p>" > causa.html', 'git commit -am "Cierra el párrafo"', 'git push']);
  const e2 = r.servidor![CLAVE].ejecuciones!.at(-1)!;
  assert.deepEqual(e2.jobs.map((j) => j.estado), ['ok', 'ok']);
  assert.match(e2.jobs[1].pasos[1].log.join('\n'), new RegExp(`Publicando ${r.servidor![CLAVE].ramas.main}`));
  assert.deepEqual(evaluar(r, [
    { que: '', comprobar: { tipo: 'ejecucion', estado: 'ok' } },
    { que: '', comprobar: { tipo: 'workflow', archivo: '.github/workflows/revisar.yml', evento: 'push', job: 'publicar', needs: 'validar' } },
  ]), [true, true]);
});

test('sin actions/checkout, el runner no tiene los archivos', () => {
  const sinCheckout = WF.replace('      - uses: actions/checkout@v5\n', '');
  const r = t(subido(), [`editor: .github/workflows/revisar.yml\n${sinCheckout}`, 'git add .', 'git commit -m "Workflow"', 'git push']);
  const log = r.servidor![CLAVE].ejecuciones!.at(-1)!.jobs[0].pasos.flatMap((p) => p.log).join('\n');
  assert.match(log, /Did you forget actions\/checkout\?/);
});

test('un workflow inválido deja una ejecución fallida con el error', () => {
  const r = t(subido(), [`editor: .github/workflows/revisar.yml\n${WF.replace('needs:', 'need:')}`, 'git add .', 'git commit -m "Workflow"', 'git push']);
  const e = r.servidor![CLAVE].ejecuciones!.at(-1)!;
  assert.equal(e.estado, 'falla');
  assert.match(e.error!, /Invalid workflow file: \.github\/workflows\/revisar\.yml#L12/);
});

test('branches filtra: un push a otra rama no corre el workflow; un PR sí corre pull_request', () => {
  const wf = WF.replace('  push:\n    branches: [main]', '  push:\n    branches: [main]\n  pull_request:');
  let r = t(subido(), [`editor: .github/workflows/revisar.yml\n${wf}`, 'git add .', 'git commit -m "Workflow"', 'git push']);
  const antes = r.servidor![CLAVE].ejecuciones!.length;
  r = t(r, ['git switch -c postres', 'echo "<p>Suspiro</p>" > suspiro.html', 'git add .', 'git commit -m "Suspiro"', 'git push -u origin postres']);
  assert.equal(r.servidor![CLAVE].ejecuciones!.length, antes);
  r = t(r, ['gh pr create --fill']);
  const e = r.servidor![CLAVE].ejecuciones!.at(-1)!;
  assert.equal(e.evento, 'pull_request');
  assert.equal(e.pr, 1);
  // Un push más a la rama del PR vuelve a correrlo
  r = t(r, ['echo "<p>Suspiro limeño</p>" > suspiro.html', 'git commit -am "Mejora"', 'git push']);
  assert.equal(r.servidor![CLAVE].ejecuciones!.at(-1)!.evento, 'pull_request');
});

test('gh workflow run y gh run list/view', () => {
  const wf = WF.replace('  push:\n    branches: [main]', '  workflow_dispatch:');
  let r = t(subido(), [`editor: .github/workflows/revisar.yml\n${wf}`, 'git add .', 'git commit -m "Workflow"', 'git push']);
  assert.equal(r.servidor![CLAVE].ejecuciones?.length ?? 0, 0);
  const res = ejecutar(r, 'gh workflow run revisar.yml');
  assert.equal(res.error, false, res.salida);
  r = res.repo;
  assert.equal(r.servidor![CLAVE].ejecuciones![0].evento, 'workflow_dispatch');
  assert.match(ejecutar(r, 'gh run list').salida, /✓ {2}Revisar HTML {2}Revisar HTML {2}main {2}workflow_dispatch {2}1/);
  assert.match(ejecutar(r, 'gh run view').salida, /✓ validar in \d+s/);
});
