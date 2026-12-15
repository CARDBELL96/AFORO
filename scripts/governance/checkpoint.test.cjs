const assert=require('node:assert/strict');
const {test}=require('node:test');
const {mkdtempSync,writeFileSync,readFileSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {spawnSync}=require('node:child_process');
const {create,save,close,record,runGate}=require('./checkpoint.cjs');

function fixture(t,profile='governance') {
  const dir=mkdtempSync(join(tmpdir(),'aforo-gates-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const required=profile==='visual'?[1,2,3,5,9,10]:[1,3,10];
  const gates=Object.fromEntries(Array.from({length:10},(_,i)=>[
    'G'+String(i+1).padStart(2,'0'),required.includes(i+1)?{required:true}:{reason:'Fuera del alcance de este fixture.'},
  ]));
  const criteria=Object.keys(gates).filter(id=>gates[id].required).map(id=>({id:'CA-'+id,requirement:'Evidencia de '+id,gate:id}));
  writeFileSync(join(dir,'proof.txt'),'Artefacto sintético de la prueba del protocolo.');
  return {dir,config:{profile,gates,criteria,maxIterations:4,timeoutMs:3000,humanReview:profile==='visual'}};
}
const complete=(state,dir,exempt=[])=>{
  for(const item of state.config.criteria) {
    if(!exempt.includes(item.gate) && !(item.gate==='G03' && state.config.profile==='governance'))
      record(state,'gate',item.gate,'PASS','proof.txt',dir);
    record(state,'criterion',item.id,'PASS','proof.txt',dir);
  }
};

test('fallo, persistencia, reintento con arreglo y cierre',t=>{
  const {dir,config}=fixture(t);
  let state=create(config);
  complete(state,dir);
  const run=code=>()=>({code,output:code?'fallo de regresión':'regresión aprobada'});
  runGate(state,'G03',dir,run(1));
  assert.equal(close(state,dir),false);
  const file=join(dir,'checkpoint.json');
  save(file,state);
  state=JSON.parse(readFileSync(file,'utf8'));
  assert.equal(state.status,'FAILED_VALIDATION');
  assert.equal(state.criteria['CA-G03'],undefined);
  runGate(state,'G03',dir,run(0),'Corregida la regresión del fixture');
  assert.equal(close(state,dir),false);
  record(state,'criterion','CA-G03','PASS','proof.txt',dir);
  assert.equal(close(state,dir),true);
  assert.equal(state.history.filter(item=>item.kind==='run').length,2);
});

test('rechaza omisión, salida de ruta y bucles idénticos',t=>{
  const {dir,config}=fixture(t);
  assert.throws(()=>create({...config,gates:{...config.gates,G03:{reason:'omitir'}}}),/obligatoria/);
  const state=create(config);
  assert.throws(()=>record(state,'gate','G10','PASS','../proof.txt',dir),/artefacto/);
  const fail=()=>({code:7,output:'la misma falla'});
  runGate(state,'G03',dir,fail);
  runGate(state,'G03',dir,fail);
  assert.throws(()=>runGate(state,'G03',dir,fail),/corrección/);
});

test('visual espera revisión humana y conserva bloqueos',t=>{
  const {dir,config}=fixture(t,'visual');
  const state=create(config);
  complete(state,dir);
  assert.equal(close(state,dir),false);
  assert.equal(state.status,'AWAITING_HUMAN_REVIEW');
  state.reviews.human={evidence:'proof.txt'};
  state.status='BLOCKED';
  assert.equal(close(state,dir),false);
  state.status='IN_PROGRESS';
  assert.equal(close(state,dir),true);
});

test('CLI devuelve error al intentar cerrar y documenta bloqueo/reanudación',t=>{
  const {dir,config}=fixture(t);
  const folder=join(dir,'099-fixture');
  require('node:fs').mkdirSync(folder);
  writeFileSync(join(folder,'verification.json'),JSON.stringify(config));
  writeFileSync(join(folder,'proof.txt'),'servicio de prueba no disponible');
  const command=(action,...args)=>spawnSync(process.execPath,[require.resolve('./checkpoint.cjs'),action,folder,...args],{encoding:'utf8'});
  assert.equal(command('init').status,0);
  assert.equal(command('close').status,1);
  assert.equal(command('block','Dependencia externa','proof.txt','Dos intentos','G04 pendiente','Reactivar dependencia').status,0);
  assert.equal(command('close').status,1);
  assert.equal(command('resume','Dependencia operativa').status,0);
  const state=JSON.parse(readFileSync(join(folder,'checkpoint.json'),'utf8'));
  assert.equal(state.status,'IN_PROGRESS');
  assert.equal(state.issues.length,1);
});

test('la interrupción reserva su número y la CLI permite reanudar sin borrar ese intento',t=>{
  const {dir,config}=fixture(t);
  const folder=join(dir,'099-interrupted');
  require('node:fs').mkdirSync(folder);
  const file=join(folder,'checkpoint.json');
  const state=create(config);
  assert.throws(()=>runGate(state,'G03',folder,()=>{throw new Error('interrupción simulada');},
    undefined,snapshot=>save(file,snapshot)),/interrupción/);
  const interrupted=JSON.parse(readFileSync(file,'utf8'));
  assert.equal(interrupted.inFlight.evidence,'evidence/gates/G03-1.txt');
  assert.equal(spawnSync(process.execPath,[require.resolve('./checkpoint.cjs'),'resume',folder,'Proceso anterior terminado']).status,0);
  const resumed=JSON.parse(readFileSync(file,'utf8'));
  assert.equal(resumed.history[0].kind,'interrupted');
  assert.equal(runGate(resumed,'G03',folder,()=>({code:0,output:'aprobado'})).evidence,'evidence/gates/G03-2.txt');
});
