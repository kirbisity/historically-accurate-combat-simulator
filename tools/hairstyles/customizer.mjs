// The face customizer's preview with a hair style chosen (not part of the game): a screenshot of facecustom.html.
// Usage: node tools/hairstyles/customizer.mjs PORT URL OUT.png STYLE
import { writeFileSync } from 'node:fs';

const [port, url, out, style] = process.argv.slice(2);
const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
let id = 0;
const wait = new Map();
ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && wait.has(message.id)) { wait.get(message.id)(message); wait.delete(message.id); }
  if (message.method === 'Runtime.exceptionThrown') console.error('page exception:', message.params.exceptionDetails.exception?.description?.slice(0, 300));
});
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; wait.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
let found = false;
for (let i = 0; i < 120 && !found; i += 1) {
  await new Promise((resolve) => setTimeout(resolve, 500));
  found = await evaluate('Boolean(document.querySelector(".face-hair-style"))');
}
console.log('hair select found', found, await evaluate(`(() => { const s = document.querySelector('.face-hair-style'); if (!s) return document.body.innerText.slice(0, 200); s.value = '${style}'; s.dispatchEvent(new Event('change')); return s.value; })()`));
await new Promise((resolve) => setTimeout(resolve, 2500));
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
await send('Page.close').catch(() => {});
ws.close();
process.exit(0);
