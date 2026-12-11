// Escenarios: repositorios de verdad para practicar en tu terminal, cada uno con su ./comprobar.sh.
//
//   node herramientas/escenarios.mjs            arma los zips en dist/escenarios/<slug>.zip
//   node herramientas/escenarios.mjs probar     además, comprueba cada escenario: sin resolver debe fallar
//                                               y, tras ejecutar su solución, debe pasar
//
// Cada escenario vive en escenarios/<slug>/:
//   guion.mjs     export const datos = {...} (título, sección…) y export function armar(r): crea el repositorio
//                 con las ayudas de `r` (escribir, git…). Las fechas y el autor son fijos: los hashes no cambian.
//                 export function resolver(r) (opcional): una solución, para «probar».
//   comprobar.sh  el comprobador que usa el alumno (bash y git, nada más)
// El zip trae <slug>/recetario/ (el repositorio), <slug>/comprobar.sh y <slug>/LEEME.txt.
//
// Remotos: r.github() crea un «GitHub de práctica» (un repositorio bare en <slug>/github/recetario.git)
// y lo conecta como origin. r.bare('original', 'upstream') crea otro (por ejemplo, el original de un fork).
// r.otro('luis') clona un GitHub de práctica en otra carpeta, para que alguien más empuje commits; esa
// carpeta no va en el zip. r.regla('main') instala en recetario.git un hook pre-receive que imita un
// ruleset de GitHub: rechaza el push directo a main, con un mensaje como el de GitHub.
// Descargas: con datos.tipo = 'descarga' (sin comprobar.sh) el zip trae solo el repositorio y el LEEME.
//
// En tu GitHub: con datos.modo = 'github' el escenario se resuelve en la cuenta del alumno. El zip trae
// además preparar.sh (crea el repositorio con gh y deja el problema listo), y comprobar.sh le pregunta a
// GitHub con gh. No se pueden probar sin internet: `node herramientas/escenarios.mjs vivo <slug>` los
// prepara en la cuenta con la que gh inició sesión, corre su resolver.sh, comprueba y borra el repositorio.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync, rmSync, mkdtempSync, chmodSync } from 'node:fs';
import { join, relative, sep, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { deflateRawSync, crc32 } from 'node:zlib';
import { spawnSync } from 'node:child_process';

const RAIZ = join(import.meta.dirname, '..');

/** El bash de Git: en Windows, el de Git for Windows (el «bash» del PATH puede ser el de WSL, que no
 *  tiene la sesión de gh ni entiende las rutas C:/…); en macOS y Linux, el del sistema */
const BASH = (() => {
  if (process.platform !== 'win32') return 'bash';
  const exec = spawnSync('git', ['--exec-path'], { encoding: 'utf8' }).stdout.trim(); // …/Git/mingw64/libexec/git-core
  const bash = join(exec, '..', '..', '..', 'bin', 'bash.exe');
  return existsSync(bash) ? bash : 'bash';
})();
const ESCENARIOS = join(RAIZ, 'escenarios');

/** Ayudas para el guion, sobre una carpeta: todo determinista */
function ayudas(dir, reloj = { t: Date.UTC(2026, 11, 7, 14, 0, 0) / 1000 } /* 7 de diciembre de 2026, 9:00 en Lima */) {
  let autor = { nombre: 'Ana García', correo: 'ana@ejemplo.com' };
  const base = dirname(dir);
  const git = (...args) => {
    reloj.t += 7 * 60;
    const fecha = `${reloj.t} -0500`;
    const r = spawnSync('git', ['-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main', ...args], {
      cwd: dir, encoding: 'utf8',
      env: {
        ...process.env, GIT_AUTHOR_NAME: autor.nombre, GIT_AUTHOR_EMAIL: autor.correo, GIT_AUTHOR_DATE: fecha,
        GIT_COMMITTER_NAME: autor.nombre, GIT_COMMITTER_EMAIL: autor.correo, GIT_COMMITTER_DATE: fecha,
        GIT_CONFIG_GLOBAL: join(base, 'sin-config-global'), GIT_CONFIG_NOSYSTEM: '1', GIT_EDITOR: 'true', LANG: 'C', LC_ALL: 'C',
      },
    });
    return { ok: r.status === 0, salida: (r.stdout + r.stderr).trim() };
  };
  const debe = (...args) => { const r = git(...args); if (!r.ok) throw new Error(`git ${args.join(' ')}: ${r.salida}`); return r.salida; };
  return {
    dir,
    /** git que debe funcionar */
    git: debe,
    /** Crea el «GitHub de práctica» (bare, en ../github/recetario.git), lo conecta como origin y sube main */
    github: () => {
      debe('init', '--bare', '-q', '../github/recetario.git');
      debe('remote', 'add', 'origin', '../github/recetario.git');
      debe('push', '-q', '-u', 'origin', 'main');
    },
    /** Otra persona clona el GitHub de práctica en ../_<nombre> (fuera del zip): sus ayudas, con el mismo reloj */
    otro: (nombre, repo = 'recetario') => {
      debe('clone', '-q', `../github/${repo}.git`, `../_${nombre}`);
      return ayudas(join(base, `_${nombre}`), reloj);
    },
    /** Otro GitHub de práctica (../github/<nombre>.git), conectado como <remoto>, con main subida */
    bare: (nombre, remoto) => {
      debe('init', '--bare', '-q', `../github/${nombre}.git`);
      debe('remote', 'add', remoto, `../github/${nombre}.git`);
      debe('push', '-q', '-u', remoto, 'main');
    },
    /** Un hook pre-receive en recetario.git que imita un ruleset: la rama solo cambia con un pull request */
    regla: (rama) => {
      const hook = join(base, 'github', 'recetario.git', 'hooks', 'pre-receive');
      writeFileSync(hook, `#!/usr/bin/env bash
# Imita un ruleset de GitHub: la rama ${rama} solo cambia con un pull request.
# (En GitHub de verdad esto se configura en Settings → Rules; aquí, con un hook del servidor.)
while read -r viejo nuevo ref; do
  if [ "$ref" = "refs/heads/${rama}" ]; then
    echo "error: GH013: Repository rule violations found for refs/heads/${rama}."
    echo "- Changes must be made through a pull request."
    echo "(Es una imitación del GitHub de práctica: en GitHub verías la misma regla.)"
    exit 1
  fi
done
exit 0
`);
      chmodSync(hook, 0o755);
    },
    /** git que puede fallar (por ejemplo, un merge con conflicto) */
    gitPuedeFallar: (...args) => git(...args),
    escribir: (ruta, texto) => { mkdirSync(dirname(join(dir, ruta)), { recursive: true }); writeFileSync(join(dir, ruta), texto.endsWith('\n') ? texto : texto + '\n'); },
    leer: (ruta) => readFileSync(join(dir, ruta), 'utf8'),
    borrar: (ruta) => rmSync(join(dir, ruta)),
    autor: (nombre, correo) => { autor = { nombre, correo }; },
  };
}

/** Todos los archivos de una carpeta (con /), sin los ejemplos de hooks de .git */
function archivos(dir) {
  const salida = [];
  const recorrer = (d) => {
    for (const nombre of readdirSync(d)) {
      const ruta = join(d, nombre);
      const rel = relative(dir, ruta).split(sep).join('/');
      // Sin los ejemplos de hooks ni la descripción, en .git o en un repositorio bare (github/recetario.git)
      if (/(^|\/)(\.git|[^/]+\.git)\/(hooks\/[^/]+\.sample|description)$/.test(rel)) continue;
      if (rel === 'sin-config-global' || rel.startsWith('_')) continue;
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else salida.push(rel);
    }
  };
  recorrer(dir);
  return salida.sort();
}

// Un zip mínimo: cada archivo comprimido con deflate y el directorio central. Con permisos de Unix,
// para que comprobar.sh salga ejecutable en macOS y Linux
function zip(entradas) {
  const partes = [];
  const central = [];
  let desplazamiento = 0;
  for (const { nombre, datos, ejecutable } of entradas) {
    const nombreB = Buffer.from(nombre, 'utf8');
    const comprimido = deflateRawSync(datos, { level: 9 });
    const crc = crc32(datos);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(0x5d874800, 10); // fecha fija: 7 de diciembre de 2026, 9:00 (formato de MS-DOS)
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comprimido.length, 18);
    local.writeUInt32LE(datos.length, 22);
    local.writeUInt16LE(nombreB.length, 26);
    partes.push(local, nombreB, comprimido);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE((3 << 8) | 20, 4); // hecho en Unix
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x0800, 8);
    c.writeUInt16LE(8, 10);
    c.writeUInt32LE(0x5d874800, 12);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(comprimido.length, 20);
    c.writeUInt32LE(datos.length, 24);
    c.writeUInt16LE(nombreB.length, 28);
    c.writeUInt32LE(((ejecutable ? 0o100755 : 0o100644) << 16) >>> 0, 38);
    c.writeUInt32LE(desplazamiento, 42);
    central.push(c, nombreB);
    desplazamiento += 30 + nombreB.length + comprimido.length;
  }
  const centralB = Buffer.concat(central);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(entradas.length, 8);
  fin.writeUInt16LE(entradas.length, 10);
  fin.writeUInt32LE(centralB.length, 12);
  fin.writeUInt32LE(desplazamiento, 16);
  return Buffer.concat([...partes, centralB, fin]);
}

const leemeDescarga = (slug, d) => `${d.titulo}
${'='.repeat(d.titulo.length)}

Descarga de domina.git · Sección ${d.seccion}: ${d.seccionTitulo}

${d.mision}
`;

const leeme = (slug, d) => `${d.titulo}
${'='.repeat(d.titulo.length)}

Escenario de domina.git · Sección ${d.seccion}: ${d.seccionTitulo}
https://domina-git.pages.dev/escenarios#${slug}

LA MISIÓN
${d.mision}

CÓMO SE USA
1. Abre una terminal (Git Bash en Windows) en esta carpeta.
2. Entra al repositorio:      cd recetario
3. Resuelve la misión con los comandos de Git que quieras.
4. Comprueba tu solución:     bash ../comprobar.sh

El comprobador solo mira tu repositorio: no cambia nada. Puedes ejecutarlo
las veces que quieras. Si te equivocas sin remedio, vuelve a descomprimir el zip.
${d.conGithub ? `
EL GITHUB DE PRÁCTICA
La carpeta github/ hace de GitHub: recetario.git es un repositorio «bare»
(sin carpeta de trabajo, como los que guarda GitHub) y es el origin de tu
recetario. Funciona sin internet y sin cuenta. No la abras ni la edites:
habla con ella solo con git push, git fetch y git pull, como con GitHub.
` : ''}`;

const leemeGithub = (slug, d) => `${d.titulo}
${'='.repeat(d.titulo.length)}

Escenario de domina.git · Sección ${d.seccion}: ${d.seccionTitulo}
https://domina-git.pages.dev/escenarios#${slug}

Este escenario se resuelve en TU cuenta de GitHub, de verdad. Necesitas
internet, una cuenta y la CLI de GitHub (gh) con la sesión iniciada
(gh auth status). El repositorio es público: en GitHub Actions, los
repositorios públicos no gastan minutos.

LA MISIÓN
${d.mision}

CÓMO SE USA
1. Abre una terminal (Git Bash en Windows) en esta carpeta.
2. Prepara el escenario:      bash preparar.sh
   Crea en tu cuenta el repositorio ${'domina-' + slug} y deja el problema listo.
3. Entra al repositorio:      cd recetario
4. Resuelve la misión con git, gh y la web de GitHub, como prefieras.
5. Comprueba tu solución:     bash ../comprobar.sh

El comprobador le pregunta a GitHub con gh: no cambia nada. Si un workflow
todavía está corriendo, te lo dice: espera con gh run watch y vuelve a
comprobar.

AL TERMINAR
Borra el repositorio para no llenar tu cuenta de pruebas:
  gh auth refresh -h github.com -s delete_repo     (una sola vez: da permiso para borrar)
  gh repo delete ${'domina-' + slug} --yes
O desde la web: Settings → Danger Zone → Delete this repository.
Para empezar de nuevo, bórralo y vuelve a descomprimir el zip.
`;

/** Arma el repositorio de un escenario en una carpeta temporal */
async function armar(slug) {
  const { datos, armar: guion, resolver } = await import(pathToFileURL(join(ESCENARIOS, slug, 'guion.mjs')).href);
  const base = mkdtempSync(join(tmpdir(), `escenario-${slug}-`));
  const repo = join(base, 'recetario');
  mkdirSync(repo);
  writeFileSync(join(base, 'sin-config-global'), '');
  const r = ayudas(repo);
  r.git('init', '-q');
  await guion(r);
  return { datos, base, repo, resolver, r };
}

async function zips() {
  const destino = join(RAIZ, 'dist', 'escenarios');
  mkdirSync(destino, { recursive: true });
  for (const slug of readdirSync(ESCENARIOS).filter((s) => existsSync(join(ESCENARIOS, s, 'guion.mjs')))) {
    const { datos, base } = await armar(slug);
    const entradas = archivos(base).map((a) => ({ nombre: `${slug}/${a}`, datos: readFileSync(join(base, a)), ejecutable: /\/hooks\/[^/]+$/.test(a) }));
    if (datos.tipo === 'descarga') entradas.push({ nombre: `${slug}/LEEME.txt`, datos: Buffer.from(leemeDescarga(slug, datos)) });
    else entradas.push(
      { nombre: `${slug}/comprobar.sh`, datos: readFileSync(join(ESCENARIOS, slug, 'comprobar.sh')), ejecutable: true },
      ...(datos.modo === 'github' ? [{ nombre: `${slug}/preparar.sh`, datos: readFileSync(join(ESCENARIOS, slug, 'preparar.sh')), ejecutable: true }] : []),
      { nombre: `${slug}/LEEME.txt`, datos: Buffer.from(datos.modo === 'github' ? leemeGithub(slug, datos) : leeme(slug, datos)) },
    );
    writeFileSync(join(destino, `${slug}.zip`), zip(entradas));
    rmSync(base, { recursive: true, force: true });
    console.log(`  ${slug}.zip (${entradas.length} archivos)`);
  }
}

/** Sin resolver, comprobar.sh debe fallar; con la solución, debe pasar */
async function probar() {
  let malos = 0;
  for (const slug of readdirSync(ESCENARIOS).filter((s) => existsSync(join(ESCENARIOS, s, 'guion.mjs')))) {
    const { datos, base, repo, resolver, r } = await armar(slug);
    if (datos.tipo === 'descarga' || datos.modo === 'github') {
      if (datos.modo === 'github') console.log(`· ${slug}: en tu GitHub (se prueba con «vivo ${slug}»)`);
      rmSync(base, { recursive: true, force: true }); continue;
    }
    const comprobar = () => spawnSync(BASH, [join(ESCENARIOS, slug, 'comprobar.sh').replace(/\\/g, '/')], { cwd: repo, encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: join(base, 'sin-config-global'), LANG: 'C.UTF-8' } });
    const antes = comprobar();
    if (!resolver) { console.log(`✘ ${slug}: falta resolver()`); malos++; continue; }
    await resolver(r);
    const despues = comprobar();
    const bien = antes.status !== 0 && despues.status === 0;
    if (!bien) malos++;
    console.log(`${bien ? '✔' : '✘'} ${slug}: sin resolver sale ${antes.status}, resuelto sale ${despues.status}`);
    if (!bien) console.log(despues.stdout + despues.stderr);
    rmSync(base, { recursive: true, force: true });
  }
  if (malos) process.exit(1);
}

/** Prueba en vivo un escenario «en tu GitHub», en la cuenta de gh: preparar, comprobar (debe fallar),
 *  resolver.sh, comprobar (debe pasar, esperando los workflows) y borrar el repositorio */
async function vivo(slug) {
  const { datos, base, repo } = await armar(slug);
  if (datos.modo !== 'github') throw new Error(`${slug} no es un escenario en tu GitHub`);
  const env = { ...process.env, LANG: 'C.UTF-8' };
  // Rutas con / para bash: con \ (las de Windows), algunos bash las leen como escapes
  const conBarras = (ruta) => ruta.replace(/\\/g, '/');
  const correr = (archivo, cwd) => spawnSync(BASH, [conBarras(archivo)], { cwd, encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] });
  let creado = false;
  const mostrar = (titulo, r) => console.log(`--- ${titulo} (sale ${r.status})\n${(r.stdout + r.stderr).trim()}`);
  const borrar = () => {
    const quien = spawnSync('gh', ['api', 'user', '-q', '.login'], { encoding: 'utf8' }).stdout.trim();
    const r = spawnSync('gh', ['repo', 'delete', `${quien}/domina-${slug}`, '--yes'], { encoding: 'utf8' });
    console.log(r.status === 0 ? `Borrado ${quien}/domina-${slug}` : `No pude borrar ${quien}/domina-${slug}: ${r.stderr.trim()}`);
  };
  try {
    for (const a of ['preparar.sh', 'comprobar.sh', 'resolver.sh']) writeFileSync(join(base, a), readFileSync(join(ESCENARIOS, slug, a)));
    const p = correr(join(base, 'preparar.sh'), base); mostrar('preparar', p);
    creado = /Creando /.test(p.stdout);
    if (p.status !== 0) return false;
    const antes = correr(join(base, 'comprobar.sh'), repo); mostrar('comprobar sin resolver', antes);
    const res = correr(join(base, 'resolver.sh'), repo); mostrar('resolver', res);
    let despues;
    for (let i = 0; i < 30; i++) {
      despues = correr(join(base, 'comprobar.sh'), repo);
      if (despues.status !== 3) break; // 3: un workflow todavía corre
      await new Promise((ok) => setTimeout(ok, 20000));
    }
    mostrar('comprobar resuelto', despues);
    const bien = antes.status !== 0 && despues.status === 0;
    console.log(`${bien ? '✔' : '✘'} ${slug}: sin resolver sale ${antes.status}, resuelto sale ${despues.status}`);
    return bien;
  } finally {
    if (creado && !process.argv.includes('--dejar')) borrar();
    rmSync(base, { recursive: true, force: true });
  }
}

if (process.argv[2] === 'probar') await probar();
else if (process.argv[2] === 'vivo') { if (!(await vivo(process.argv[3]))) process.exit(1); }
else await zips();
