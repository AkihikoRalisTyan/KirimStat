// Helper Chrome DevTools Protocol (tanpa paket npm tambahan, Node 22+).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ chromePath, port = 9335, width = 1440, height = 900 }) {
    const profile = join(tmpdir(), 'kirimstat-chrome-' + Date.now());
    const proc = spawn(chromePath, [
        '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
        '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', `--window-size=${width},${height}`,
    ], { stdio: 'ignore' });

    let wsUrl;
    for (let i = 0; i < 60 && !wsUrl; i++) {
        try {
            const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
            wsUrl = tabs.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
        } catch { /* Chrome belum siap */ }
        if (!wsUrl) await sleep(250);
    }
    if (!wsUrl) throw new Error('Chrome tidak bisa dihubungi');

    const ws = new WebSocket(wsUrl);
    await new Promise((r) => ws.addEventListener('open', r, { once: true }));

    let seq = 0;
    const pending = new Map();
    const waiters = [];
    ws.addEventListener('message', (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.id && pending.has(msg.id)) {
            const { res, rej } = pending.get(msg.id);
            pending.delete(msg.id);
            msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
        } else if (msg.method) {
            for (const w of waiters.filter((x) => x.method === msg.method)) {
                waiters.splice(waiters.indexOf(w), 1);
                w.res(msg.params);
            }
        }
    });

    const send = (method, params = {}) => new Promise((res, rej) => {
        const id = ++seq;
        pending.set(id, { res, rej });
        ws.send(JSON.stringify({ id, method, params }));
    });
    const once = (method) => new Promise((res) => waiters.push({ method, res }));
    const evaluate = async (expression) => {
        const out = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (out.exceptionDetails) throw new Error(out.exceptionDetails.exception?.description || 'JS error');
        return out.result?.value;
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

    const close = async () => {
        ws.close();
        proc.kill();
        await sleep(600);
        try { rmSync(profile, { recursive: true, force: true }); } catch { /* abaikan */ }
    };

    return { send, once, evaluate, close, width };
}

export function makeHelpers(page, { baseUrl, outDir }) {
    mkdirSync(outDir, { recursive: true });

    async function go(path) {
        const loaded = page.once('Page.loadEventFired');
        await page.send('Page.navigate', { url: baseUrl + path });
        await loaded;
        await sleep(900);
    }

    async function shot(name, { full = true, maxHeight = 2400 } = {}) {
        let clip;
        if (full) {
            const h = await page.evaluate(`Math.min(document.documentElement.scrollHeight, ${maxHeight})`);
            clip = { x: 0, y: 0, width: page.width, height: h, scale: 1 };
        }
        const { data } = await page.send('Page.captureScreenshot', {
            format: 'png',
            captureBeyondViewport: true,
            ...(clip ? { clip } : {}),
        });
        writeFileSync(join(outDir, name + '.png'), Buffer.from(data, 'base64'));
        console.log('Captured:', name + '.png');
    }

    return { go, shot };
}
