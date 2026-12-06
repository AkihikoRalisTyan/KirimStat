// Gabungkan docs/panduan/*.html lalu cetak ke PDF via Chrome headless.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, sleep } from './cdp.mjs';

const dir = resolve('docs/panduan');
const parts = readdirSync(dir).filter((f) => /^\d+-.*\.html$/.test(f)).sort();
const css = readFileSync(join(dir, 'style.css'), 'utf8');
const body = parts.map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');

const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Panduan Presentasi KirimStat</title><style>${css}</style></head><body>${body}</body></html>`;
const htmlPath = join(dir, '_panduan.html');
writeFileSync(htmlPath, html);

const page = await launch({
    chromePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    port: 9336,
});
try {
    const loaded = page.once('Page.loadEventFired');
    await page.send('Page.navigate', { url: pathToFileURL(htmlPath).href });
    await loaded;
    await page.evaluate(`Promise.all([...document.images].map((i) => i.complete ? 1 : new Promise((r) => { i.onload = i.onerror = r; })))`);
    await sleep(500);

    const { data } = await page.send('Page.printToPDF', {
        printBackground: true,
        preferCSSPageSize: true,
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#71717a;">KirimStat &bull; Panduan Presentasi &bull; Halaman <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
    });
    const out = resolve('docs/Panduan-Presentasi-KirimStat.pdf');
    writeFileSync(out, Buffer.from(data, 'base64'));
    const missing = await page.evaluate(`[...document.images].filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src'))`);
    console.log('PDF:', out, 'images missing:', JSON.stringify(missing));
} finally {
    await page.close();
}
