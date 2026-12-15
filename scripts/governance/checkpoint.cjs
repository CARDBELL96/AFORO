const { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } = require('node:fs');
const { basename, dirname, isAbsolute, relative, resolve } = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');

const ids = Array.from({ length: 10 }, (_, index) => 'G' + String(index+1).padStart(2,'0'));
const profiles = {
  governance: {required:['G01','G03','G10'], automatic:{G03:['node','--test','scripts/governance/checkpoint.test.cjs']}},
  docs: {required:['G01','G10'],automatic:{}},
  backend: {required:['G01','G02','G03','G04','G06','G07','G10'],automatic:{
    G02:['npm','--prefix','backend','run','build'],G04:['npm','--prefix','backend','run','check'],
  }},
  performance: {required:['G01','G02','G03','G04','G06','G07','G08','G10'],automatic:{
    G02:['npm','--prefix','backend','run','build'],G04:['npm','--prefix','backend','run','check'],
  }},
  visual: {required:['G01','G02','G03','G05','G09','G10'],automatic:{}},
};
const requiredText = (value, label) => {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Falta '+label+'.');
  return value;
};
function validate(config) {
  const profile=profiles[config.profile];
  if (!profile || !Array.isArray(config.criteria) || !config.criteria.length) throw new Error('Perfil o criterios inválidos.');
  const gates=config.gates || {};
  const seen=new Set();
  for (const entry of config.criteria) {
    requiredText(entry.id,'ID de criterio');
    if (seen.has(entry.id)) throw new Error('Criterio repetido.');
    seen.add(entry.id);
    requiredText(entry.requirement,'requisito');
    if (!ids.includes(entry.gate) || !gates[entry.gate]?.required) throw new Error('Cada criterio exige una compuerta obligatoria.');
  }
  for (const id of ids) {
    const gate=gates[id];
    if (gate?.required === true) {
      if (!config.criteria.some(entry => entry.gate===id)) throw new Error('Sin criterio para '+id);
    } else {
      if (profile.required.includes(id)) throw new Error('Compuerta obligatoria omitida: '+id);
      requiredText(gate?.reason,'justificación de '+id);
    }
  }
  if (config.profile==='visual' && config.humanReview!==true) throw new Error('Visual exige revisión humana.');
  if (!Number.isInteger(config.maxIterations) || config.maxIterations<1 || config.maxIterations>30) throw new Error('Presupuesto de iteraciones inválido.');
  if (!Number.isInteger(config.timeoutMs) || config.timeoutMs<1000 || config.timeoutMs>1800000) throw new Error('Tiempo máximo inválido.');
  return config;
}
function evidencePath(root, path) {
  if (typeof path !== 'string' || isAbsolute(path)) return null;
  const target=resolve(root,path);
  const difference=relative(root,target);
  if (!difference || difference.startsWith('..') || isAbsolute(difference)) return null;
  if (!existsSync(target) || !statSync(target).isFile() || !statSync(target).size) return null;
  const physical=relative(realpathSync(root),realpathSync(target));
  return physical.startsWith('..') || isAbsolute(physical) ? null : target;
}
function create(config) {
  return {version:1,config:validate(config),status:'PENDING',history:[],results:{},criteria:{},reviews:{},issues:[]};
}
function save(file,state) {
  mkdirSync(dirname(file),{recursive:true});
  const temp=file+'.'+randomUUID()+'.tmp';
  writeFileSync(temp,JSON.stringify(state,null,2)+'\n',{flag:'wx'});
  renameSync(temp,file);
}
function missing(state,root) {
  const valid=item => item?.status==='PASS' && evidencePath(root,item.evidence);
  return [
    ...ids.filter(id => state.config.gates[id].required && !valid(state.results[id])),
    ...state.config.criteria.filter(item => !valid(state.criteria[item.id])).map(item => item.id),
  ];
}
function close(state,root) {
  if (state.status==='BLOCKED') return false;
  if (missing(state,root).length) { state.status='FAILED_VALIDATION'; return false; }
  if (state.config.humanReview && !evidencePath(root,state.reviews.human?.evidence)) {
    state.status='AWAITING_HUMAN_REVIEW'; return false;
  }
  state.status='DONE';
  return true;
}
function record(state, kind, id, status, evidence, root) {
  if (!['PASS','FAIL'].includes(status) || !evidencePath(root,evidence)) throw new Error('Indica PASS o FAIL y un artefacto existente.');
  if (kind==='gate' && (!state.config.gates[id]?.required || profiles[state.config.profile].automatic[id])) throw new Error('Usa run para compuertas automáticas. Las no aplicables no reciben resultado.');
  if (kind==='criterion' && !state.config.criteria.some(item => item.id===id)) throw new Error('Criterio desconocido.');
  const item={status,evidence,time:new Date().toISOString()};
  (kind==='gate' ? state.results : state.criteria)[id]=item;
  state.history.push({kind,id,...item});
  if (state.status!=='BLOCKED') state.status=status==='FAIL'?'FAILED_VALIDATION':'VALIDATING';
}
function fingerprint(log) {
  return createHash('sha256').update(log.replace(/\b\d+(\.\d+)?\s*(ms|s)\b/g,'<duración>')).digest('hex');
}
function runGate(state,id,root,execute,changed,persist=()=>{}) {
  const command=profiles[state.config.profile].automatic[id];
  if (!command || !state.config.gates[id]?.required) throw new Error('Compuerta automática no disponible.');
  const runs=state.history.filter(item=>item.kind==='run');
  const attempts=runs.length+state.history.filter(item=>item.kind==='interrupted').length;
  if (attempts>=state.config.maxIterations) throw new Error('Presupuesto de corridas agotado.');
  const previous=runs.filter(item=>item.id===id).slice(-2);
  if (previous.length===2 && previous.every(item=>item.status==='FAIL' && item.digest===previous[0].digest))
    requiredText(changed,'descripción de la corrección antes de repetir dos fallos iguales');
  state.status=previous.at(-1)?.status==='FAIL'?'REMEDIATING':'VALIDATING';
  const evidence='evidence/gates/'+id+'-'+(attempts+1)+'.txt';
  state.inFlight={id,evidence,time:new Date().toISOString()};
  delete state.results[id];
  for (const criterion of state.config.criteria.filter(entry=>entry.gate===id)) delete state.criteria[criterion.id];
  delete state.reviews.human;
  persist(state);
  const result=execute(command,state.config.timeoutMs);
  const output=(result.output || '(sin salida)')
    .replace(/(postgres(?:ql)?|rediss?):\/\/[^\s]+/gi,'$1://[oculto]')
    .replace(/(Bearer\s+)[^\s]+/gi,'$1[oculto]');
  mkdirSync(dirname(resolve(root,evidence)),{recursive:true});
  writeFileSync(resolve(root,evidence),output+'\n',{flag:'wx'});
  const status=result.code===0?'PASS':'FAIL';
  const item={kind:'run',id,status,evidence,exitCode:result.code,digest:fingerprint(output),changed:changed||null,time:new Date().toISOString()};
  state.results[id]=item;
  delete state.inFlight;
  state.history.push(item);
  state.status=status==='PASS'?'VALIDATING':'FAILED_VALIDATION';
  return item;
}
function execute(command,timeout) {
  const [file,...args]=command;
  if (command.join(' ')==='npm --prefix backend run check') {
    const local=(raw,protocols,suffix)=> {
      const url=URL.parse(raw||'');
      return url && protocols.includes(url.protocol) && ['127.0.0.1','localhost','[::1]'].includes(url.hostname) &&
        !url.search && !url.hash && (!suffix || url.pathname.endsWith(suffix));
    };
    if (!local(process.env.DATABASE_URL,['postgres:','postgresql:'],'_test') || !local(process.env.REDIS_URL,['redis:','rediss:']))
      return {code:2,output:'G04 exige PostgreSQL de prueba y Redis de loopback.'};
  }
  const windows=process.platform==='win32' && file==='npm';
  const result=spawnSync(windows?'cmd.exe':file,windows?['/d','/s','/c',command.join(' ')]:args,{
    encoding:'utf8',timeout,maxBuffer:8*1024*1024,windowsHide:true,
    env:{...process.env,AFORO_REQUIRE_INTEGRATION:'1'},
  });
  return {code:result.status??1,output:[result.stdout,result.stderr,result.error?.message].filter(Boolean).join('\n')};
}
function main([action,folder,...args]) {
  if (!folder || !/^\d{3}-[a-z0-9-]+$/.test(basename(folder))) throw new Error('Indica una carpeta de fase Spec Kit.');
  const root=resolve(folder), file=resolve(root,'checkpoint.json');
  const state=action==='init'?create(JSON.parse(readFileSync(resolve(root,'verification.json'),'utf8'))):
    JSON.parse(readFileSync(file,'utf8'));
  if (action==='init' && existsSync(file)) throw new Error('Checkpoint existente. Usa status o resume.');
  if (action==='status') { console.log(JSON.stringify({status:state.status,missing:missing(state,root),inFlight:state.inFlight},null,2)); return; }
  if (state.status==='DONE') throw new Error('El checkpoint ya se cerró.');
  if (state.status==='BLOCKED' && !['resume','close'].includes(action)) throw new Error('Reanuda el bloqueo primero.');
  let code=0;
  if (state.inFlight && action!=='resume') throw new Error('Hay una corrida sin cierre. Tras comprobar que terminó, usa resume para conservar ese intento.');
  if (action==='run') code=runGate(state,args[0],root,execute,args[1],current=>save(file,current)).exitCode;
  else if (action==='criterion' || action==='gate') record(state,action,args[0],args[1],args[2],root);
  else if (action==='close') code=close(state,root)?0:1;
  else if (action==='start' || action==='resume') {
    if (action==='resume') {
      const note=requiredText(args[0],'acción de reanudación');
      if (state.inFlight) {
        state.history.push({kind:'interrupted',...state.inFlight,note});
        delete state.inFlight;
      }
      state.history.push({kind:'resume',note,time:new Date().toISOString()});
    }
    state.status='IN_PROGRESS';
  } else if (action==='block') {
    const [cause,evidence,attempts,impact,next]=args;
    if (!evidencePath(root,evidence)) throw new Error('Bloqueo sin evidencia.');
    [cause,attempts,impact,next].forEach((item,index)=>requiredText(item,['causa','intentos','impacto','acción'][index]));
    state.issues.push({cause,evidence,attempts,impact,next,time:new Date().toISOString()});
    state.status='BLOCKED';
  } else if (action==='review') {
    if (!state.config.humanReview || !evidencePath(root,args[0])) throw new Error('Se requiere el registro de aprobación humana.');
    state.reviews.human={evidence:args[0],time:new Date().toISOString()};
  } else if (action!=='init') throw new Error('Acción desconocida.');
  save(file,state);
  console.log(JSON.stringify({status:state.status,missing:missing(state,root)},null,2));
  process.exitCode=code;
}
if (require.main===module) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode=1; }
}
module.exports={create,save,missing,close,record,runGate,main};
