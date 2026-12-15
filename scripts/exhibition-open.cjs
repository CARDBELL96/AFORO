const { spawn } = require('node:child_process');
const { existsSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const reports = { coverage: 'coverage/index.html', report: 'report/index.html', unit: 'report/unit.html' };
const selected = reports[process.argv[2]];
if (!selected) throw new Error('Informe desconocido.');
const file = resolve(__dirname, '..', 'test-results', selected);
if (!existsSync(file)) throw new Error('Genera primero el informe con npm run demo:tests.');
const url = pathToFileURL(file).href;
const [command, args] = process.platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]]
  : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
spawn(command, args, { stdio: 'ignore', detached: true }).on('error', () => console.log(url)).unref();
