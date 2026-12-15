const { existsSync, readFileSync, readdirSync, writeFileSync }=require('node:fs');
const { join }=require('node:path');
const root=process.argv[2];
if (!root) throw new Error('Indica carpeta evidence de la fase 019.');
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const json=file=>existsSync(join(root,file))?JSON.parse(readFileSync(join(root,file),'utf8')):null;
const format=(number,digits=2)=>Number.isFinite(number)?number.toLocaleString('es-PE',{maximumFractionDigits:digits}):'—';
const matrix=json('extreme/matrix/matrix.json')||[];
const absoluteBaseline=[
  {label:'019 · contención original',file:'main/runs.json'},
  {label:'019 · última entrada',file:'last-seat/runs.json'},
  {label:'019 · repetición 500',file:'retake-500/runs.json'},
  {label:'Extensión · smoke',file:'extreme/smoke/runs.json'},
  ...[1,2,3].map(index=>({label:'Llegadas escalonadas '+index,file:'extreme/paced-'+index+'/runs.json'})),
  ...[1,2,3].map(index=>({label:'Linux · 2 réplicas · '+index,file:'extreme/linux/linux-2-'+index+'/runs.json'})),
  ...[1,2,3].map(index=>({label:'Linux · 2 fallos de sonda · '+index,file:'extreme/linux-probe2/linux-2-'+index+'/runs.json'})),
  ...[1,2,3].map(index=>({label:'Linux · plazo 10 s · '+index,file:'extreme/linux-timeout10/linux-2-'+index+'/runs.json'})),
  ...[1,2,3].map(index=>({label:'Linux · 20 en vuelo · '+index,file:'extreme/linux-bounded/linux-2-'+index+'/runs.json'})),
  ...[1,2,3].map(index=>({label:'Linux · confirmación tras carga · '+index,file:'extreme/linux-bounded-quiet/linux-2-'+index+'/runs.json'})),
  {label:'Linux · exploración 1000 VU',file:'extreme/linux-bounded-1000/linux-2-1/runs.json'},
];
const experiments=[...absoluteBaseline,...matrix.map(item=>({label:item.folder,file:'extreme/matrix/'+item.folder+'/runs.json'}))];
const runs=experiments.flatMap(experiment=>(json(experiment.file)||[]).map(row=>({...row,...experiment})));
const reads=[
  ['Lectura normal 50','read-steady-50/read.json'],['Pico experimental 2500','spike-read-2500/read.json'],
  ['Resistencia 30 min','soak-baseline/read.json'],['Llegadas controladas 100/s','extreme/arrival-read/read.json'],
].map(([label,file])=>({label,file,metrics:json(file)?.metrics}));
const processFolders=[...new Set([...experiments.map(({file})=>file.replace(/\/runs\.json$/,'')),
  'extreme/linux','extreme/linux-probe2','extreme/linux-timeout10','extreme/linux-bounded',
  'extreme/linux-bounded-quiet','extreme/linux-bounded-1000','extreme/arrival-read'])];
const processPaths=processFolders.flatMap(folder=>{
  return existsSync(join(root,folder))?readdirSync(join(root,folder)).filter(name=>/^process-\d+\.jsonl$/.test(name)).map(name=>folder+'/'+name):[];
});
const observations=processPaths.map(file=>{
  const samples=readFileSync(join(root,file),'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);
  const peak=key=>samples.length?Math.max(...samples.map(sample=>sample[key]??0)):null;
  const rss=peak('rss');
  const poolMax=key=>samples.some(row=>row.pools?.length)?Math.max(0,...samples.flatMap(row=>(row.pools||[]).map(pool=>pool[key]||0))):null;
  const acquisition=samples.some(row=>row.pg)?Math.max(...samples.map(row=>row.pg?.acquisitionMaxMs||0)):null;
  return {file,cpu:peak('cpuPercent'),rss:rss===null?null:rss/1048576,lag:peak('lagP95Ms'),active:peak('maxActive'),sockets:peak('distinctSockets'),
    acquisition,connections:poolMax('total'),waiting:poolMax('waiting')};
});
const chartKeys=[['p95','p95 de reserva (ms)'],['httpRps','Solicitudes por segundo'],['technical','Errores técnicos']];
const charts=chartKeys.map(([key,label])=>{
  const measured=runs.filter(row=>Number.isFinite(row[key]));
  const max=Math.max(1,...measured.map(row=>row[key]));
  return `<section><h2>${label}</h2>${measured.map(row=>`<div class="bar"><span>${escape(row.label)} · ${row.size} VU</span><meter min="0" max="${max}" value="${row[key]}"></meter><span>${format(row[key])}</span></div>`).join('')}</section>`;
}).join('');
const tables=(headers,rows)=>`<div class="scroll"><table><thead><tr>${headers.map(value=>'<th>'+value+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(value=>'<td>'+value+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
const links=['integrity/integrity.json','resilience/resilience.json','runtime-samples.jsonl','main/resources.jsonl',
  'azure-readonly.json','jest-regression.txt','extreme/sql.txt','extreme/azure-readonly.json','extreme/matrix/matrix.json',
  'extreme/transport/runs.json','extreme/transport-paced/runs.json','extreme/windows-node.json','extreme/linux-node.json','extreme/linux/runtime-image.txt',
  'extreme/jest.txt','extreme/jest-repeat.txt','extreme/e2e-local.txt','extreme/proxy-test.txt','extreme/integrity-100/integrity.json',
  'extreme/chaos/resilience.json','extreme/chaos/chaos-read.json'].filter(file=>existsSync(join(root,file)));
const artifacts=links.map(file=>'<li><a href="'+escape(file)+'">'+escape(file)+'</a></li>').join('');
const stable=Math.max(0,...runs.filter(row=>row.exitCode===0 && row.oversold===0 && row.technical===0).map(row=>row.size));
const testFile=['extreme/jest-repeat.txt','extreme/jest.txt','jest-regression.txt'].find(file=>existsSync(join(root,file)));
const testLog=testFile?readFileSync(join(root,testFile),'utf8'):'';
const testSummary=testLog.replace(/\u001b\[[\d;]*m/g,'').split(/\r?\n/)
  .filter(line=>/^All files |^Test Suites:|^Tests:/.test(line));
const faultRows=['resilience/resilience.json','extreme/chaos/resilience.json'].flatMap(file=>{
  const evidence=json(file);
  if (!evidence?.results) return [];
  const phases=[...new Set(evidence.results.map(item=>item.phase))];
  return phases.map(phase=>{
    const probes=evidence.results.filter(item=>item.phase===phase);
    const firstOk=probes.find(item=>item.status===200);
    return [`<a href="${escape(file)}">${escape(phase)}</a>`,probes.length,
      probes.filter(item=>item.status!==200).length,
      format(firstOk?Date.parse(firstOk.time)-Date.parse(probes[0].time):null)];
  });
});
writeFileSync(join(root,'dashboard.html'),`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AFORO · Laboratorio 019</title><style>
body{margin:0 auto;max-width:74rem;padding:1.5rem;background:#101114;color:#f4f0e8;font:1rem/1.55 system-ui}a{color:#d8f36a}h1,h2{line-height:1.05}h1{font-size:clamp(2rem,6vw,4rem)}section{border-top:1px solid #47484e;padding:1.2rem 0}.bar{display:grid;grid-template-columns:minmax(9rem,1fr) minmax(5rem,2fr) 5rem;gap:.5rem;align-items:center}meter{width:100%}.scroll{overflow:auto}pre{white-space:pre-wrap;overflow-wrap:anywhere}li{overflow-wrap:anywhere}table{border-collapse:collapse;width:100%;white-space:nowrap}th,td{padding:.45rem;border-bottom:1px solid #47484e;text-align:left}.bad{color:#ff8b77}nav{display:flex;flex-wrap:wrap;gap:1rem}
</style><header><h1>AFORO / Rendimiento</h1><p>Capacidad máxima de una oleada observada sin errores técnicos ni sobreventa: ${stable||'sin evidencia'} VU. Consulta repeticiones y duración antes de extrapolar.</p><nav><a href="#contencion">Contención</a><a href="#lectura">Lectura</a><a href="#recursos">Recursos</a><a href="#evidencias">Evidencias</a></nav></header>
<section id="contencion"><h2>Contención por corrida</h2>${tables(['Corrida','VU','Réplicas','p50 ms','p95 ms','p99 ms','req/s','Técnicos','TCP','Aforo','Sobreventa'],runs.map(row=>[
`<a href="${escape(row.file)}">${escape(row.label)}</a>`,row.size,row.replicas??'—',format(row.p50),format(row.p95),format(row.p99),format(row.httpRps),`<span class="${row.technical?'bad':''}">${format(row.technical)}</span>`,format(row.tcpRefused),format(row.business),format(row.oversold),
]))}${matrix.some(item=>!existsSync(join(root,'extreme/matrix',item.folder,'runs.json')))?`<p>Sin medición por fallo de arranque en la matriz: ${matrix.filter(item=>!existsSync(join(root,'extreme/matrix',item.folder,'runs.json'))).map(item=>escape(item.folder)+' (salida '+Number(item.exitCode)+')').join(', ')}.</p>`:''}</section>${charts}
<section id="lectura"><h2>Lectura</h2>${tables(['Corrida','Solicitudes','req/s','p50 ms','p95 ms','p99 ms','Error técnico %'],reads.map(({label,file,metrics})=>[
metrics?`<a href="${escape(file)}">${label}</a>`:label+' · pendiente',format(metrics?.http_reqs?.count),format(metrics?.http_reqs?.rate),
format(metrics?.http_req_duration?.med),format(metrics?.http_req_duration?.['p(95)']),format(metrics?.http_req_duration?.['p(99)']),
format(metrics?metrics.http_req_failed.value*100:null),
]))}</section>
<section id="recursos"><h2>Recursos por proceso</h2><p>Máximos de muestras de dos segundos. CPU al 100 % equivale a un núcleo. Los sockets son acumulados y la actividad es el máximo simultáneo observado.</p>${tables(['Muestra','CPU %','RSS MiB','EL p95 ms','Solicitudes activas','Sockets observados','Pool total','Pool en espera','Adquisición máxima ms'],observations.map(row=>[
`<a href="${escape(row.file)}">${escape(row.file)}</a>`,format(row.cpu),format(row.rss),format(row.lag),format(row.active),format(row.sockets),format(row.connections),format(row.waiting),format(row.acquisition),
]))}</section><section id="resiliencia"><h2>Resiliencia</h2><p>Desde el primer probe de la ventana, sin la duración del comando de reinicio.</p>${tables(['Fase','Probes','Fallos','Primer 200 (ms)'],faultRows)}</section>
<section id="pruebas"><h2>Pruebas y cobertura</h2>${testSummary.length?`<pre>${escape(testSummary.join('\n'))}</pre>`:'<p>Sin resultados finales disponibles.</p>'}</section>
<section id="evidencias"><h2>Evidencias y limitaciones</h2><ul>${artifacts}</ul><p>Resultados locales. El objetivo de disponibilidad de producción es 99,9 %. Consulta el informe de la fase para los ensayos pendientes y las diferencias de metodología.</p></section></html>`);
