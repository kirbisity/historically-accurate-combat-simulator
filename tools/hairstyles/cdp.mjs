// The hair evidence's driver (not part of the game): load the game page in a headless Chrome (remote debugging on PORT),
// inject harness.js, evaluate one expression, save the images it returns into OUT and print the rest as JSON.
// Usage: node tools/hairstyles/cdp.mjs PORT OUT EXPRESSION [URL]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [port, outDir, expression, url = 'http://127.0.0.1:8987/index.html?shoot&look=probe-lite'] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url));
mkdirSync(outDir, { recursive: true });
const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) => socket.addEventListener('open', resolve));
let nextId = 1;
const waiting = new Map();
const errors = [];
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && waiting.has(message.id)) {
    waiting.get(message.id)(message);
    waiting.delete(message.id);
  }
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    const text = message.params.args.map((a) => a.value ?? a.description).join(' ');
    errors.push(text);
    console.error('page:', text.slice(0, 400));
  }
  if (message.method === 'Runtime.exceptionThrown') {
    errors.push(message.params.exceptionDetails.exception?.description);
    console.error('page exception:', message.params.exceptionDetails.exception?.description?.slice(0, 600));
  }
});
const send = (method, params = {}) => new Promise((resolve) => {
  const id = nextId++;
  waiting.set(id, resolve);
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (code) => {
  const answer = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, timeout: 1800000 });
  if (answer.result?.exceptionDetails) throw new Error(answer.result.exceptionDetails.exception?.description ?? JSON.stringify(answer.result.exceptionDetails));
  return answer.result?.result?.value;
};
await send('Runtime.enable');
await send('Page.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send("Page.addScriptToEvaluateOnNewDocument", { source: "window.__lockLog = true;" });
await send("Page.navigate", { url });
let ready = false;
for (let waited = 0; waited < 180000; waited += 250) {
  await new Promise((resolve) => setTimeout(resolve, 250));
  if (await evaluate('Boolean(window.boxer && window.__looks && window.boxer.duelDemo)').catch(() => false)) { ready = true; break; }
}
if (!ready) console.error('page never ready');
await evaluate(readFileSync(join(here, 'harness.js'), 'utf8'));
const started = Date.now();
let result;
try {
  result = await evaluate(expression);
} catch (error) {
  console.error('FAILED', error.message.slice(0, 2000));
  result = null;
}
for (const shot of result?.shots ?? []) {
  writeFileSync(join(outDir, `${shot.name}.jpg`), Buffer.from(shot.dataUrl.split(',')[1], 'base64'));
  delete shot.dataUrl;
}
if (result?.shots) result.shots = result.shots.length;
console.log(JSON.stringify({ ms: Date.now() - started, errors: errors.length, ...(result ?? {}) }, null, 1).slice(0, 20000));
await send('Page.close').catch(() => {});
socket.close();
process.exit(0);
