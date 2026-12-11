import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerAccion, leerWorkflow } from './actions.ts';
import { ejecutarTodo, ejecutar, repoVacio, type Repo } from './motor.ts';

const URL = 'https://github.com/ana/recetario.git';
const CLAVE = 'https://github.com/ana/recetario';
const t = (repo: Repo, lineas: string[]) => ejecutarTodo(repo, lineas).repo;
const srv = (r: Repo) => r.servidor![CLAVE];
const ultima = (r: Repo) => srv(r).ejecuciones!.at(-1)!;
const logDe = (r: Repo) => ultima(r).jobs.flatMap((j) => j.pasos.flatMap((p) => p.log)).join('\n');
const PKG = JSON.stringify({ name: 'recetario', version: '1.0.0', scripts: { build: 'mkdir -p dist && cp *.html dist/' } });
const subido = () => t(repoVacio(), [
  `github: new ${URL}`, 'git init', 'echo "<p>Recetario</p>" > index.html', 'echo "<p>Ceviche</p>" > ceviche.html', `echo '${PKG}' > package.json`,
  'git add .', 'git commit -m "Primera versión"', `git remote add origin ${URL}`, 'git push -u origin main',
]);
const con = (r: Repo, archivo: string, yml: string, mensaje = 'Workflow') => t(r, [`editor: ${archivo}\n${yml}`, 'git add .', `git commit -m "${mensaje}"`, 'git push']);

const PAGES = `name: Publicar
on:
  push:
    branches: [main]
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm run build
      - uses: actions/upload-pages-artifact@v5
        with:
          path: dist/
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5`;

test('GitHub Pages: sin activar Pages falla; con Pages, publica dist y registra el despliegue', () => {
  let r = con(subido(), '.github/workflows/publicar.yml', PAGES);
  assert.equal(ultima(r).estado, 'falla');
  assert.match(logDe(r), /Ensure GitHub Pages has been enabled: https:\/\/github.com\/ana\/recetario\/settings\/pages/);
  r = t(r, [`github: pages ${URL}`, `github: rerun ${URL}`]);
  assert.equal(ultima(r).estado, 'ok');
  const d = srv(r).despliegues!.at(-1)!;
  assert.equal(d.entorno, 'github-pages');
  assert.equal(d.url, 'https://ana.github.io/recetario/');
  assert.equal(d.estado, 'activo');
  assert.deepEqual(srv(r).pages!.sitio!.archivos, ['ceviche.html', 'index.html']);
});

test('GitHub Pages: sin environment o sin id-token, deploy-pages avisa', () => {
  const sinEnt = PAGES.replace(/    environment:\n      name: github-pages\n      url: .*\n/, '');
  let r = t(subido(), [`github: pages ${URL}`]);
  r = con(r, '.github/workflows/publicar.yml', sinEnt);
  assert.match(logDe(r), /Missing environment/);
  r = con(t(subido(), [`github: pages ${URL}`]), '.github/workflows/publicar.yml', PAGES.replace('  id-token: write\n', ''));
  assert.match(logDe(r), /Ensure GITHUB_TOKEN has permission "id-token: write"/);
});

test('upload-pages-artifact: por defecto sube _site/ y deja afuera los archivos ocultos', () => {
  const yml = PAGES.replace('      - run: npm run build\n', '      - run: mkdir -p _site && cp index.html _site/ && echo x > _site/.nojekyll\n').replace('        with:\n          path: dist/\n', '');
  const r = con(t(subido(), [`github: pages ${URL}`]), '.github/workflows/publicar.yml', yml);
  assert.equal(ultima(r).estado, 'ok');
  assert.deepEqual(srv(r).pages!.sitio!.archivos, ['index.html']);
});

test('environment: solo main puede desplegar en github-pages', () => {
  const yml = PAGES.replace('    branches: [main]', '    branches: [main, prueba]');
  let r = con(t(subido(), [`github: pages ${URL}`]), '.github/workflows/publicar.yml', yml);
  r = t(r, ['git switch -c prueba', 'git push -u origin prueba']);
  const deploy = ultima(r).jobs.find((j) => j.id === 'deploy')!;
  assert.equal(deploy.estado, 'falla');
  assert.match(deploy.pasos[0].log.join('\n'), /Branch "prueba" is not allowed to deploy to github-pages/);
});

const PROD = `name: Producción
on:
  push:
    branches: [main]
jobs:
  probar:
    runs-on: ubuntu-latest
    steps:
      - run: echo probando
  publicar:
    needs: probar
    runs-on: ubuntu-latest
    environment: produccion
    steps:
      - run: echo "clave \${{ secrets.CLAVE }}"
  avisar:
    needs: publicar
    runs-on: ubuntu-latest
    steps:
      - run: echo listo`;

test('environment con revisores: la ejecución espera, approve la sigue y reject la termina', () => {
  let r = t(subido(), [`github: environment ${URL} produccion --revisor ana --secret CLAVE=s3creta`]);
  r = con(r, '.github/workflows/prod.yml', PROD);
  const e = ultima(r);
  assert.equal(e.estado, 'esperando');
  assert.deepEqual(e.jobs.map((j) => j.estado), ['ok', 'esperando', 'pendiente']);
  assert.match(ejecutar(r, 'gh run list').salida, /\*  Workflow  Producción/);
  assert.equal(ejecutar(r, `github: approve ${URL} --por luis`).error, true);
  const ap = t(r, [`github: approve ${URL}`]);
  assert.deepEqual(ultima(ap).jobs.map((j) => j.estado), ['ok', 'ok', 'ok']);
  assert.equal(ultima(ap).estado, 'ok');
  assert.match(logDe(ap), /clave \*\*\*/);
  assert.equal(srv(ap).despliegues!.at(-1)!.entorno, 'produccion');
  const re = t(r, [`github: reject ${URL}`]);
  assert.deepEqual(ultima(re).jobs.map((j) => j.estado), ['ok', 'falla', 'saltado']);
  assert.equal(ultima(re).estado, 'falla');
});

const RELEASE = `name: Release
on:
  push:
    tags: ['v*']
permissions:
  contents: write
jobs:
  publicar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: gh release create "$GITHUB_REF_NAME" --generate-notes
        env:
          GH_TOKEN: \${{ github.token }}`;

test('push de una etiqueta: dispara on.push.tags (no los push a ramas) y crea la release', () => {
  let r = con(subido(), '.github/workflows/release.yml', RELEASE);
  assert.equal(srv(r).ejecuciones?.length ?? 0, 0);
  r = t(r, ['git tag v1.0.0', 'git push origin v1.0.0']);
  assert.equal(ultima(r).tag, true);
  assert.equal(ultima(r).rama, 'v1.0.0');
  assert.equal(ultima(r).estado, 'ok');
  assert.equal(srv(r).releases!.at(-1)!.tag, 'v1.0.0');
  // Una etiqueta que no encaja con v*: no corre
  const antes = srv(r).ejecuciones!.length;
  r = t(r, ['git tag prueba', 'git push origin prueba']);
  assert.equal(srv(r).ejecuciones!.length, antes);
  // Con solo branches, una etiqueta no lo dispara
  assert.equal(leerWorkflow('on:\n  push:\n    tags: [v*]\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo').problemas.length, 0);
});

const CF = `name: Cloudflare
on:
  push:
permissions:
  contents: read
  deployments: write
jobs:
  publicar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm run build
      - uses: cloudflare/wrangler-action@v4
        with:
          apiToken: \${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: \${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy dist --project-name=recetario
          gitHubToken: \${{ secrets.GITHUB_TOKEN }}`;

test('wrangler-action: sin token falla; con token publica en producción (main) o en una vista previa', () => {
  let r = con(subido(), '.github/workflows/cf.yml', CF);
  assert.match(logDe(r), /necessary to set a CLOUDFLARE_API_TOKEN/);
  r = t(r, [`github: secret ${URL} CLOUDFLARE_API_TOKEN "tok"`, `github: secret ${URL} CLOUDFLARE_ACCOUNT_ID "cuenta"`, `github: rerun ${URL}`]);
  assert.equal(ultima(r).estado, 'ok');
  assert.match(logDe(r), /Deployment complete! Take a peek over at https:\/\/\w{8}\.recetario\.pages\.dev/);
  assert.equal(srv(r).despliegues!.at(-1)!.entorno, 'production');
  r = t(r, ['git switch -c lomo', 'echo "<p>Lomo</p>" > lomo.html', 'git add .', 'git commit -m "Lomo"', 'git push -u origin lomo']);
  assert.match(logDe(r), /Deployment alias URL: https:\/\/lomo\.recetario\.pages\.dev/);
  assert.equal(srv(r).despliegues!.at(-1)!.entorno, 'preview');
});

const ACCION = `name: Preparar
description: Instala Node y las dependencias
inputs:
  node:
    description: Versión de Node
    default: '22'
outputs:
  version:
    value: \${{ steps.v.outputs.version }}
runs:
  using: composite
  steps:
    - run: echo "Node \${{ inputs.node }}"
      shell: bash
    - id: v
      run: echo "version=\${{ inputs.node }}" >> "$GITHUB_OUTPUT"
      shell: bash`;

test('acción composite propia: inputs, outputs y el error si falta el checkout o el shell', () => {
  assert.match(leerAccion(ACCION.replace('      shell: bash\n    - id', '    - id')).problemas[0].mensaje, /shell/);
  const yml = (checkout: boolean) => `on: push\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n${checkout ? '      - uses: actions/checkout@v5\n' : ''}      - id: prep\n        uses: ./.github/actions/preparar\n        with:\n          node: 24\n      - run: echo "usó \${{ steps.prep.outputs.version }}"`;
  let r = t(subido(), [`editor: .github/actions/preparar/action.yml\n${ACCION}`]);
  r = con(r, '.github/workflows/ci.yml', yml(false));
  assert.match(logDe(r), /Did you forget to run actions\/checkout/);
  r = con(r, '.github/workflows/ci.yml', yml(true), 'Con checkout');
  assert.equal(ultima(r).estado, 'ok');
  assert.match(logDe(r), /Node 24/);
  assert.match(logDe(r), /usó 24/);
});

const REUSABLE = `name: Revisar
on:
  workflow_call:
    inputs:
      carpeta:
        type: string
        default: .
    outputs:
      resultado:
        value: \${{ jobs.revisar.outputs.r }}
jobs:
  revisar:
    runs-on: ubuntu-latest
    outputs:
      r: \${{ steps.x.outputs.r }}
    steps:
      - id: x
        run: echo "r=revisé \${{ inputs.carpeta }}" >> "$GITHUB_OUTPUT"`;

test('workflow reutilizable: corre como «llamador / llamado», con inputs y outputs', () => {
  const llamador = `name: CI\non: push\njobs:\n  html:\n    uses: ./.github/workflows/revisar.yml\n    with:\n      carpeta: dist\n  avisar:\n    needs: html\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo "\${{ needs.html.outputs.resultado }}"`;
  let r = t(subido(), [`editor: .github/workflows/revisar.yml\n${REUSABLE}`]);
  r = con(r, '.github/workflows/ci.yml', llamador);
  const e = srv(r).ejecuciones!.filter((x) => x.archivo.endsWith('ci.yml')).at(-1)!;
  assert.equal(e.estado, 'ok');
  assert.deepEqual(e.jobs.map((j) => j.nombre), ['html / revisar', 'avisar']);
  assert.match(e.jobs[1].pasos.flatMap((p) => p.log).join('\n'), /revisé dist/);
  // Sin workflow_call: el archivo es inválido
  r = con(r, '.github/workflows/revisar.yml', REUSABLE.replace('workflow_call', 'workflow_dispatch').replace(/    outputs:\n      resultado:\n        value: .*\n/, ''), 'Rompe');
  const e2 = srv(r).ejecuciones!.filter((x) => x.archivo.endsWith('ci.yml')).at(-1)!;
  assert.match(e2.error ?? '', /missing a `on.workflow_call` trigger/);
  assert.match(leerWorkflow('on: push\njobs:\n  a:\n    uses: ./.github/workflows/x.yml\n    runs-on: ubuntu-latest').problemas[0].mensaje, /no lleva «runs-on»/);
});
