import readline from 'node:readline';
import { cargarDatos, formatBalance, formatGeneral } from './parser.js';

const API_URL = process.env.API_URL;
const API_KEY = process.env.API_KEY;
const MODEL = process.env.MODEL;

const SYSTEM_PROMPTS = {
  general:
    'Eres un lector estricto de datos de Pokémon Valerion. ' +
    'Responde ÚNICAMENTE usando los datos proporcionados. ' +
    'Ignora el canon oficial de Pokémon. ' +
    'Si el dato no aparece en el bloque, responde: "No tengo ese dato en el archivo." ' +
    'Respeta exactamente la separación de niveles de movimientos (nivel 0 separado de nivel 1) ' +
    'y los nombres de las estadísticas base tal como vienen etiquetados.',
  balance:
    'Eres el analista de balance competitivo de Pokémon Valerion. ' +
    'Evalúa únicamente con los datos proporcionados (tipos, stats base, BST, habilidades con descripción y movimientos). ' +
    'No inventes datos del canon oficial. Presta especial atención a los campos marcados como [CUSTOM] o [MODIFICADO EN VALERION]. ' +
    'Estructura tu respuesta de forma clara y concisa: ' +
    '1) Veredicto rápido (Infravalorado / Balanceado / Fuerte / Roto), ' +
    '2) Eficiencia de stats (BST y reparto), ' +
    '3) Puntos fuertes (sinergias visibles por tipos/habilidades/movepool), ' +
    '4) Debilidades evidentes o posibles ajustes.'
};

function buscarPokemon(texto, dex) {
  const limpio = texto.toLowerCase();
  for (const [clave, pokemon] of dex.entries()) {
    if (new RegExp(`\\b${clave}\\b`, 'i').test(limpio)) return pokemon;
  }
  return null;
}

async function preguntarStream(pregunta, contexto, modo) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      stream: true,
      temperature: modo === 'balance' ? 0.2 : 0,
      messages: [
        { role: 'system', content: SYSTEM_PROMPTS[modo] },
        { role: 'user', content: `DATOS:\n${contexto}\n\nPREGUNTA: ${pregunta}` },
      ],
    }),
  });

  if (!res.ok) throw new Error(`Error API ${res.status}: ${await res.text()}`);

  process.stdout.write('Bot > ');
  const decoder = new TextDecoder();
  let buffer = '';

  for await (const chunk of res.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (dataStr === '[DONE]') {
        process.stdout.write('\n');
        return;
      }
      try {
        const json = JSON.parse(dataStr);
        const token = json.choices?.[0]?.delta?.content;
        if (token) process.stdout.write(token);
      } catch {
        // Ignorar líneas incompletas del stream
      }
    }
  }
  process.stdout.write('\n');
}

const { dex, moves, abilities, types } = cargarDatos('./data');
let modoActual = 'general';

console.log(`✅ Cargados: ${dex.size} refs Pokémon | ${moves.size} moves | ${abilities.size} abilities | ${types.size} types`);
console.log('Comandos: "/general <pregunta>", "/balance <pregunta>", "/modo general|balance", o "salir".');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

const loop = () => {
  rl.question(`\n[${modoActual}] Tú > `, async (entrada) => {
    const raw = entrada.trim();
    if (!raw) return loop();
    if (raw.toLowerCase() === 'salir') return rl.close();

    if (raw.toLowerCase() === '/modo general') {
      modoActual = 'general';
      console.log('🔄 Modo cambiado a: general');
      return loop();
    }
    if (raw.toLowerCase() === '/modo balance') {
      modoActual = 'balance';
      console.log('🔄 Modo cambiado a: balance');
      return loop();
    }

    let modo = modoActual;
    let pregunta = raw;
    if (raw.toLowerCase().startsWith('/balance ')) {
      modo = 'balance';
      pregunta = raw.slice(9).trim();
    } else if (raw.toLowerCase().startsWith('/general ')) {
      modo = 'general';
      pregunta = raw.slice(9).trim();
    }

    const pokemon = buscarPokemon(pregunta, dex);
    if (!pokemon) {
      console.log('Bot > No encontré ese Pokémon en tus archivos.');
      return loop();
    }

    const contexto =
      modo === 'balance'
        ? formatBalance(pokemon, moves, abilities, types)
        : formatGeneral(pokemon, moves, abilities, types);

    try {
      await preguntarStream(pregunta, contexto, modo);
    } catch (err) {
      console.error('\nError:', err.message);
    }
    loop();
  });
};

loop();