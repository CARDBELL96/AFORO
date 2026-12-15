const { readdir, readFile, writeFile }=require('node:fs/promises');
const { join }=require('node:path');
const root=process.argv[2]||'specs/026-performance-and-concurrency/evidence';
const round=(n)=>typeof n==='number'?Math.round(n*100)/100:null;
const escape=(value)=>String(value??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
async function main(){
  const files=await readdir(root);
  const list=files.filter(n=>n!=='a-smoke.json'&&/^([abc]-|integrity-|restart-).+\.json$/.test(n));
  const schedules=(await Promise.all(files.filter(name=>/^schedule-.+\.json$/.test(name))
    .map(async name=>JSON.parse(await readFile(join(root,name),'utf8'))))).flat();
  const rows=[];
  const endpoints=[];
  for(const file of list){
    const record=JSON.parse(await readFile(join(root,file),'utf8'));
    const {metrics:m,state}=record;
    if(!m||!state)continue;
    const value=(key,part)=>round(m[key]?.values?.[part]);
    const scenario=file.replace(/\.json$/,'');
    const started=Number(scenario.match(/-(\d{13})$/)?.[1]);
    const stage=schedules.find(run=>scenario.startsWith(run.id+'-')&&Number.isFinite(started)&&
      started>=Date.parse(run.start)&&started<=Date.parse(run.end));
    for(const metric of Object.keys(m)){
      const match=/^http_req_duration\{name:([a-z-]+)\}$/.exec(metric);
      if(!match)continue;
      const endpoint=match[1];
      const requests=value(`http_reqs{name:${endpoint}}`,'count');
      if(requests)endpoints.push([scenario,endpoint,requests,value(metric,'med'),value(metric,'p(90)'),
        value(metric,'p(95)'),value(metric,'p(99)'),value(metric,'max')]);
    }
    rows.push({scenario,exit_code:stage?.exitCode??null,scheduled_vus_or_rate:stage?.vus??null,
      duration_s:round(state.testRunDurationMs/1000),
      vus_observed:value('vus','max'),vus_allocated:value('vus_max','max'),
      iterations:value('iterations','count'),http_requests:value('http_reqs','count'),rps:value('http_reqs','rate'),
      read_p50:value('read_ms','med'),read_p90:value('read_ms','p(90)'),read_p95:value('read_ms','p(95)'),
      read_p99:value('read_ms','p(99)'),read_max:value('read_ms','max'),
      write_p50:value('transaction_ms','med'),write_p90:value('transaction_ms','p(90)'),write_p95:value('transaction_ms','p(95)'),
      write_p99:value('transaction_ms','p(99)'),write_max:value('transaction_ms','max'),
      technical_pct:m.technical?.type==='rate'?Number((m.technical.values.rate*100).toFixed(4)):null,
      technical_count:m.technical?.type==='counter'?value('technical','count'):value('technical','passes'),
      dropped:value('dropped_iterations','count'),rate_limited:value('rate_limits','count')??value('rate_limited','count'),
      payments_ok:value('demo_payments_ok','count'),
      accepted:value('responses_accepted','count'),commercial:value('commercial','count')??value('responses_expected_rejection','count')});
  }
  if(!rows.length)throw new Error('No hay resultados de k6.');
  const columns=Object.keys(rows[0]);
  for(const scheduled of schedules){
    if(rows.some(row=>row.scenario.startsWith(scheduled.id+'-')&&Number(row.scenario.slice(scheduled.id.length+1))>=Date.parse(scheduled.start)&&
      Number(row.scenario.slice(scheduled.id.length+1))<=Date.parse(scheduled.end))) continue;
    rows.push({...Object.fromEntries(columns.map(key=>[key,null])),scenario:scheduled.id,
      exit_code:scheduled.exitCode,scheduled_vus_or_rate:scheduled.vus});
  }
  await writeFile(join(root,'matrix.json'),JSON.stringify(rows,null,2)+'\n');
  await writeFile(join(root,'matrix.csv'),columns.join(',')+'\n'+rows.map(row=>columns.map(key=>row[key]??'').join(',')).join('\n')+'\n');
  if(endpoints.length)await writeFile(join(root,'scenario-endpoints.csv'),
    'scenario,endpoint,requests,p50_ms,p90_ms,p95_ms,p99_ms,max_ms\n'+endpoints.map(row=>row.join(',')).join('\n')+'\n');
  const resourceFile=await readFile(join(root,'resource-peaks.json'),'utf8').catch(()=>'[]');
  const resourceRows=JSON.parse(resourceFile);
  const resourceBars=resourceRows.map(row=>`<div class="bar"><span>${escape(row.id)}</span><meter min="0" max="400" value="${row.generatorCpuPct??0}"></meter><b>${escape(row.generatorCpuPct)}</b></div>`).join('');
  const memoryBars=resourceRows.map(row=>`<div class="bar"><span>${escape(row.id)}</span><meter min="0" max="2048" value="${row.generatorMemoryMiB??0}"></meter><b>${escape(row.generatorMemoryMiB)}</b></div>`).join('');
  const graphs=[['rps','Solicitudes por segundo'],['read_p95','p95 de lecturas en ms'],['write_p95','p95 transaccional en ms'],['technical_pct','Errores técnicos (%)']];
  const chart=graphs.map(([key,label])=>{
    const usable=rows.filter(item=>item[key]!==null);
    const max=Math.max(1,...usable.map(row=>row[key]));
    return `<section><h2>${label}</h2>${usable.map(row=>`<div class="bar"><span>${escape(row.scenario)}</span><meter min="0" max="${max}" value="${row[key]}"></meter><b>${row[key]}</b></div>`).join('')}</section>`;
  }).join('');
  await writeFile(join(root,'report.html'),`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>AFORO · Rendimiento 026</title><style>body{margin:2rem;background:#121417;color:#f0f2ed;font-family:system-ui}a{color:#d8f36a}.charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:1rem}section{padding:1rem;border:1px solid #546052}.bar{display:grid;grid-template-columns:minmax(14ch,1fr) 2fr 8ch;align-items:center;gap:.5rem;margin:.3rem}meter{width:100%;accent-color:#d8f36a}.table{overflow:auto}td,th{padding:.45rem;border-bottom:1px solid #50565e;text-align:left;white-space:nowrap}</style><main><h1>Rendimiento AFORO · Fase 026</h1><p>Mediciones locales de k6. Una celda vacía indica que k6 no publicó esa métrica.</p><p><a href="matrix.csv">Descargar CSV</a> · <a href="matrix.json">Resultados JSON</a></p><div class="charts">${chart}<section><h2>Pico de CPU del generador (%)</h2>${resourceBars}</section><section><h2>Pico de RAM del generador (MiB)</h2>${memoryBars}</section></div><div class="table"><table><thead><tr>${columns.map(key=>'<th>'+escape(key)+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+columns.map(key=>'<td>'+escape(row[key])+'</td>').join('')+'</tr>').join('')}</tbody></table></div></main></html>`);
  console.log('Escenarios incorporados:',rows.length);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
