// Punto de partida y piezas comunes de la línea Actions: el recetario de Ana en GitHub, con o sin
// package.json, y los workflows que se repiten de lección en lección. Los YAML van aquí (y no dentro
// del MDX) porque MDX le quita la sangría a los textos escritos dentro de una etiqueta.

export const URL = 'https://github.com/ana/recetario.git';

export const PKG = JSON.stringify({
  name: 'recetario', version: '1.2.0', private: true,
  scripts: { test: 'html-validate *.html', build: 'mkdir -p dist && cp *.html dist/' },
  engines: { node: '>=20' },
  devDependencies: { 'html-validate': '^11.28.0' },
});
export const LOCK = JSON.stringify({ name: 'recetario', version: '1.2.0', lockfileVersion: 3 });

/** El recetario en GitHub: tres recetas y un README */
export const recetario = [
  `github: new ${URL}`,
  'git init',
  'echo "<p>Recetario de Ana</p>" > index.html',
  'echo "<p>Ceviche</p>" > ceviche.html',
  'echo "<p>Causa limeña</p>" > causa.html',
  'echo "# Recetario" > README.md',
  'git add .',
  'git commit -m "Primera versión del recetario"',
  `git remote add origin ${URL}`,
  'git push -u origin main',
];

/** El recetario con package.json: npm test revisa el HTML y npm run build arma dist/ */
export const conNpm = [
  ...recetario,
  `echo '${PKG}' > package.json`,
  `echo '${LOCK}' > package-lock.json`,
  'echo "engine-strict=true" > .npmrc',
  'git add .',
  'git commit -m "Agrega package.json con html-validate"',
  'git push',
];

/** Sube un workflow (en la preparación de un andén o una misión) */
export const subirWorkflow = (ruta: string, yml: string, mensaje = 'Agrega el workflow') => [
  `editor: .github/workflows/${ruta}\n${yml}`, `git add .github`, `git commit -m "${mensaje}"`, 'git push',
];

export const REVISAR = `name: Revisar HTML
on:
  push:
    branches: [main]

jobs:
  validar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npx html-validate *.html`;

export const CI_NPM = `name: CI
on: [push, pull_request]

jobs:
  probar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 22
      - run: npm ci
      - run: npm test`;

/** Anatomía: dos jobs en paralelo y uno que espera a los dos */
export const ANATOMIA = `name: Revisar el recetario

on:
  push:
    branches: [main]

jobs:
  validar:
    name: Validar HTML
    runs-on: ubuntu-latest
    steps:
      - name: Traer el código
        uses: actions/checkout@v5
      - name: Revisar el HTML
        run: npx html-validate *.html

  contar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - name: Listar las recetas
        run: |
          echo "Recetas en el repositorio:"
          ls

  avisar:
    needs: [validar, contar]
    runs-on: ubuntu-latest
    steps:
      - run: echo "Todo en orden"`;

/** Misión de anatomía: un workflow con errores de escritura y sangría */
export const ANATOMIA_ROTO = `name: Revisar el recetario
on:
  push:
    branches: [main]

jobs:
  validar:
    run-on: ubuntu-latest
    step:
      - uses: actions/checkout@v5
      - run: npx html-validate *.html
  avisar:
    needs: validar
    runs-on: ubuntu-lastest
    steps:
    - run: echo "Todo en orden"
`;

export const ANATOMIA_ARREGLADO = `name: Revisar el recetario
on:
  push:
    branches: [main]

jobs:
  validar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npx html-validate *.html
  avisar:
    needs: validar
    runs-on: ubuntu-latest
    steps:
      - run: echo "Todo en orden"`;

export const SHA_CHECKOUT = '08c6903cd8c0fde910a37f88322edcfb5dd907a8';
export const SHA_SETUP_NODE = 'a0853c24544627f65ddf259abe73b1d18a591444';

/** CI con una versión que no existe */
export const CI_V9 = CI_NPM.replace('actions/setup-node@v5', 'actions/setup-node@v9');

/** CI con las acciones fijadas por SHA */
export const CI_SHA = CI_NPM
  .replace('actions/checkout@v5', `actions/checkout@${SHA_CHECKOUT} # v5.0.0`)
  .replace('actions/setup-node@v5', `actions/setup-node@${SHA_SETUP_NODE} # v5.0.0`);

/** Reto 16: un workflow casi vacío para escribir desde cero */
export const RETO16_INICIO = `name: CI

# Corre con cada push y con cada pull request.
# Un job «probar» en ubuntu-latest: traer el código,
# instalar Node 22, npm ci y npm test.
`;

export const RETO16_SOLUCION = CI_NPM;

/** Reto 16: falta el checkout en un job */
export const RETO16_SIN_CHECKOUT = `name: Publicar
on:
  push:
    branches: [main]

jobs:
  validar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-node@v5
        with:
          node-version: 22
      - run: npm ci
      - run: npm test
  publicar:
    needs: validar
    runs-on: ubuntu-latest
    steps:
      - run: echo "Publicando el recetario"
`;
export const RETO16_CON_CHECKOUT = RETO16_SIN_CHECKOUT.replace("    steps:\n      - uses: actions/setup-node@v5", "    steps:\n      - uses: actions/checkout@v5\n      - uses: actions/setup-node@v5");

// ---------- Sección 17 ----------

/** Un workflow con los cuatro eventos más usados */
export const EVENTOS = `name: Revisar recetas
on:
  push:
    branches: [main]
  pull_request:
  schedule:
    - cron: '0 11 * * 1'
  workflow_dispatch:

jobs:
  revisar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: echo "Evento \${{ github.event_name }}"
      - run: npx html-validate *.html`;

export const EVENTOS_INICIO = `name: Revisar recetas
on:
  push:
    branches: [main]

jobs:
  revisar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npx html-validate *.html
`;
export const EVENTOS_SOLUCION = `name: Revisar recetas
on:
  push:
    branches: [main]
  schedule:
    - cron: '0 11 * * 1'
  workflow_dispatch:
    inputs:
      motivo:
        description: Por qué lo corres a mano
        default: revisión

jobs:
  revisar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npx html-validate *.html`;

/** Filtros por ruta */
export const FILTROS = `name: Revisar HTML
on:
  push:
    branches: [main]
    paths:
      - '**.html'

jobs:
  validar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npx html-validate *.html`;
export const FILTROS_INICIO = `name: Revisar HTML
on:
  push:
    branches: [main]

jobs:
  validar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npx html-validate *.html
`;
export const FILTROS_SOLUCION = FILTROS;

/** Condiciones: publicar solo en main */
export const CONDICIONES = `name: CI
on: [push, pull_request]

jobs:
  probar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm test
  publicar:
    needs: probar
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - run: echo "Publicando \${{ github.sha }}"
  avisar:
    needs: probar
    if: failure()
    runs-on: ubuntu-latest
    steps:
      - run: echo "Las pruebas fallaron en \${{ github.ref_name }}"`;
export const CONDICIONES_INICIO = `name: CI
on: [push, pull_request]

jobs:
  probar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm test
  publicar:
    needs: probar
    runs-on: ubuntu-latest
    steps:
      - run: echo "Publicando \${{ github.sha }}"
`;
export const CONDICIONES_SOLUCION = `name: CI
on: [push, pull_request]

jobs:
  probar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm test
  publicar:
    needs: probar
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - run: echo "Publicando \${{ github.sha }}"`;

/** Matrices */
export const MATRIZ = `name: CI
on: push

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
export const MATRIZ_SIN_FAILFAST = MATRIZ.replace('    strategy:\n      matrix:', '    strategy:\n      fail-fast: false\n      matrix:');
export const MATRIZ_BUENA = MATRIZ.replace('node: [18, 20, 22]', 'node: [20, 22, 24]');
export const MATRIZ_INICIO = `name: CI
on: push

jobs:
  probar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 22
      - run: npm ci
      - run: npm test
`;

/** Concurrencia */
export const CONCURRENCIA_INICIO = `name: Publicar
on:
  push:
    branches: [main]

jobs:
  publicar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm run build
`;
export const CONCURRENCIA_SOLUCION = `name: Publicar
on:
  push:
    branches: [main]

concurrency:
  group: publicar-\${{ github.ref }}
  cancel-in-progress: false

jobs:
  publicar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm run build`;

/** Reto 17 */
export const RETO17_INICIO = `name: CI
on: push

jobs:
  probar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm test
  publicar:
    needs: probar
    runs-on: ubuntu-latest
    steps:
      - run: echo "Publicando"
`;
export const RETO17_SOLUCION = `name: CI
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
    paths:
      - '**.html'
  workflow_dispatch:

jobs:
  probar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm test
  publicar:
    needs: probar
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    steps:
      - run: echo "Publicando"`;
export const RETO17_MATRIZ_SOLUCION = `name: CI
on: push

jobs:
  probar:
    runs-on: \${{ matrix.os }}
    strategy:
      fail-fast: false
      matrix:
        os: [ubuntu-latest, windows-latest]
        node: [22, 24]
        exclude:
          - os: windows-latest
            node: 22
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: \${{ matrix.node }}
      - run: npm ci
      - run: npm test`;

// ---------- Sección 18 ----------

export const CONTEXTOS = `name: Contextos
on: [push, pull_request]

env:
  SITIO: Recetario de Ana

jobs:
  mostrar:
    runs-on: ubuntu-latest
    env:
      PLATO: ceviche
    steps:
      - run: echo "Evento \${{ github.event_name }} en \${{ github.ref_name }}, por \${{ github.actor }}"
      - run: echo "$SITIO, plato del día $PLATO"
      - env:
          PLATO: causa
        run: echo "En este paso, el plato es $PLATO"
      - run: echo "POSTRE=suspiro" >> "$GITHUB_ENV"
      - run: echo "Y de postre, $POSTRE"`;

export const CONTEXTOS_INICIO = `name: Publicar
on: push

jobs:
  publicar:
    runs-on: ubuntu-latest
    steps:
      - run: echo "Publicando el recetario"
`;
export const CONTEXTOS_SOLUCION = `name: Publicar
on: push

jobs:
  publicar:
    runs-on: ubuntu-latest
    env:
      PLATO: ceviche
    steps:
      - run: echo "Publicado por \${{ github.actor }} en \${{ github.ref_name }}"
      - run: echo "Plato del día: $PLATO"`;

export const AVISAR = `name: Avisar
on: [push, workflow_dispatch]

jobs:
  avisar:
    runs-on: ubuntu-latest
    steps:
      - name: Revisar la configuración
        env:
          API_KEY: \${{ secrets.API_KEY }}
        run: test -n "$API_KEY" || { echo "::error::Falta el secret API_KEY"; exit 1; }
      - name: Avisar a los suscriptores
        env:
          API_KEY: \${{ secrets.API_KEY }}
        run: echo "Aviso a \${{ vars.CIUDAD }} con la clave $API_KEY"`;

export const ISSUE_MENSUAL = `name: Revisión mensual
on:
  schedule:
    - cron: '0 12 1 * *'
  workflow_dispatch:

jobs:
  abrir-issue:
    runs-on: ubuntu-latest
    steps:
      - run: gh issue create --title "Revisar las recetas del mes" --body "¿Algún enlace roto?"
        env:
          GH_TOKEN: \${{ github.token }}
          GH_REPO: \${{ github.repository }}`;
export const ISSUE_MENSUAL_OK = ISSUE_MENSUAL.replace('jobs:\n  abrir-issue:\n    runs-on: ubuntu-latest', 'permissions:\n  contents: read\n\njobs:\n  abrir-issue:\n    runs-on: ubuntu-latest\n    permissions:\n      issues: write');

export const ARTEFACTOS = `name: Publicar
on: push

jobs:
  construir:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build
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
      - run: echo "Publicando el sitio"`;
export const ARTEFACTOS_INICIO = `name: Publicar
on: push

jobs:
  construir:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm run build
      # Sube la carpeta dist como un artefacto llamado «sitio»

  publicar:
    needs: construir
    runs-on: ubuntu-latest
    steps:
      # Baja el artefacto «sitio»
      - run: ls
`;
export const ARTEFACTOS_SOLUCION = `name: Publicar
on: push

jobs:
  construir:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm run build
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
      - run: ls`;

export const SALIDAS = `name: Publicar
on: push

jobs:
  version:
    runs-on: ubuntu-latest
    outputs:
      numero: \${{ steps.leer.outputs.numero }}
    steps:
      - uses: actions/checkout@v5
      - id: leer
        run: echo "numero=$(node -p "require('./package.json').version")" >> "$GITHUB_OUTPUT"

  publicar:
    needs: version
    runs-on: ubuntu-latest
    steps:
      - run: echo "Publicando la versión \${{ needs.version.outputs.numero }}"`;
export const SALIDAS_INICIO = `name: Publicar
on: push

jobs:
  version:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - id: leer
        run: echo "numero=$(node -p "require('./package.json').version")" >> "$GITHUB_OUTPUT"

  publicar:
    needs: version
    runs-on: ubuntu-latest
    steps:
      - run: echo "Publicando la versión ???"
`;
export const SALIDAS_SOLUCION = SALIDAS;

/** Reto 18: una release con la versión del package.json */
export const RETO18_INICIO = `name: Release
on: workflow_dispatch

jobs:
  version:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: node -p "require('./package.json').version"

  publicar:
    needs: version
    runs-on: ubuntu-latest
    steps:
      - run: gh release create v1.0.0 --title "Recetario"
`;
export const RETO18_SOLUCION = `name: Release
on: workflow_dispatch

jobs:
  version:
    runs-on: ubuntu-latest
    outputs:
      numero: \${{ steps.leer.outputs.numero }}
    steps:
      - uses: actions/checkout@v5
      - id: leer
        run: echo "numero=$(node -p "require('./package.json').version")" >> "$GITHUB_OUTPUT"

  publicar:
    needs: version
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - run: gh release create v\${{ needs.version.outputs.numero }} --title "Recetario \${{ needs.version.outputs.numero }}"
        env:
          GH_TOKEN: \${{ github.token }}
          GH_REPO: \${{ github.repository }}`;

// ---------- Sección 19 ----------

/** package.json con dos revisiones: lint (html-validate) y test (linkinator, enlaces rotos) */
export const PKG_CI = JSON.stringify({
  name: 'recetario', version: '1.2.0', private: true,
  scripts: { lint: 'html-validate *.html', test: 'linkinator . --recurse', build: 'mkdir -p dist && cp *.html dist/' },
  devDependencies: { 'html-validate': '^11.28.0', linkinator: '^8.1.0' },
});
const LOCK_CI = JSON.stringify({ name: 'recetario', version: '1.2.0', lockfileVersion: 3 });
const LISTA = (extra = '') => `<h1>Recetario de Ana</h1> <ul><li><a href="ceviche.html">Ceviche</a></li><li><a href="causa.html">Causa limeña</a></li>${extra}</ul>`;
export const INDEX_CI = LISTA();

/** El recetario con enlaces entre páginas, lint y test */
export const conCi = [
  `github: new ${URL}`,
  'git init',
  `echo '${INDEX_CI}' > index.html`,
  'echo "<h1>Ceviche</h1>" > ceviche.html',
  'echo "<h1>Causa limeña</h1>" > causa.html',
  'echo "# Recetario" > README.md',
  `echo '${PKG_CI}' > package.json`,
  `echo '${LOCK_CI}' > package-lock.json`,
  'git add .',
  'git commit -m "Primera versión del recetario"',
  `git remote add origin ${URL}`,
  'git push -u origin main',
];

/** Luis abre un PR con una receta nueva… y un enlace que no apunta a ella */
export const LUIS_ENLACE_ROTO = [
  `github: edit ${URL} lomo.html "<h1>Lomo saltado</h1>" -m "Agrega el lomo saltado" --rama lomo --autor luis`,
  `github: edit ${URL} index.html '${LISTA('<li><a href="lomo-saltado.html">Lomo saltado</a></li>')}' -m "Enlaza el lomo saltado" --rama lomo --autor luis`,
  `github: pr ${URL} lomo "Agrega el lomo saltado" --autor luis`,
];
/** Luis corrige el enlace en su rama */
export const LUIS_CORRIGE = `github: edit ${URL} index.html '${LISTA('<li><a href="lomo.html">Lomo saltado</a></li>')}' -m "Corrige el enlace al lomo" --rama lomo --autor luis`;

export const CI = `name: CI
on:
  pull_request:
  push:
    branches: [main]

jobs:
  revisar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - name: Revisar el HTML
        run: npm run lint
      - name: Buscar enlaces rotos
        run: npm test`;

export const CI_INICIO = `name: CI
on:
  push:
    branches: [main]

jobs:
  revisar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - name: Revisar el HTML
        run: npm run lint
`;

/** Reto 19: dos jobs en paralelo, cada uno su propio check */
export const RETO19_INICIO = CI_INICIO;
export const RETO19_SOLUCION = `name: CI
on:
  pull_request:
  push:
    branches: [main]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm run lint

  enlaces:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm test`;

// ---------- Sección 20 ----------

/** El recetario con CI y GitHub Pages activado (Settings → Pages → Source: GitHub Actions) */
export const conPages = [...conCi, `github: pages ${URL}`];

/** Publicar en GitHub Pages: un job arma el sitio y lo sube; otro lo despliega */
export const PAGES = `name: Publicar
on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - name: Armar el sitio
        run: mkdir -p dist && cp *.html dist/
      - uses: actions/configure-pages@v6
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

/** La misión de Pages: el build ya está; faltan los permisos y el job que despliega */
export const PAGES_INICIO = `name: Publicar
on:
  push:
    branches: [main]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - name: Armar el sitio
        run: mkdir -p dist && cp *.html dist/
      - uses: actions/configure-pages@v6
      - uses: actions/upload-pages-artifact@v5
        with:
          path: dist/
`;

/** Luis agrega el lomo saltado (con el enlace bien) y Ana fusiona: main cambia */
export const LUIS_LOMO = [
  `github: edit ${URL} lomo.html "<h1>Lomo saltado</h1>" -m "Agrega el lomo saltado" --rama lomo --autor luis`,
  `github: edit ${URL} index.html '${LISTA('<li><a href="lomo.html">Lomo saltado</a></li>')}' -m "Enlaza el lomo saltado" --rama lomo --autor luis`,
  `github: pr ${URL} lomo "Agrega el lomo saltado" --autor luis`,
];
export const FUSIONAR_1 = `github: merge ${URL} 1 --squash`;

/** Cloudflare Pages desde Actions: el CI revisa y, si pasa, wrangler publica */
export const conCloudflare = [
  ...conCi,
  `github: secret ${URL} CLOUDFLARE_API_TOKEN "cf-token-de-ejemplo"`,
  `github: secret ${URL} CLOUDFLARE_ACCOUNT_ID "0a1b2c3d4e5f"`,
];
export const CLOUDFLARE = `name: Cloudflare
on:
  pull_request:
  push:
    branches: [main]

jobs:
  revisar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm run lint
      - run: npm test

  publicar:
    needs: revisar
    runs-on: ubuntu-latest
    permissions:
      contents: read
      deployments: write
    steps:
      - uses: actions/checkout@v5
      - name: Armar el sitio
        run: mkdir -p dist && cp *.html dist/
      - uses: cloudflare/wrangler-action@v4
        with:
          apiToken: \${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: \${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy dist --project-name=recetario
          gitHubToken: \${{ secrets.GITHUB_TOKEN }}`;
export const CLOUDFLARE_INICIO = `name: Cloudflare
on:
  pull_request:
  push:
    branches: [main]

jobs:
  revisar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm run lint
      - run: npm test

  publicar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - name: Armar el sitio
        run: mkdir -p dist && cp *.html dist/
`;

/** Environments: producción pide la aprobación de Ana y guarda su propio token */
export const conProduccion = [
  ...conCi,
  `github: environment ${URL} produccion --revisor ana --rama main --secret CLOUDFLARE_API_TOKEN=cf-token-de-produccion`,
  `github: secret ${URL} CLOUDFLARE_ACCOUNT_ID "0a1b2c3d4e5f"`,
];
export const PRODUCCION = `name: Producción
on:
  push:
    branches: [main]

jobs:
  revisar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm run lint
      - run: npm test

  publicar:
    needs: revisar
    runs-on: ubuntu-latest
    environment:
      name: produccion
      url: \${{ steps.cf.outputs.deployment-url }}
    steps:
      - uses: actions/checkout@v5
      - name: Armar el sitio
        run: mkdir -p dist && cp *.html dist/
      - id: cf
        uses: cloudflare/wrangler-action@v4
        with:
          apiToken: \${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: \${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy dist --project-name=recetario`;
export const PRODUCCION_INICIO = PRODUCCION.replace(`    environment:
      name: produccion
      url: \${{ steps.cf.outputs.deployment-url }}
`, '') + '\n';
export const APROBAR = `github: approve ${URL}`;
export const RECHAZAR = `github: reject ${URL}`;

/** Releases automáticas: al subir una etiqueta v*, GitHub crea la release con sus notas */
export const RELEASE = `name: Release
on:
  push:
    tags: ['v*']

permissions:
  contents: write

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - name: Crear la release
        run: gh release create "$GITHUB_REF_NAME" --generate-notes
        env:
          GH_TOKEN: \${{ github.token }}`;
export const RELEASE_INICIO = `name: Release
on:
  push:
    branches: [main]

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
`;
/** El recetario con una release anterior (v1.2.0) y un PR de Luis fusionado después */
export const conReleaseAnterior = [
  ...conCi,
  `github: release ${URL} v1.2.0 "v1.2.0"`,
  ...LUIS_LOMO,
  FUSIONAR_1,
  'git pull',
];
export const ETIQUETAR = ['git tag v1.3.0', 'git push origin v1.3.0'];

/** Reto 20: revisar en cada PR y publicar en Pages solo lo que llega a main, si pasó la revisión */
export const RETO20_INICIO = CI;
export const RETO20_SOLUCION = `name: CI
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  revisar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci
      - run: npm run lint
      - run: npm test

  build:
    needs: revisar
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: mkdir -p dist && cp *.html dist/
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

// ---------- Sección 21 ----------

/** El CI con dos jobs que repiten la misma preparación */
export const CI_REPETIDO = `name: CI
on:
  pull_request:
  push:
    branches: [main]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run lint

  enlaces:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm test`;

/** Una acción composite propia: prepara Node y las dependencias */
export const ACCION_PREPARAR = `name: Preparar el recetario
description: Instala Node y las dependencias del recetario
inputs:
  node-version:
    description: La versión de Node
    default: '22'
runs:
  using: composite
  steps:
    - uses: actions/setup-node@v5
      with:
        node-version: \${{ inputs.node-version }}
        cache: npm
    - run: npm ci
      shell: bash`;
export const ACCION_INICIO = `name: Preparar el recetario
description: Instala Node y las dependencias del recetario
inputs:
  node-version:
    description: La versión de Node
    default: '22'
`;

/** El CI que usa la acción propia */
export const CI_CON_ACCION = `name: CI
on:
  pull_request:
  push:
    branches: [main]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: ./.github/actions/preparar
      - run: npm run lint

  enlaces:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: ./.github/actions/preparar
        with:
          node-version: 24
      - run: npm test`;

/** Un workflow reutilizable: la revisión completa, para llamarla desde otros workflows */
export const REVISAR_REUTILIZABLE = `name: Revisar
on:
  workflow_call:
    inputs:
      node-version:
        type: string
        default: '22'

jobs:
  revisar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: \${{ inputs.node-version }}
      - run: npm ci
      - run: npm run lint
      - run: npm test`;
export const CI_LLAMA = `name: CI
on:
  pull_request:
  push:
    branches: [main]

jobs:
  ci:
    uses: ./.github/workflows/revisar.yml
    with:
      node-version: '24'`;
/** Publicar también llama a la revisión antes de armar el sitio */
export const PUBLICAR_LLAMA = `name: Publicar
on:
  push:
    branches: [main]

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  revisar:
    uses: ./.github/workflows/revisar.yml

  build:
    needs: revisar
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: mkdir -p dist && cp *.html dist/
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
export const conReutilizable = [...conPages, ...subirWorkflow('revisar.yml', REVISAR_REUTILIZABLE, 'Agrega la revisión reutilizable')];

/** Reto 21: una acción propia y un workflow reutilizable que la usa */
export const RETO21_ACCION = `name: Armar el sitio
description: Copia las páginas a una carpeta lista para publicar
inputs:
  carpeta:
    description: Dónde dejar el sitio
    default: dist
outputs:
  carpeta:
    description: La carpeta con el sitio
    value: \${{ steps.armar.outputs.carpeta }}
runs:
  using: composite
  steps:
    - id: armar
      run: |
        mkdir -p \${{ inputs.carpeta }}
        cp *.html \${{ inputs.carpeta }}/
        echo "carpeta=\${{ inputs.carpeta }}" >> "$GITHUB_OUTPUT"
      shell: bash`;
export const RETO21_INICIO = `name: Armar el sitio
description: Copia las páginas a una carpeta lista para publicar
runs:
  using: composite
  steps:
    - run: echo "falta todo"
      shell: bash
`;
export const RETO21_PUBLICAR = `name: Publicar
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
      - id: sitio
        uses: ./.github/actions/armar-sitio
        with:
          carpeta: publico
      - uses: actions/upload-pages-artifact@v5
        with:
          path: \${{ steps.sitio.outputs.carpeta }}

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5`;
export const conReto21 = [...conPages, ...subirWorkflow('publicar.yml', RETO21_PUBLICAR, 'Publica con la acción armar-sitio')];
