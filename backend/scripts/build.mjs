// Bundles each module's handler with esbuild and zips it to dist/<module>.zip.
// Terraform (HAN-81) points each Lambda function at its zip.
import { build } from 'esbuild';
import { createWriteStream } from 'node:fs';
import { mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import yazl from 'yazl';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const modulesDir = join(root, 'src/modules');
const dist = join(root, 'dist');

await rm(dist, { recursive: true, force: true });
const modules = (await readdir(modulesDir, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

for (const module of modules) {
  const outdir = join(dist, module);
  await mkdir(outdir, { recursive: true });

  await build({
    entryPoints: [join(modulesDir, module, 'handler.ts')],
    outfile: join(outdir, 'index.mjs'),
    bundle: true,
    platform: 'node',
    target: 'node24',
    format: 'esm',
    sourcemap: true,
    minify: true,
    // The AWS SDK v3 is part of the Lambda Node.js runtime.
    external: ['@aws-sdk/*'],
    // Lets bundled CommonJS dependencies call require() inside an ES module.
    banner: {
      js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
    },
    logLevel: 'warning',
  });

  await zip(outdir, join(dist, `${module}.zip`));
  console.log(`built dist/${module}.zip`);
}

async function zip(sourceDir, outFile) {
  const archive = new yazl.ZipFile();
  // Fixed date so an unchanged build produces an identical zip and hash on
  // any machine. Zip (DOS) timestamps are written in local time, so the date
  // is built in local time, and the extra UTC timestamp field is left out.
  const mtime = new Date(2000, 0, 1);
  for (const name of (await readdir(sourceDir)).sort()) {
    archive.addBuffer(await readFile(join(sourceDir, name)), name, {
      mtime,
      forceDosTimestamp: true,
    });
  }
  archive.end();
  await new Promise((resolve, reject) => {
    archive.outputStream.pipe(createWriteStream(outFile)).on('close', resolve).on('error', reject);
  });
}
