// The bundled page loaded and two duels with styled hair fought in it (not part of the game): page errors, and for each
// duel how many of its two heads have swinging hair and how far its nodes moved.
// node tools/hairstyles/bundlecheck.mjs PORT URL
const [port, url] = process.argv.slice(2);
const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) => socket.addEventListener('open', resolve));
let nextId = 1;
const waiting = new Map();
const errors = [];
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && waiting.has(message.id)) { waiting.get(message.id)(message); waiting.delete(message.id); }
  if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description?.slice(0, 300));
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
});
const send = (method, params = {}) => new Promise((resolve) => { const id = nextId++; waiting.set(id, resolve); socket.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => {
  const answer = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: 600000 });
  if (answer.result?.exceptionDetails) return { error: answer.result.exceptionDetails.exception?.description?.slice(0, 400) };
  return answer.result?.result?.value;
};
await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url });
for (let i = 0; i < 240 && (await evaluate('typeof boxer !== "undefined" && !!boxer.duelDemo')) !== true; i += 1) await new Promise((resolve) => setTimeout(resolve, 500));
const duel = (a, b, seed) => evaluate(`(async () => {
  const P = boxer.presets;
  const mk = (preset, style, sex) => ({ preset, sex, look: { ...P[preset].look, hairStyle: style } });
  boxer.fight([mk('contender', '${a}', 'female')], [mk('amateur', '${b}', 'male')], { place: 'ring', seed: ${seed} });
  boxer.finishBuilding(); boxer.finishSkins?.(); boxer.state.paused = false;
  const swings = () => boxer.state.views.map((v) => v.head?.hairSwing).filter(Boolean);
  boxer.playFrames(5);
  const atStart = swings().length;
  const held = swings();
  const before = swings().map((s) => s.chains.map((c) => Array.from(c.world)));
  boxer.playFrames(240);
  let moved = 0; let bad = 0;
  held.forEach((s, n) => s.chains.forEach((c, k) => { for (let i = 0; i < c.world.length; i += 1) { if (!Number.isFinite(c.world[i])) bad += 1; moved = Math.max(moved, Math.abs(c.world[i] - before[n][k][i])); } }));
  return { styles: '${a} v ${b}', swinging: atStart, movedM: +moved.toFixed(2), notFinite: bad, state: boxer.state.world.fighters.map((f) => f.state).join(',') };
})()`);
await duel('buzz', 'buzz', 1); // (the first fight of a page is fought before its faces have loaded)
const out = [await duel('ringlets', 'dreads', 7), await duel('long', 'queue', 3), await duel('hime', 'long', 5)];
console.log(JSON.stringify({ errors, duels: out }, null, 1));
await send('Page.close').catch(() => {});
socket.close();
process.exit(0);
