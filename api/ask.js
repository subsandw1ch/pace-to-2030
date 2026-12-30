import { claude, guard, readBody, ready, send, textOf } from '../lib/claude.js';
import { ASK_RULES, TOOLS } from '../lib/sdg.js';

export default async function handler(req, res) {
  if (req.method === 'GET') return send(res, 200, { ready: ready() });
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
  if (!ready()) return send(res, 503, { error: 'AI is not set up' });
  const no = guard(req);
  if (no) return send(res, no, { error: no === 429 ? 'Too many requests' : 'Not allowed' });
  try {
    const { question } = await readBody(req);
    if (typeof question !== 'string' || !question.trim() || question.length > 300) return send(res, 400, { error: 'Ask a question of up to 300 characters' });
    const messages = [{ role: 'user', content: 'Question: ' + JSON.stringify(question.trim()) }], calls = [];
    const tools = TOOLS.map(t => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
    for (let turn = 0; turn < 6; turn++) {
      const m = await claude({ system: ASK_RULES, tools, messages });
      const uses = m.content.filter(b => b.type === 'tool_use');
      if (!uses.length) { const text = textOf(m); return text ? send(res, 200, { text, calls }) : send(res, 502, { error: 'No answer' }); }
      messages.push({ role: 'assistant', content: m.content });
      messages.push({ role: 'user', content: uses.map(u => {
        try { const out = TOOLS.find(t => t.name === u.name).run(u.input || {}); calls.push({ name: u.name, input: u.input || {} }); return { type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(out) }; }
        catch (e) { return { type: 'tool_result', tool_use_id: u.id, is_error: true, content: String(e.message) }; }
      }) });
    }
    send(res, 502, { error: 'The question needed too many steps' });
  } catch (e) { console.error(e); send(res, e.status || 500, { error: 'That did not work' }); }
}
