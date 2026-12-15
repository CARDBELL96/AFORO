import { defineConfig } from 'vite';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const labRoot = fileURLToPath(new URL('.', import.meta.url));
const frontendImgDir = resolve(labRoot, '../frontend/public/img');

const MIME = {
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function serveFrontendImg() {
  const middleware = (req, res, next) => {
    const rawUrl = req.url?.split('?')[0] ?? '';
    if (!rawUrl.startsWith('/img/')) return next();
    const rel = decodeURIComponent(rawUrl.slice('/img/'.length));
    const file = resolve(frontendImgDir, rel);
    if (!file.startsWith(frontendImgDir) || !existsSync(file) || !statSync(file).isFile()) {
      return next();
    }
    res.setHeader('Content-Type', MIME[extname(file).toLowerCase()] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    createReadStream(file).pipe(res);
  };

  return {
    name: 'aforo-lab-frontend-img-readonly',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
    async closeBundle() {
      if (existsSync(frontendImgDir)) {
        await cp(frontendImgDir, join(labRoot, 'dist/img'), { recursive: true, force: true });
      }
    },
  };
}

export default defineConfig({
  envDir: false,
  envPrefix: 'LAB_PUBLIC_',
  plugins: [serveFrontendImg()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(labRoot, 'index.html'),
        web11: resolve(labRoot, 'web-1-1.html'),
      },
    },
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
