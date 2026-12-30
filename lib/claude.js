// Shared helpers: talk to the Claude API, read requests, and slow down heavy use.
const API = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com') + '/v1/messages';
export const MODEL = process.env.CLAUDE_MODEL || 'claude-haiku-5-5';
export const ready = () => Boolean(process.env.ANTHROPIC_API_KEY);

export async function claude(body) {
  const r = await fetch(API, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL, max_tokens: 3000, ...body }),
    signal: AbortSignal.timeout(45000),
  });
  if (!r.ok) { console.error('Claude API', r.status, (await r.text()).slice(0, 300)); throw Object.assign(new Error('upstream'), { status: r.status === 429 ? 429 : 502 }); }
  return r.json();
}
export const textOf = m => m.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();

export function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(data));
}
export async function readBody(req) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  let s = '';
  for await (const c of req) { s += c; if (s.length > 5000) throw Object.assign(new Error('too big'), { status: 413 }); }
  return s ? JSON.parse(s) : {};
}

// Limits live in one server's memory, so they are a speed bump, not a guarantee.
// The spend limit in the Claude Console is the real protection.
const hits = new Map(); let day = '', today = 0;
export function guard(req) {
  const origin = req.headers.origin;
  if (origin) { let host = ''; try { host = new URL(origin).host; } catch {} if (host !== (req.headers['x-forwarded-host'] || req.headers.host)) return 403; }
  const now = Date.now(), ip = String(req.headers['x-forwarded-for'] || 'local').split(',')[0].trim(), d = new Date(now).toISOString().slice(0, 10);
  if (d !== day) { day = d; today = 0; hits.clear(); }
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= 6 || today >= 300) return 429;
  recent.push(now); hits.set(ip, recent); today++;
  return 0;
}
