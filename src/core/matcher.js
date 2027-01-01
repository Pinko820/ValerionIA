export function detectarPokemonEnTexto(texto, dex, max = 3) {
  const limpio = texto.toLowerCase();
  const encontrados = [];
  const idsVistos = new Set();

  const claves = [...dex.keys()].sort((a, b) => b.length - a.length);
  for (const clave of claves) {
    if (clave.length < 3) continue;
    const escaped = clave.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(limpio)) {
      const p = dex.get(clave);
      if (!idsVistos.has(p.id)) {
        idsVistos.add(p.id);
        encontrados.push(p);
      }
      if (encontrados.length >= max) break;
    }
  }
  return encontrados;
}

export function detectarModo(texto, modoExplicito) {
  if (modoExplicito === 'balance' || modoExplicito === 'general') return modoExplicito;
  return /\b(balance|balanceado|roto|nerf|buff|meta|competitivo|fuerte|debil|débil|tier|counter|compar|mejor)\b/i.test(texto)
    ? 'balance'
    : 'general';
}