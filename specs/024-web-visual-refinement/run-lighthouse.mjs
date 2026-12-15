import { spawn, execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const OUT = 'specs/024-web-visual-refinement/evidencias/estabilizacion';
const BASE = 'http://127.0.0.1:4174';

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
async function waitForServer(url, ms = 20000) {
  const s = Date.now();
  while (Date.now() - s < ms) {
    try { if ((await fetch(url)).ok) return; } catch {}
    await sleep(300);
  }
  throw new Error('Server timeout');
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const chromePath = chromium.executablePath();
  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4174', '--strictPort'], {
    cwd: 'frontend',
    shell: true,
    stdio: 'pipe',
  });

  try {
    await waitForServer(BASE);

    const runLH = (preset, outFile) => {
      const args = [
        '--yes', 'lighthouse', `${BASE}/`,
        '--output=json',
        `--output-path=${outFile}`,
        '--only-categories=performance,accessibility,best-practices,seo',
        '--chrome-flags=--headless=new --no-sandbox',
        '--quiet',
      ];
      if (preset === 'desktop') args.push('--preset=desktop');
      execFileSync('npx', args, {
        env: { ...process.env, CHROME_PATH: chromePath },
        stdio: 'inherit',
        shell: true,
        timeout: 120000,
      });
    };

    const desktopPath = `${OUT}/lighthouse-desktop.json`;
    const mobilePath = `${OUT}/lighthouse-mobile.json`;
    runLH('desktop', desktopPath);
    runLH('mobile', mobilePath);

    const extract = async (p) => {
      const d = JSON.parse(await readFile(p, 'utf8'));
      const c = d.categories;
      const a = d.audits;
      return {
        performance: Math.round((c.performance?.score || 0) * 100),
        accessibility: Math.round((c.accessibility?.score || 0) * 100),
        bestPractices: Math.round((c['best-practices']?.score || 0) * 100),
        seo: Math.round((c.seo?.score || 0) * 100),
        fcp: a['first-contentful-paint']?.displayValue,
        lcp: a['largest-contentful-paint']?.displayValue,
        tbt: a['total-blocking-time']?.displayValue,
        cls: a['cumulative-layout-shift']?.displayValue,
        speedIndex: a['speed-index']?.displayValue,
      };
    };

    const summary = {
      timestamp: new Date().toISOString(),
      target: `${BASE}/`,
      chromePath,
      desktop: await extract(desktopPath),
      mobile: await extract(mobilePath),
    };
    await writeFile(`${OUT}/lighthouse-summary.json`, JSON.stringify(summary, null, 2) + '\n');
    console.log('LIGHTHOUSE_SUMMARY:', JSON.stringify(summary, null, 2));
  } finally {
    server.kill('SIGTERM');
  }
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
