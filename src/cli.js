import readline from 'node:readline';
import { cargarDatos } from './pbs/loader.js';
import { SYSTEM_PROMPTS } from './core/prompts.js';
import { formatBalance, formatGeneral } from './core/formatters.js';
import { detectarPokemonEnTexto, detectarModo } from './core/matcher.js';
import { streamChat } from './core/llm.js';

const { API_URL, API_KEY, MODEL, DATA_DIR = './data' } = process.env;
const { dex, moves, abilities, types } = cargarDatos(DATA_DIR);

console.log(
  `✅ Cargados: ${dex.size} refs Pokémon | ${moves.size} moves | ${abilities.size} abilities | ${types.size} types`
);
console.log('Comandos: "/balance <pregunta>", "/general <pregunta>", o "salir".');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function loop() {
  rl.question('\nTú > ', async (raw) => {
    const input = raw.trim();
    if (!input) return loop();
    if (input.toLowerCase() === 'salir') {
      rl.close();
      return;
    }

    let modoExplicito = null;
    let pregunta = input;
    if (input.startsWith('/balance ')) {
      modoExplicito = 'balance';
      pregunta = input.slice(9).trim();
    } else if (input.startsWith('/general ')) {
      modoExplicito = 'general';
      pregunta = input.slice(9).trim();
    }

    const encontrados = detectarPokemonEnTexto(pregunta, dex);
    if (encontrados.length === 0) {
      console.log('Bot > No encontré ese Pokémon en tus archivos.');
      return loop();
    }

    const modo = detectarModo(pregunta, modoExplicito);
    const contexto = encontrados
      .map((p) =>
        modo === 'balance'
          ? formatBalance(p, moves, abilities, types)
          : formatGeneral(p, moves, abilities, types)
      )
      .join('\n\n---\n\n');

    process.stdout.write(`[${modo}] Bot > `);
    try {
      for await (const token of streamChat({
        apiUrl: API_URL,
        apiKey: API_KEY,
        model: MODEL,
        temperature: modo === 'balance' ? 0.2 : 0,
        messages: [
          { role: 'system', content: SYSTEM_PROMPTS[modo] },
          { role: 'user', content: `DATOS:\n${contexto}\n\nPREGUNTA: ${pregunta}` },
        ],
      })) {
        process.stdout.write(token);
      }
      process.stdout.write('\n');
    } catch (err) {
      console.error('\nError:', err.message);
    }

    loop();
  });
}

loop();