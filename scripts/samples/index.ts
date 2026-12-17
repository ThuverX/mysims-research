/**
 * Writes the synthetic preview samples to static/samples: node scripts/samples/index.ts
 */
import { writeFile } from 'node:fs/promises';
import { createKeyNameMap, createPackage } from './package.ts';
import { createResourceKey, createStgs, createStr, createVertexKeys, createXmb } from './smallFiles.ts';
import { createAgentsCollections, createAgentsSchema } from './agentsVault.ts';
import { createCollections, createSchema } from './vault.ts';

const folder = new URL('../../static/samples/', import.meta.url);

const samples: Readonly<Record<string, Uint8Array>> = {
  'example.package': createPackage(),
  'example-names.0x0166038c': createKeyNameMap(),
  'example.vlt': createSchema(),
  'example.bin': createCollections(),
  'agents-example.vlt': createAgentsSchema(),
  'agents-example.bin': createAgentsCollections(),
  'skinned.vertexkeys': createVertexKeys(),
  'example.resourcekey': createResourceKey(),
  'example.str': createStr(),
  'agents-example.str': createStgs(),
  'example.xmb': createXmb(),
};

for (const [name, bytes] of Object.entries(samples)) {
  await writeFile(new URL(name, folder), bytes);
  console.log(name, bytes.length);
}
