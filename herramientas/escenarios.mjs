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
// y lo conecta como origin. r.otro('luis') clona ese GitHub en otra carpeta, para que alguien más
// empuje commits; esa carpeta no va en el zip.
// Descargas: con datos.tipo = 'descarga' (sin comprobar.sh) el zip trae solo el repositorio y el LEEME.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync, rmSync, mkdtempSync } from 'node:fs';
import { join, relative, sep, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { deflateRawSync, crc32 } from 'node:zlib';
import { spawnSync } from 'node:child_process';

const RAIZ = join(import.meta.dirname, '..');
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
    otro: (nombre) => {
      debe('clone', '-q', '../github/recetario.git', `../_${nombre}`);
      return ayudas(join(base, `_${nombre}`), reloj);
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
      if (/(^|\/)(\.git|[^/]+\.git)\/(hooks|description)$/.test(rel)) continue;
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
    const entradas = archivos(base).map((a) => ({ nombre: `${slug}/${a}`, datos: readFileSync(join(base, a)) }));
    if (datos.tipo === 'descarga') entradas.push({ nombre: `${slug}/LEEME.txt`, datos: Buffer.from(leemeDescarga(slug, datos)) });
    else entradas.push(
      { nombre: `${slug}/comprobar.sh`, datos: readFileSync(join(ESCENARIOS, slug, 'comprobar.sh')), ejecutable: true },
      { nombre: `${slug}/LEEME.txt`, datos: Buffer.from(leeme(slug, datos)) },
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
    if (datos.tipo === 'descarga') { rmSync(base, { recursive: true, force: true }); continue; }
    const comprobar = () => spawnSync('bash', [join(ESCENARIOS, slug, 'comprobar.sh')], { cwd: repo, encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: join(base, 'sin-config-global'), LANG: 'C.UTF-8' } });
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

if (process.argv[2] === 'probar') await probar();
else await zips();
