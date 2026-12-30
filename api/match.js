import { claude, guard, readBody, ready, send, textOf } from '../lib/claude.js';
import { IND, matchPrompt } from '../lib/sdg.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
  if (!ready()) return send(res, 503, { error: 'AI is not set up' });
  const no = guard(req);
  if (no) return send(res, no, { error: no === 429 ? 'Too many requests' : 'Not allowed' });
  try {
    const { idea } = await readBody(req);
    if (typeof idea !== 'string' || !idea.trim() || idea.length > 600) return send(res, 400, { error: 'Describe an idea in up to 600 characters' });
    const t = textOf(await claude({ messages: [{ role: 'user', content: matchPrompt(idea.trim()) }] }));
    const j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
    send(res, 200, { links: (j.links || []).filter(l => IND.some(i => i.c === l.code)).slice(0, 4).map(l => ({ code: l.code, why: String(l.why || '').slice(0, 140) })) });
  } catch (e) { console.error(e); send(res, e.status || 500, { error: 'That did not work' }); }
}
