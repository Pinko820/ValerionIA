import fs from 'node:fs';
import path from 'node:path';

export function parsePBSBlocks(ruta) {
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

export function loadWithPrefixes(dataDir, baseFile, overridePrefixes) {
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