function parseTypeList(raw) {
  if (!raw) return [];
  return raw.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);
}

export function calcDefensiveProfile(pokemonTypes, typesMap) {
  if (!typesMap || typesMap.size === 0 || !pokemonTypes?.length) return null;

  const mults = new Map();
  for (const [atkId] of typesMap.entries()) {
    mults.set(atkId.toUpperCase(), 1);
  }

  for (const defType of pokemonTypes) {
    const t = typesMap.get(defType.toUpperCase());
    if (!t) continue;
    for (const w of parseTypeList(t.Weaknesses)) {
      if (mults.has(w)) mults.set(w, mults.get(w) * 2);
    }
    for (const r of parseTypeList(t.Resistances)) {
      if (mults.has(r)) mults.set(r, mults.get(r) * 0.5);
    }
    for (const im of parseTypeList(t.Immunities)) {
      if (mults.has(im)) mults.set(im, 0);
    }
  }

  const profile = { x4: [], x2: [], x05: [], x025: [], x0: [] };
  for (const [type, m] of mults.entries()) {
    if (m === 4) profile.x4.push(type);
    else if (m === 2) profile.x2.push(type);
    else if (m === 0.5) profile.x05.push(type);
    else if (m === 0.25) profile.x025.push(type);
    else if (m === 0) profile.x0.push(type);
  }
  return profile;
}

export function formatDefensiveProfile(pokemonTypes, typesMap) {
  const p = calcDefensiveProfile(pokemonTypes, typesMap);
  if (!p) return null;
  const parts = [];
  if (p.x4.length) parts.push(`x4: ${p.x4.join(', ')}`);
  if (p.x2.length) parts.push(`x2: ${p.x2.join(', ')}`);
  if (p.x05.length) parts.push(`x0.5: ${p.x05.join(', ')}`);
  if (p.x025.length) parts.push(`x0.25: ${p.x025.join(', ')}`);
  if (p.x0.length) parts.push(`x0 (Inmune): ${p.x0.join(', ')}`);
  return parts.length ? parts.join(' | ') : 'Todo neutro (x1)';
}