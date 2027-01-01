import fs from 'node:fs';
import path from 'node:path';
import { cargarDatos } from './pbs/loader.js';
import { formatBalance, formatGeneral } from './core/formatters.js';

const { dex, moves, abilities, types } = cargarDatos('./data');

// Evitar duplicados (dex guarda cada Pokémon por ID y por Nombre)
const unicos = new Map();
for (const p of dex.values()) {
  if (!unicos.has(p.id)) unicos.set(p.id, p);
}

const lista = [];
for (const p of unicos.values()) {
  lista.push({
    id: p.id,
    name: p.name,
    isModified: p.isModified,
    sourceFile: p.sourceFile,
    types: p.types,
    stats: p.stats,
    generalText: formatGeneral(p, moves, abilities, types),
    balanceText: formatBalance(p, moves, abilities, types),
  });
}

lista.sort((a, b) => a.name.localeCompare(b.name));

const outDir = path.resolve('./docs/data');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, 'valerion_dex.json'),
  JSON.stringify({
    updatedAt: new Date().toISOString(),
    counts: {
      pokemon: lista.length,
      moves: moves?.size ?? 0,
      abilities: abilities?.size ?? 0,
      types: types?.size ?? 0,
    },
    pokemon: lista,
  })
);

console.log(`✅ Exportados ${lista.length} Pokémon a docs/data/valerion_dex.json`);