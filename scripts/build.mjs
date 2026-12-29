import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve, relative, sep } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'dist');
const pkg = resolve(root, 'node_modules/three');
const src = resolve(root, 'engines/property-explorer-3d/src');
await rm(out, { recursive: true, force: true });
await cp(src, out, { recursive: true });
const seen = new Set();
async function copyModule(file) {
  const full = resolve(pkg, file);
  const rel = relative(pkg, full);
  if (rel.startsWith('..'+sep) || rel==='..') throw Error('Dependency outside package');
  if (seen.has(rel)) return;
  seen.add(rel);
  const source = await readFile(full, 'utf8');
  const target = resolve(out, 'vendor/three', rel);
  await mkdir(dirname(target), {recursive:true});
  await writeFile(target, source);
  // Static imports/exports in the pinned Three modules. Dynamic decoder imports
  // are intentionally not supported by this uncompressed GLB profile.
  const imports = source.matchAll(/(?:\bfrom\s*|\bimport\s*)['"]([^'"]+)['"]/g);
  for (const [, spec] of imports) {
    if (spec.startsWith('.')) await copyModule(relative(pkg, resolve(dirname(full),spec)));
    else if (spec.startsWith('three/addons/')) await copyModule('examples/jsm/'+spec.slice(13));
    else if (spec !== 'three') throw Error('Unmapped dependency: '+spec);
  }
}
for (const file of ['build/three.module.js','examples/jsm/controls/OrbitControls.js','examples/jsm/loaders/GLTFLoader.js']) await copyModule(file);
await cp(resolve(pkg,'LICENSE'),resolve(out,'vendor/three/LICENSE'));
console.log('Static build: '+seen.size+' local Three.js modules; renderer '+(await stat(resolve(out,'vendor/three/build/three.module.js'))).size+' bytes.');
