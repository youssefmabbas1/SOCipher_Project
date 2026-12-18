
// Provider errors stay out of prompts, logs and HTTP responses.
export async function requestJson(url, { method = 'GET', body, headers = {}, timeout = 8000,
  limit = 1_000_000, transport = fetch, discard = false } = {}) {
  const response = await transport(url, {
    method, redirect: 'error', signal: AbortSignal.timeout(timeout),
    headers: { accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw Object.assign(new Error('Provider HTTP failure'), { status: response.status });
  }
  if (discard) { await response.body?.cancel(); return null; }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.length;
    if (size > limit) throw new Error('Response size limit');
    chunks.push(chunk);
  }
  return size ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null;
}
