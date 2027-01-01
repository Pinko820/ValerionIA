import { loadWithPrefixes } from './reader.js';

function parseBaseStats(raw) {
  if (!raw) return null;
  const nums = raw.split(',').map((n) => Number(n.trim()));
  if (nums.length !== 6 || nums.some(Number.isNaN)) return null;
  const [hp, atk, def, spe, spa, spd] = nums;
  return { hp, atk, def, spe, spa, spd, bst: hp + atk + def + spe + spa + spd };
}

function parseLevelMoves(raw) {
  if (!raw) return {};
  const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
  const byLevel = {};
  for (let i = 0; i < parts.length; i += 2) {
    const level = parts[i];
    const move = parts[i + 1];
    if (!level || !move) continue;
    if (!byLevel[level]) byLevel[level] = [];
    byLevel[level].push(move);
  }
  return byLevel;
}

function parseList(raw) {
  if (!raw) return [];
  return raw.split(',').map((x) => x.trim()).filter(Boolean);
}

export function cargarDatos(dataDir = './data') {
  const rawPokemon = loadWithPrefixes(dataDir, 'pokemon.txt', ['pokemon_valerion']);
  const rawForms = loadWithPrefixes(dataDir, 'pokemon_forms.txt', ['pokemon_forms_valerion']);
  const rawMoves = loadWithPrefixes(dataDir, 'moves.txt', ['moves_valerion']);
  const rawAbilities = loadWithPrefixes(dataDir, 'abilities.txt', ['abilities_valerion']);
  const rawItems = loadWithPrefixes(dataDir, 'items.txt', ['items_valerion']);
  const rawTypes = loadWithPrefixes(dataDir, 'types.txt', ['types_valerion']);

  const allPokemon = new Map([...rawPokemon, ...rawForms]);

  const dex = new Map();
  for (const [id, f] of allPokemon.entries()) {
    const pokemon = {
      id,
      isModified: Boolean(f._isModified),
      sourceFile: f._sourceFile || 'pokemon.txt',
      name: f.FormName ? `${f.Name || id.split(',')[0]} (${f.FormName})` : (f.Name || id),
      types: parseList(f.Types),
      stats: parseBaseStats(f.BaseStats),
      abilities: parseList(f.Abilities),
      hiddenAbilities: parseList(f.HiddenAbilities),
      levelMoves: parseLevelMoves(f.Moves),
      tutorMoves: parseList(f.TutorMoves),
      baseExp: f.BaseExp || null,
      evs: f.EVs || null,
      catchRate: f.CatchRate || null,
      happiness: f.Happiness || null,
      growthRate: f.GrowthRate || null,
      genderRatio: f.GenderRatio || null,
      eggGroups: parseList(f.EggGroups),
      hatchSteps: f.HatchSteps || null,
      height: f.Height || null,
      weight: f.Weight || null,
      color: f.Color || null,
      shape: f.Shape || null,
      habitat: f.Habitat || null,
      category: f.Category || null,
      pokedex: f.Pokedex || null,
      generation: f.Generation || null,
    };

    dex.set(id.toLowerCase(), pokemon);
    dex.set(pokemon.name.toLowerCase(), pokemon);
  }

  return {
    dex,
    moves: rawMoves,
    abilities: rawAbilities,
    items: rawItems,
    types: rawTypes,
  };
}