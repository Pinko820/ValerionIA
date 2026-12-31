import fs from 'node:fs';
import path from 'node:path';

function parsePBSBlocks(ruta) {
  if (!fs.existsSync(ruta)) return new Map();
  const raw = fs.readFileSync(ruta, 'utf8').replace(/\r\n/g, '\n');
  // Soporta IDs normales [CHARIZARD] y formas [CHARIZARD,1]
  const bloques = raw.split(/\n(?=\[[A-Z0-9_,]+\])/);
  const map = new Map();

  for (const bloque of bloques) {
    const matchId = bloque.trim().match(/^\[([A-Z0-9_,]+)\]/);
    if (!matchId) continue;

    const id = matchId[1];
    const fields = {};

    for (const linea of bloque.split('\n')) {
      const trimmed = linea.trim();
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('[')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      fields[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim();
    }
    map.set(id, fields);
  }
  return map;
}

function loadWithPrefixes(dataDir, baseFile, overridePrefixes) {
  const merged = parsePBSBlocks(path.join(dataDir, baseFile));

  if (!fs.existsSync(dataDir)) return merged;
  const files = fs.readdirSync(dataDir).sort();

  const overrideFiles = files.filter(
    (f) =>
      f.endsWith('.txt') &&
      f !== baseFile &&
      overridePrefixes.some((prefix) => f.startsWith(prefix))
  );

  for (const file of overrideFiles) {
    const overrides = parsePBSBlocks(path.join(dataDir, file));
    for (const [id, overrideFields] of overrides.entries()) {
      const baseFields = merged.get(id) || {};
      merged.set(id, {
        ...baseFields,
        ...overrideFields,
        _isModified: true,
        _sourceFile: file,
      });
    }
  }

  return merged;
}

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

// Calcula debilidades, resistencias e inmunidades exactas desde types.txt
function calculateTypeMatchups(pokemonTypes, typesMap) {
  if (!pokemonTypes.length || !typesMap.size) return null;

  const buckets = { 4: [], 2: [], 0.5: [], 0.25: [], 0: [] };

  for (const [atkId, atkType] of typesMap.entries()) {
    if (String(atkType.IsPseudoType).toLowerCase() === 'true') continue;

    let mult = 1;
    for (const defId of pokemonTypes) {
      const defType = typesMap.get(defId);
      if (!defType) continue;

      const weaknesses = parseList(defType.Weaknesses);
      const resistances = parseList(defType.Resistances);
      const immunities = parseList(defType.Immunities);

      if (immunities.includes(atkId)) {
        mult *= 0;
      } else if (weaknesses.includes(atkId)) {
        mult *= 2;
      } else if (resistances.includes(atkId)) {
        mult *= 0.5;
      }
    }

    const label = atkType.Name || atkId;
    if (mult in buckets) buckets[mult].push(label);
  }

  return buckets;
}

function formatTypeMatchups(pokemonTypes, typesMap) {
  const b = calculateTypeMatchups(pokemonTypes, typesMap);
  if (!b) return 'No disponible (falta types.txt)';

  const lines = [];
  if (b[4].length) lines.push(`- Débil x4: ${b[4].join(', ')}`);
  if (b[2].length) lines.push(`- Débil x2: ${b[2].join(', ')}`);
  if (b[0.5].length) lines.push(`- Resiste x0.5: ${b[0.5].join(', ')}`);
  if (b[0.25].length) lines.push(`- Resiste x0.25: ${b[0.25].join(', ')}`);
  if (b[0].length) lines.push(`- Inmune x0: ${b[0].join(', ')}`);
  return lines.join('\n') || 'Sin modificaciones';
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

  return { dex, moves: rawMoves, abilities: rawAbilities, items: rawItems, types: rawTypes };
}

function formatStats(stats) {
  if (!stats) return 'No disponible';
  return (
    `HP: ${stats.hp} | Atk: ${stats.atk} | Def: ${stats.def} | ` +
    `Spe: ${stats.spe} | SpA: ${stats.spa} | SpD: ${stats.spd} | BST: ${stats.bst}`
  );
}

function formatLevelMoves(levelMoves) {
  const niveles = Object.keys(levelMoves).sort((a, b) => Number(a) - Number(b));
  if (niveles.length === 0) return 'Ninguno';
  return niveles.map((lvl) => `Nivel ${lvl}: ${levelMoves[lvl].join(', ')}`).join('\n');
}

function describeAbility(id, abilitiesMap) {
  const a = abilitiesMap.get(id);
  if (!a) return id;
  const tag = a._isModified ? ` [CUSTOM - ${a._sourceFile}]` : '';
  return `${a.Name || id}${tag}: ${a.Description || 'Sin descripción'}`;
}

function describeMove(id, movesMap) {
  const m = movesMap.get(id);
  if (!m) return id;
  const tag = m._isModified ? ` [CUSTOM - ${m._sourceFile}]` : '';
  const pwr = m.Power ?? '—';
  const acc = m.Accuracy ?? '—';
  const prio = m.Priority && Number(m.Priority) !== 0 ? `, Prio: ${m.Priority}` : '';
  const flags = m.Flags ? `, Flags: ${m.Flags}` : '';
  const desc = m.Description ? ` — ${m.Description}` : '';
  return `${m.Name || id}${tag} (${m.Type || '?'}, ${m.Category || '?'}, Pwr: ${pwr}, Acc: ${acc}${prio}${flags})${desc}`;
}

export function formatBalance(p, movesMap, abilitiesMap, typesMap) {
  const typeNames = p.types.map((t) => typesMap.get(t)?.Name || t).join(', ') || 'No disponible';
  const habs = p.abilities.map((id) => `- ${describeAbility(id, abilitiesMap)}`).join('\n') || 'Ninguna';
  const hidden = p.hiddenAbilities.map((id) => `- ${describeAbility(id, abilitiesMap)}`).join('\n') || 'Ninguna';

  const levelMoveIds = Object.values(p.levelMoves).flat();
  const levelSummary = [...new Set(levelMoveIds)]
    .map((id) => `- ${describeMove(id, movesMap)}`)
    .join('\n');

  const customTutors = p.tutorMoves
    .filter((id) => movesMap.get(id)?._isModified)
    .map((id) => `- ${describeMove(id, movesMap)}`);

  return [
    `ID: ${p.id}${p.isModified ? ` [MODIFICADO EN ${p.sourceFile}]` : ''}`,
    `Nombre: ${p.name}`,
    `Tipos: ${typeNames} (${p.types.join(', ')})`,
    `Tabla de tipos defensiva (calculada exactamente desde types.txt):\n${formatTypeMatchups(p.types, typesMap)}`,
    `Stats base: ${formatStats(p.stats)}`,
    `Habilidades:\n${habs}`,
    `Habilidades ocultas:\n${hidden}`,
    `Movimientos por nivel:\n${levelSummary || 'Ninguno'}`,
    customTutors.length ? `Movimientos de tutor CUSTOM:\n${customTutors.join('\n')}` : null,
    `Movimientos de tutor (${p.tutorMoves.length}): ${p.tutorMoves.join(', ') || 'Ninguno'}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function formatGeneral(p, _movesMap, abilitiesMap, typesMap) {
  const typeNames = p.types.map((t) => typesMap.get(t)?.Name || t).join(', ') || 'No disponible';
  const habs = p.abilities.map((id) => describeAbility(id, abilitiesMap)).join(' | ') || 'Ninguna';
  const hidden = p.hiddenAbilities.map((id) => describeAbility(id, abilitiesMap)).join(' | ') || 'Ninguna';

  return [
    `ID: ${p.id}${p.isModified ? ` [MODIFICADO EN ${p.sourceFile}]` : ''}`,
    `Nombre: ${p.name}`,
    `Categoría: ${p.category || 'No disponible'}`,
    `Pokédex: ${p.pokedex || 'No disponible'}`,
    `Tipos: ${typeNames} (${p.types.join(', ')})`,
    `Tabla de tipos defensiva:\n${formatTypeMatchups(p.types, typesMap)}`,
    `Stats base: ${formatStats(p.stats)}`,
    `Habilidades: ${habs}`,
    `Habilidades ocultas: ${hidden}`,
    `Experiencia base: ${p.baseExp || '—'} | EVs: ${p.evs || '—'}`,
    `Tasa de captura: ${p.catchRate || '—'} | Felicidad base: ${p.happiness || '—'}`,
    `Crecimiento: ${p.growthRate || '—'} | Ratio de género: ${p.genderRatio || '—'}`,
    `Grupos huevo: ${p.eggGroups.join(', ') || '—'} | Pasos eclosión: ${p.hatchSteps || '—'}`,
    `Altura: ${p.height || '—'} | Peso: ${p.weight || '—'} | Color: ${p.color || '—'}`,
    `Forma: ${p.shape || '—'} | Hábitat: ${p.habitat || '—'} | Generación: ${p.generation || '—'}`,
    `Movimientos por nivel:\n${formatLevelMoves(p.levelMoves)}`,
    `Total movimientos de tutor: ${p.tutorMoves.length}`,
  ].join('\n');
}