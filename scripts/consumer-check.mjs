// Installe le paquet construit dans une application Angular neuve, lance `ng add`, puis compile l'exemple du README.
// La bibliothèque est construite avec la plus ancienne version d'Angular acceptée : ce contrôle vérifie les autres.
//
//   npm run build && node scripts/consumer-check.mjs 22      (version majeure d'Angular de l'application)
//
// Sous Windows avec npm 10, l'installation d'un projet neuf peut échouer (« edgesOut ») : mettre npm 11 dans le PATH.
import {execSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const major = process.argv[2];
if (!/^\d+$/.test(major ?? '')) {
  console.error('Usage : node scripts/consumer-check.mjs <version majeure d’Angular>');
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const work = mkdtempSync(join(tmpdir(), `ngt-consumer-${major}-`));
const app = join(work, 'app');
const run = (command, cwd) => execSync(command, {cwd, stdio: 'inherit', env: {...process.env, NG_CLI_ANALYTICS: 'false'}});

try {
  run(`npm pack "${join(root, 'dist/ng-table')}" --pack-destination "${work}"`, work);
  const {version} = JSON.parse(readFileSync(join(root, 'dist/ng-table/package.json'), 'utf8'));
  const tarball = join(work, `sbourahla-ng-table-${version}.tgz`).replace(/\\/g, '/');

  run(`npx --yes @angular/cli@${major} new app --defaults --skip-git --skip-install`, work);
  const manifest = JSON.parse(readFileSync(join(app, 'package.json'), 'utf8'));
  // Le CDK doit être dans la même version majeure qu'Angular : sans ligne, npm prendrait la plus récente.
  Object.assign(manifest.dependencies, {'@angular/cdk': `^${major}.0.0`, '@sbourahla/ng-table': `file:${tarball}`});
  writeFileSync(join(app, 'package.json'), JSON.stringify(manifest, null, 2));
  run('npm install', app);

  run('npx ng generate @sbourahla/ng-table:ng-add --locale=en --skip-install', app);
  if (!readFileSync(join(app, 'src/app/app.config.ts'), 'utf8').includes('provideNgTableLabels')) {
    throw new Error('`ng add` n’a pas déclaré la langue dans app.config.ts');
  }

  const readme = readFileSync(join(root, 'README.md'), 'utf8').replace(/\r\n/g, '\n');
  const example = /## Quick start\n\n```ts\n([\s\S]*?)```/.exec(readme)?.[1];
  if (!example) {
    throw new Error('Exemple « Quick start » introuvable dans README.md');
  }
  writeFileSync(join(app, 'src/app/app.ts'), example.replace('UsersComponent', 'App').replace("'app-users'", "'app-root'"));
  rmSync(join(app, 'src/app/app.spec.ts'), {force: true});
  run('npx ng build', app);
  console.log(`consumer-check : le paquet ${version} s’installe et compile avec Angular ${major}.`);
} finally {
  rmSync(work, {recursive: true, force: true});
}
