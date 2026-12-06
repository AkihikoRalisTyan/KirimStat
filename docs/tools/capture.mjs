// Ambil screenshot semua halaman & fitur KirimStat dari vite preview.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { launch, makeHelpers, sleep } from './cdp.mjs';

const port = 4178;
const baseUrl = `http://127.0.0.1:${port}`;

// Jalankan vite preview secara lokal
const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--host', '127.0.0.1'], {
    shell: true,
    stdio: 'ignore',
});

// Tunggu server aktif
for (let i = 0; i < 40; i++) {
    try {
        const res = await fetch(baseUrl);
        if (res.ok) break;
    } catch { /* tunggu */ }
    await sleep(300);
}

const page = await launch({
    chromePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    port: 9335,
    width: 1400,
    height: 900,
});
const { go, shot } = makeHelpers(page, { baseUrl, outDir: resolve('docs/screenshots') });
const js = page.evaluate;

const clickByText = (text) => js(`(() => {
    const btns = [...document.querySelectorAll('button, label')];
    const target = btns.find((el) => el.textContent && el.textContent.includes(${JSON.stringify(text)}));
    if (!target) throw new Error('Tombol tidak ditemukan: ' + ${JSON.stringify(text)});
    target.click();
})()`);

try {
    await go('/');
    await sleep(600);

    // 1. Tab 1 - Langkah 1 (Default)
    await shot('01-step1-pilot', { full: true });

    // 2. Tab 1 - Langkah 2 (Caterpillar 100 percobaan)
    await clickByText('2. Simulasi 100');
    await sleep(700);
    await shot('02-step2-caterpillar', { full: true });

    // 3. Tab 1 - Langkah 2 dengan Bandingkan Salah Pakai Z aktif
    await clickByText('Bandingkan jika salah pakai Z');
    await sleep(700);
    await shot('03-step2-wrong-z', { full: true });

    // 4. Tab 1 - Langkah 3 (Kurva Ukuran Sampel & Perencana Anggaran)
    await clickByText('3. Hitung Ukuran Sampel');
    await sleep(700);
    await shot('04-step3-precision', { full: true });

    // 5. Tab 2 - Kalkulator Data
    await clickByText('Kalkulator Data');
    await sleep(800);
    await shot('05-tab2-calculator', { full: true });

    // 6. Tab 3 - Lab Teori Penduga
    await clickByText('Lab Teori Penduga');
    await sleep(1000);
    await shot('06-tab3-lab', { full: true, maxHeight: 2800 });
} finally {
    await page.close();
    server.kill();
}
console.log('All screenshots captured.');
