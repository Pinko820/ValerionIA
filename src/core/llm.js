export async function* streamChat({ apiUrl, apiKey, model, messages, temperature = 0 }) {
  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({ model, stream: true, temperature, messages }),
  });

  if (!res.ok) {
    throw new Error(`Error API ${res.status}: ${await res.text()}`);
  }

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
      if (dataStr === '[DONE]') return;
      try {
        const json = JSON.parse(dataStr);
        const token = json.choices?.[0]?.delta?.content;
        if (token) yield token;
      } catch {
        // Ignorar fragmentos incompletos
      }
    }
  }
}