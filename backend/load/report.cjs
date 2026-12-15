const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const directory = process.argv[2];
if (!directory) throw new Error('Indica el directorio de evidencias.');
const rows = JSON.parse(readFileSync(join(directory, 'runs.json'), 'utf8'));
const charts = [['p50','p95','p99'], ['httpRps'], ['technical']];
const plots = charts.map(keys => {
  const limit = Math.max(1, ...rows.flatMap(row => keys.map(key => Number(row[key]) || 0)));
  return `<h2>${keys.join(' · ')}</h2>${rows.map(row => `<p>${Number(row.size)} VU ${keys.map(key => Number.isFinite(row[key]) ? `<meter min="0" max="${limit}" value="${row[key]}"></meter> ${row[key].toFixed(2)}` : 'sin medición').join(' ')}</p>`).join('')}`;
}).join('');
writeFileSync(join(directory, 'index.html'), `<!doctype html><html lang="es"><meta charset="utf-8"><title>AFORO · Rendimiento local</title><style>body{max-width:65rem;margin:2rem auto;padding:0 1rem;font:1rem system-ui;background:#101114;color:#f4f0e8}meter{width:8rem}a{color:#d8f36a}</style><h1>AFORO · Rendimiento local</h1><a href="runs.json">Datos medidos e invariantes SQL</a>${plots}</html>`);
