import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerWorkflow, combinaciones } from './actions.ts';
import { evaluar, interpolar, condicion } from './expresiones.ts';
import { ejecutar, ejecutarTodo, repoVacio, type Repo } from './motor.ts';

const URL = 'https://github.com/ana/recetario.git';
const CLAVE = 'https://github.com/ana/recetario';
const t = (repo: Repo, lineas: string[]) => ejecutarTodo(repo, lineas).repo;
const srv = (r: Repo) => r.servidor![CLAVE];
const ultima = (r: Repo) => srv(r).ejecuciones!.at(-1)!;
const logDe = (r: Repo) => ultima(r).jobs.flatMap((j) => j.pasos.flatMap((p) => p.log)).join('\n');
const subido = (extra: string[] = []) => t(repoVacio(), [
  `github: new ${URL}`, 'git init', 'echo "<p>Recetario</p>" > index.html', ...extra, 'git add .', 'git commit -m "Primera versión"',
  `git remote add origin ${URL}`, 'git push -u origin main',
]);
const conWorkflow = (yml: string, extra: string[] = []) => t(subido(extra), [`editor: .github/workflows/ci.yml\n${yml}`, 'git add .', 'git commit -m "Workflow"', 'git push']);

test('expresiones: contextos, comparaciones sin mayúsculas, funciones y && ||', () => {
  const e = { contextos: { github: { ref: 'refs/heads/main', event_name: 'push' }, matrix: { node: '20' } } };
  assert.equal(evaluar("github.ref == 'refs/heads/MAIN'", e), true);
  assert.equal(evaluar("github.event_name == 'push' && matrix.node == 20", e), true);
  assert.equal(evaluar("startsWith(github.ref, 'refs/heads/') || false", e), true);
  assert.equal(interpolar('Node ${{ matrix.node }} en ${{ github.ref }}', e), 'Node 20 en refs/heads/main');
  assert.equal(condicion("github.event_name == 'push'", { ...e, fallo: true }), false);
  assert.equal(condicion('${{ failure() }}', { ...e, fallo: true }), true);
  assert.equal(condicion('always()', { ...e, fallo: true }), true);
});

test('leerWorkflow: contexto inexistente, comillas dobles, permisos y cron inválidos', () => {
  const base = (s: string) => `on: push\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo ${s}`;
  assert.match(leerWorkflow(base('${{ secret.TOKEN }}')).problemas[0].mensaje, /Unrecognized named-value: 'secret'/);
  assert.match(leerWorkflow(base('${{ github.ref == "main" }}')).problemas[0].mensaje, /comillas simples/);
  assert.match(leerWorkflow('on: push\npermissions:\n  issue: write\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo').problemas[0].mensaje, /¿Quisiste decir «issues»\?/);
  assert.match(leerWorkflow("on:\n  schedule:\n    - cron: '0 6 * *'\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo").problemas[0].mensaje, /cinco campos/);
});

test('matriz: combinaciones, include y exclude', () => {
  assert.deepEqual(combinaciones({ ejes: { node: ['20', '22'], os: ['a', 'b'] }, incluir: [{ node: '24', os: 'a' }], excluir: [{ node: '22', os: 'b' }] }),
    [{ node: '20', os: 'a' }, { node: '20', os: 'b' }, { node: '22', os: 'a' }, { node: '24', os: 'a' }]);
});

test('matriz con fail-fast: Node 18 falla por engines y GitHub cancela las demás', () => {
  const pkg = JSON.stringify({ name: 'recetario', version: '1.0.0', engines: { node: '>=20' }, scripts: { test: 'html-validate *.html' }, devDependencies: { 'html-validate': '^9.0.0' } });
  const yml = `on: push
jobs:
  probar:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node: [18, 20, 22]
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: \${{ matrix.node }}
      - run: npm ci
      - run: npm test`;
  let r = conWorkflow(yml, [`echo '${pkg}' > package.json`, 'echo "{}" > package-lock.json', 'echo "engine-strict=true" > .npmrc']);
  assert.deepEqual(ultima(r).jobs.map((j) => [j.nombre, j.estado]), [['probar (18)', 'falla'], ['probar (20)', 'cancelado'], ['probar (22)', 'cancelado']]);
  assert.match(logDe(r), /EBADENGINE/);
  r = conWorkflow(yml.replace('node: [18, 20, 22]', 'node: [18, 20, 22]\n      fail-fast: false').replace('    strategy:\n      matrix:\n        node: [18, 20, 22]\n      fail-fast: false', '    strategy:\n      fail-fast: false\n      matrix:\n        node: [18, 20, 22]'), [`echo '${pkg}' > package.json`, 'echo "{}" > package-lock.json', 'echo "engine-strict=true" > .npmrc']);
  assert.deepEqual(ultima(r).jobs.map((j) => j.estado), ['falla', 'ok', 'ok']);
});

test('paths: un push que solo cambia el README no corre el workflow', () => {
  const yml = "on:\n  push:\n    paths:\n      - '**.html'\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo hola";
  let r = conWorkflow(yml);
  const antes = srv(r).ejecuciones?.length ?? 0;
  r = t(r, ['echo "# Recetario" > README.md', 'git add .', 'git commit -m "README"', 'git push']);
  assert.equal(srv(r).ejecuciones?.length ?? 0, antes);
  r = t(r, ['echo "<p>Causa</p>" > causa.html', 'git add .', 'git commit -m "Causa"', 'git push']);
  assert.equal(srv(r).ejecuciones!.length, antes + 1);
});

test('if en un paso y en un job, con el evento', () => {
  const yml = `on: [push, workflow_dispatch]
jobs:
  a:
    runs-on: ubuntu-latest
    steps:
      - run: echo siempre
      - if: github.event_name == 'workflow_dispatch'
        run: echo a mano
  publicar:
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    needs: a
    runs-on: ubuntu-latest
    steps:
      - run: echo publico`;
  let r = conWorkflow(yml);
  assert.deepEqual(ultima(r).jobs.map((j) => j.estado), ['ok', 'ok']);
  assert.equal(ultima(r).jobs[0].pasos[2].estado, 'saltado');
  r = t(r, ['gh workflow run ci.yml']);
  assert.deepEqual(ultima(r).jobs.map((j) => j.estado), ['ok', 'saltado']);
  assert.equal(ultima(r).jobs[0].pasos[2].estado, 'ok');
});

test('workflow_dispatch con entradas: por defecto, elegidas y validadas', () => {
  const yml = `on:
  workflow_dispatch:
    inputs:
      receta:
        description: Qué receta revisar
        required: true
        type: choice
        options: [ceviche, causa]
      ruidoso:
        type: boolean
        default: false
jobs:
  a:
    runs-on: ubuntu-latest
    steps:
      - run: echo "Reviso \${{ inputs.receta }} (ruidoso \${{ inputs.ruidoso }})"`;
  let r = conWorkflow(yml);
  assert.match(ejecutar(r, 'gh workflow run ci.yml').salida, /Required input 'receta' not provided/);
  assert.match(ejecutar(r, 'gh workflow run ci.yml -f receta=lomo').salida, /not in the list/);
  r = t(r, ['gh workflow run ci.yml -f receta=causa']);
  assert.match(logDe(r), /^Reviso causa \(ruidoso false\)$/m);
  r = t(r, [`github: run ${URL} ci.yml --input receta=ceviche --input ruidoso=true`]);
  assert.match(logDe(r), /^Reviso ceviche \(ruidoso true\)$/m);
});

test('schedule: github: cron corre el workflow en la rama por defecto', () => {
  const yml = "on:\n  schedule:\n    - cron: '0 6 * * 1'\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo \"Lunes ${{ github.event.schedule }}\"";
  let r = conWorkflow(yml);
  assert.equal(srv(r).ejecuciones?.length ?? 0, 0);
  r = t(r, [`github: cron ${URL}`]);
  assert.equal(ultima(r).evento, 'schedule');
  assert.match(logDe(r), /Lunes 0 6 \* \* 1/);
});

test('env en tres niveles, $GITHUB_ENV, vars y secrets ocultos en el log', () => {
  const yml = `on: push
env:
  SALUDO: hola
jobs:
  a:
    runs-on: ubuntu-latest
    env:
      SALUDO: buenas
    steps:
      - run: echo "$SALUDO desde \${{ vars.CIUDAD }}"
      - run: echo "PLATO=ceviche" >> "$GITHUB_ENV"
      - run: echo "Hoy $PLATO"
      - env:
          CLAVE: \${{ secrets.API_KEY }}
        run: echo "La clave es $CLAVE"`;
  let r = t(subido(), [`github: variable ${URL} CIUDAD Lima`, 'gh secret set API_KEY --body sk-123456', `editor: .github/workflows/ci.yml\n${yml}`, 'git add .', 'git commit -m "W"', 'git push']);
  const log = logDe(r);
  assert.match(log, /^buenas desde Lima$/m);
  assert.match(log, /^Hoy ceviche$/m);
  assert.match(log, /^La clave es \*\*\*$/m);
  assert.doesNotMatch(log, /sk-123456/);
  assert.match(ejecutar(r, 'gh secret list').salida, /API_KEY/);
  // Sin el secret, la variable queda vacía
  r = t(r, ['gh secret delete API_KEY', 'gh run rerun']);
  assert.match(logDe(r), /^La clave es $/m);
  assert.equal(ultima(r).intento, 2);
});

test('permisos del GITHUB_TOKEN: gh sin permiso falla con 403; con issues: write crea el issue', () => {
  const yml = (perm: string) => `on: workflow_dispatch
${perm}jobs:
  a:
    runs-on: ubuntu-latest
    steps:
      - run: gh issue create --title "Revisar recetas" --body "Mensual"
        env:
          GH_TOKEN: \${{ github.token }}`;
  let r = conWorkflow(yml(''));
  r = t(r, ['gh workflow run ci.yml']);
  assert.match(logDe(r), /HTTP 403: Resource not accessible by integration/);
  assert.match(logDe(r), /GITHUB_TOKEN Permissions\n {2}Contents: read/);
  r = t(r, [`editor: .github/workflows/ci.yml\n${yml('permissions:\n  issues: write\n')}`, 'git commit -am "Permiso"', 'git push', 'gh workflow run ci.yml']);
  assert.equal(ultima(r).estado, 'ok');
  assert.equal(srv(r).issues!.at(-1)!.titulo, 'Revisar recetas');
  // Sin GH_TOKEN, gh ni lo intenta
  const sinToken = yml('permissions:\n  issues: write\n').replace(/\n {8}env:\n.*$/s, '');
  r = t(r, [`editor: .github/workflows/ci.yml\n${sinToken}`, 'git commit -am "Sin token"', 'git push', 'gh workflow run ci.yml']);
  assert.match(logDe(r), /set the GH_TOKEN environment variable/);
});

test('artefactos entre jobs y salidas con $GITHUB_OUTPUT', () => {
  const yml = `on: push
jobs:
  construir:
    runs-on: ubuntu-latest
    outputs:
      cuantas: \${{ steps.contar.outputs.recetas }}
    steps:
      - uses: actions/checkout@v5
      - run: mkdir -p dist && cp *.html dist/
      - id: contar
        run: echo "recetas=2" >> "$GITHUB_OUTPUT"
      - uses: actions/upload-artifact@v4
        with:
          name: sitio
          path: dist
  publicar:
    needs: construir
    runs-on: ubuntu-latest
    steps:
      - uses: actions/download-artifact@v5
        with:
          name: sitio
      - run: ls
      - run: echo "Publico \${{ needs.construir.outputs.cuantas }} recetas"`;
  const r = conWorkflow(yml, ['echo "<p>Causa</p>" > causa.html']);
  const e = ultima(r);
  assert.equal(e.estado, 'ok', logDe(r));
  assert.deepEqual(Object.keys(e.artefactos![0].archivos).sort(), ['causa.html', 'index.html']);
  assert.deepEqual(e.jobs[0].salidas, { cuantas: '2' });
  assert.match(logDe(r), /^causa\.html\nindex\.html$/m);
  assert.match(logDe(r), /^Publico 2 recetas$/m);
  assert.match(ejecutar(r, 'gh run view').salida, /ARTIFACTS\nsitio/);
});

test('caché: la primera vez no está, se guarda; la segunda se restaura', () => {
  const pkg = JSON.stringify({ name: 'recetario', version: '1.0.0', scripts: { test: 'echo ok' }, devDependencies: { 'html-validate': '^9.0.0' } });
  const yml = `on: push
jobs:
  a:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 22
          cache: npm
      - run: npm ci`;
  let r = conWorkflow(yml, [`echo '${pkg}' > package.json`, 'echo "{}" > package-lock.json']);
  assert.match(logDe(r), /npm cache is not found/);
  assert.match(logDe(r), /Cache saved with key: node-cache-Linux-x64-npm-/);
  r = t(r, ['echo "<p>Causa</p>" > causa.html', 'git add .', 'git commit -m "Causa"', 'git push']);
  assert.match(logDe(r), /Cache restored from key/);
});

test('una acción de terceros por SHA desconocido falla; por SHA conocido funciona', () => {
  const yml = (v: string) => `on: push\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@${v}`;
  assert.equal(ultima(conWorkflow(yml('08c6903cd8c0fde910a37f88322edcfb5dd907a8'))).estado, 'ok');
  assert.match(logDe(conWorkflow(yml('0000000000000000000000000000000000000000'))), /unable to find version/);
  assert.match(logDe(conWorkflow(yml('v9'))), /unable to find version `v9`/);
});

test('fusionar un PR dispara pull_request closed', () => {
  const yml = "on:\n  pull_request:\n    types: [closed]\njobs:\n  a:\n    if: github.event.pull_request.number > 0\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo cerrado";
  let r = conWorkflow(yml);
  r = t(r, ['git switch -c postre', 'echo "<p>Suspiro</p>" > suspiro.html', 'git add .', 'git commit -m "Suspiro"', 'git push -u origin postre', 'gh pr create --fill']);
  const antes = srv(r).ejecuciones?.length ?? 0;
  r = t(r, ['gh pr merge --merge']);
  assert.equal(srv(r).ejecuciones!.length, antes + 1);
  assert.equal(ultima(r).accion, 'closed');
});

test('en un PR, github.ref es refs/pull/N/merge; test -n y $(…) en run', () => {
  const yml = `on: [push, pull_request]
jobs:
  a:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: echo "ref \${{ github.ref }} head \${{ github.head_ref }}"
      - run: echo "version=$(node -p "require('./package.json').version")" >> "$GITHUB_OUTPUT"
        id: v
      - run: echo "Versión \${{ steps.v.outputs.version }}"
      - run: test -n "$CLAVE"
        env:
          CLAVE: \${{ secrets.NO_EXISTE }}`;
  let r = conWorkflow(yml, [`echo '{"name":"recetario","version":"1.4.0"}' > package.json`]);
  assert.match(logDe(r), /^ref refs\/heads\/main head $/m);
  assert.match(logDe(r), /^Versión 1\.4\.0$/m);
  assert.match(logDe(r), /exit code 1/);
  r = t(r, ['git switch -c postre', 'echo "<p>Suspiro</p>" > suspiro.html', 'git add .', 'git commit -m "Suspiro"', 'git push -u origin postre', 'gh pr create --fill']);
  assert.match(logDe(r), /^ref refs\/pull\/1\/merge head postre$/m);
});

test('shell: || ; grupos { }, exit y comandos de workflow', () => {
  const yml = `on: push
jobs:
  a:
    runs-on: ubuntu-latest
    steps:
      - run: echo "uno && dos"; echo tres
      - run: false || echo "rescate"
      - run: echo "::add-mask::casa-azul"
      - run: echo "La clave es casa-azul"
      - run: test -n "$NADA" || { echo "::error::Falta el secret NADA"; exit 1; }
      - run: echo "no llega"`;
  const r = conWorkflow(yml);
  const log = logDe(r);
  assert.match(log, /^uno && dos\ntres$/m);
  assert.match(log, /^rescate$/m);
  assert.match(log, /^La clave es \*\*\*$/m);
  assert.match(log, /^Error: Falta el secret NADA\nError: Process completed with exit code 1\.$/m);
  assert.doesNotMatch(log, /no llega/);
});

test('linkinator: sigue los enlaces desde index.html y falla con uno roto', () => {
  const yml = `on: push
jobs:
  enlaces:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npx linkinator . --recurse`;
  const bien = conWorkflow(yml, [`echo '<a href="ceviche.html">Ceviche</a>' > index.html`, 'echo "<p>Ceviche</p>" > ceviche.html']);
  assert.equal(ultima(bien).estado, 'ok');
  assert.match(logDe(bien), /^\[200\] ceviche\.html$/m);
  assert.match(logDe(bien), /Successfully scanned 2 links/);
  const mal = conWorkflow(yml, [`echo '<a href="ceviche.html">Ceviche</a> <a href="lomo.html">Lomo</a>' > index.html`, 'echo "<p>Ceviche</p>" > ceviche.html']);
  assert.equal(ultima(mal).estado, 'falla');
  assert.match(logDe(mal), /^\[404\] lomo\.html$/m);
  assert.match(logDe(mal), /Detected 1 broken links\./);
});

test('ruleset con checks obligatorios: esperando, fallando y en verde; gh pr checks', () => {
  const yml = `on: pull_request
jobs:
  probar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npx html-validate *.html`;
  let r = conWorkflow(yml);
  r = t(r, [`github: protect ${URL} main --check probar`, `github: edit ${URL} aji.html "<p>Ají" -m "Agrega el ají" --rama aji --autor luis`]);
  // Sin PR todavía no hay ejecución: el check se espera
  r = t(r, [`github: pr ${URL} aji "Agrega el ají" --autor luis`]);
  let m = ejecutar(r, `github: merge ${URL} 1`);
  assert.ok(m.error);
  assert.match(m.salida, /Required status check "probar" is failing/);
  const checks = ejecutar(r, 'gh pr checks 1');
  assert.match(checks.salida, /1 failing, 0 successful/);
  assert.match(checks.salida, /X {2}CI\/probar \(pull_request\) {2}\[required\]|X {2}.*probar \(pull_request\) {2}\[required\]/);
  r = t(r, [`github: edit ${URL} aji.html "<p>Ají</p>" -m "Cierra el párrafo" --rama aji --autor luis`]);
  m = ejecutar(r, `github: merge ${URL} 1 --squash`);
  assert.ok(!m.error, m.salida);
  // Con un filtro que no deja correr el workflow, el check queda esperando
  let s = conWorkflow(yml.replace('on: pull_request', "on:\n  pull_request:\n    paths: ['**.css']"));
  s = t(s, [`github: protect ${URL} main --check probar`, `github: edit ${URL} README.md "# Hola" -m "README" --rama readme --autor luis`, `github: pr ${URL} readme "README" --autor luis`]);
  assert.match(ejecutar(s, `github: merge ${URL} 1`).salida, /"probar" is expected/);
  assert.match(ejecutar(s, 'gh pr checks 1').salida, /Expected — Waiting for status to be reported/);
});
