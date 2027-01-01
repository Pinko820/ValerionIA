import { formatDefensiveProfile } from './types.js';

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

export function describeAbility(id, abilitiesMap) {
  const a = abilitiesMap.get(id);
  if (!a) return id;
  const tag = a._isModified ? ` [CUSTOM - ${a._sourceFile}]` : '';
  return `${a.Name || id}${tag}: ${a.Description || 'Sin descripción'}`;
}

export function describeMove(id, movesMap) {
  const m = movesMap.get(id);
  if (!m) return id;
  const tag = m._isModified ? ` [CUSTOM - ${m._sourceFile}]` : '';
  const pwr = m.Power ?? '—';
  const acc = m.Accuracy ?? '—';
  const prio = m.Priority && m.Priority !== '0' ? `, Prio: ${m.Priority}` : '';
  const flags = m.Flags ? `, Flags: ${m.Flags}` : '';
  const desc = m.Description ? ` — ${m.Description}` : '';
  return `${m.Name || id}${tag} (${m.Type || '?'}, ${m.Category || '?'}, Pwr: ${pwr}, Acc: ${acc}${prio}${flags})${desc}`;
}

export function formatBalance(p, movesMap, abilitiesMap, typesMap) {
  const habs = p.abilities.map((id) => `- ${describeAbility(id, abilitiesMap)}`).join('\n') || 'Ninguna';
  const hidden = p.hiddenAbilities.map((id) => `- ${describeAbility(id, abilitiesMap)}`).join('\n') || 'Ninguna';

  const levelMoveIds = Object.values(p.levelMoves).flat();
  const levelSummary = [...new Set(levelMoveIds)]
    .map((id) => `- ${describeMove(id, movesMap)}`)
    .join('\n');

  const customTutors = p.tutorMoves
    .filter((id) => movesMap.get(id)?._isModified)
    .map((id) => `- ${describeMove(id, movesMap)}`);

  const defTable = formatDefensiveProfile(p.types, typesMap);

  return [
    `ID: ${p.id}${p.isModified ? ` [MODIFICADO EN ${p.sourceFile}]` : ''}`,
    `Nombre: ${p.name}`,
    `Tipos: ${p.types.join(', ') || 'No disponible'}`,
    defTable ? `Tabla defensiva: ${defTable}` : null,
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
  const habs = p.abilities.map((id) => describeAbility(id, abilitiesMap)).join(' | ') || 'Ninguna';
  const hidden = p.hiddenAbilities.map((id) => describeAbility(id, abilitiesMap)).join(' | ') || 'Ninguna';
  const defTable = formatDefensiveProfile(p.types, typesMap);

  return [
    `ID: ${p.id}${p.isModified ? ` [MODIFICADO EN ${p.sourceFile}]` : ''}`,
    `Nombre: ${p.name}`,
    `Categoría: ${p.category || 'No disponible'}`,
    `Pokédex: ${p.pokedex || 'No disponible'}`,
    `Tipos: ${p.types.join(', ') || 'No disponible'}`,
    defTable ? `Tabla defensiva: ${defTable}` : null,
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
  ]
    .filter(Boolean)
    .join('\n');
}