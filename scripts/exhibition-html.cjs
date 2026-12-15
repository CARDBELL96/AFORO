const { writeFileSync, existsSync } = require('node:fs');
const { join, resolve } = require('node:path');

const escape = value => String(value ?? '—').replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const statuses = ['aprobada', 'fallida', 'omitida', 'pendiente'];
const ms = value => Number.isFinite(value) ? `${value.toLocaleString('es-PE')} ms` : '—';
const percent = value => Number.isFinite(value) ? `${value.toLocaleString('es-PE')} %` : '—';

module.exports = ({ report, groups, coverage, metadata, file, log }) => {
  const navigation = [
    ['Pruebas unitarias e integración', '#suites'],
    ['Playwright · escenarios y evidencias', '../e2e/index.html'],
    ['Cobertura HTML', '../coverage/index.html'],
    ['JSON de cobertura', '../coverage/coverage-summary.json'],
    ['LCOV', '../coverage/lcov.info'],
  ].filter(([, href]) => href.startsWith('#') || existsSync(resolve(report, href)));
  const dashboards = Object.entries(groups).map(([group, rows]) => {
    const files = Map.groupBy(rows, row => row.file);
    return `<article><h3>${escape(group)}</h3><div class="metrics">${statuses.map(status =>
      `<div><strong class="${status}">${rows.filter(row => row.status === status).length}</strong><span>${status}s</span></div>`).join('')}</div>
      <p>${rows.length ? 'Duración acumulada · ' + ms(rows.reduce((total, row) => total + (row.ms ?? 0), 0)) : 'Sin resultados de ejecución.'}</p>
      ${[...files].map(([file, tests]) => `<details><summary>${escape(file)} · ${tests.length}</summary>
      <div class="table"><table><thead><tr><th>Prueba</th><th>Resultado</th><th>Duración</th></tr></thead><tbody>
      ${tests.map(row => `<tr><td>${escape(row.title)}${row.reason ? `<small>${escape(row.reason)}</small>` : ''}</td>
      <td class="${escape(row.status)}">${escape(row.status)}</td><td>${ms(row.ms)}</td></tr>`).join('')}</tbody></table></div></details>`).join('')}
      </article>`;
  }).join('');
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AFORO · Resultados de pruebas</title>
<style>
:root{color-scheme:dark;--carbon:#101114;--panel:#1a1c22;--line:#373942;--cream:#f4f0e8;--lime:#d8f36a;--coral:#ff5538;--muted:#bbb9b2}
*{box-sizing:border-box}body{margin:0;background:var(--carbon);color:var(--cream);font-family:system-ui,sans-serif}
main{max-width:1220px;margin:auto;padding:clamp(16px,4vw,52px)}header{border-bottom:1px solid var(--line);padding-bottom:24px}
h1{font-size:clamp(2.2rem,7vw,5rem);line-height:1;margin:12px 0 18px;letter-spacing:-.055em}
.brand{color:var(--coral);font-weight:900;letter-spacing:.13em}p,small{color:var(--muted);line-height:1.6}small{display:block}
nav{display:flex;flex-wrap:wrap;gap:10px;margin:20px 0}a{color:var(--lime);text-underline-offset:.25em}
nav a{border:1px solid var(--line);border-radius:999px;padding:8px 14px}a:focus-visible,summary:focus-visible{outline:2px solid var(--lime);outline-offset:4px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,350px),1fr));gap:14px}
article{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:18px}h2{margin-top:32px}h3{margin-top:0}
.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.metrics strong,.metrics span{display:block}
.metrics strong{font-size:clamp(1.3rem,3vw,2.1rem)}.metrics span{font-size:.75rem;color:var(--muted)}
.aprobada{color:var(--lime)}.fallida{color:#ff816b}.omitida,.pendiente{color:#ecd48c}
details{border-top:1px solid var(--line);padding:10px 0}summary{cursor:pointer;overflow-wrap:anywhere}
.table{overflow:auto}table{width:100%;border-collapse:collapse;font-size:.86rem}td,th{padding:8px;text-align:left;border-bottom:1px solid var(--line)}code{overflow-wrap:anywhere}
</style></head><body><main>
<header><div class="brand">AFORO</div><h1>Resultados de pruebas</h1>
<p><time datetime="${escape(metadata.date)}">${escape(metadata.date)}</time> · ${escape(metadata.environment)}<br>
Rama ${escape(metadata.branch)} · commit base <code>${escape(metadata.commit)}</code>${metadata.dirty ? ' · incluye cambios locales' : ''}</p></header>
<nav aria-label="Reportes">${navigation.map(([label, href]) => `<a href="${href}">${escape(label)}</a>`).join('')}</nav>
${coverage ? `<h2>Cobertura API Core</h2><article class="metrics">
${[['Sentencias','statements'],['Ramas','branches'],['Funciones','functions'],['Líneas','lines']].map(([label,key]) =>
  `<div><strong>${percent(coverage[key]?.pct)}</strong><span>${label}</span></div>`).join('')}</article>` : ''}
<h2 id="suites">Resultados por componente</h2><p>Las integraciones se incluyen también en la suite completa de API Core. Las omisiones de la ejecución sin servicios identifican casos que requieren infraestructura local.</p>
<div class="grid">${dashboards}</div>
<h2>Entorno y alcance</h2><p>Los casos integrados requieren PostgreSQL y Redis locales. Se usan esquemas de ensayo y pagos simulados. La acreditación externa de Mercado Pago queda fuera del E2E local. Los archivos multimedia y trazas de diagnóstico se conservan en local.</p>
${log.length ? `<details><summary>Etapas de esta ejecución</summary><ul>${log.map(step => `<li>${escape(step.name)} · ${step.ok ? 'OK' : 'Error'} · ${ms(step.ms)}</li>`).join('')}</ul></details>` : ''}
</main></body></html>`;
  writeFileSync(join(report, file), html, 'utf8');
  console.log(`Informe: ${join(report, file)}`);
};
