const { spawn }=require('node:child_process');
const { closeSync,existsSync,mkdirSync,openSync,readFileSync,renameSync,writeFileSync }=require('node:fs');
const { resolve }=require('node:path');
const output=resolve(process.env.AFORO_K6_OUTPUT||'./load/matrix-results');
const comparisons=[
  ['proxy-1',1,'0','concurrent'],
  ['direct-1',1,'1','concurrent'],
  ['proxy-2',2,'0','concurrent'],
  ['proxy-3',3,'0','concurrent'],
  ['prepared-2',2,'0','prepared'],
];
const index=resolve(output,'matrix.json');
const runs=existsSync(index)?JSON.parse(readFileSync(index,'utf8')):[];
async function main() {
  mkdirSync(output,{recursive:true});
  for (let iteration=1;iteration<=3;iteration++) {
    for (const [name,replicas,direct,mode] of comparisons) {
      if (runs.some(run=>run.name===name && run.iteration===iteration)) continue;
      const folder=resolve(output,name+'-'+iteration);
      mkdirSync(folder,{recursive:true});
      const log=openSync(resolve(folder,'execution.txt'),'a');
      const started=new Date().toISOString();
      const child=spawn(process.execPath,['load/local.cjs'],{stdio:['ignore',log,log],windowsHide:true,env:{
        ...process.env,AFORO_LAB_PROFILE:'',AFORO_LAB_RESILIENCE:'0',AFORO_LAB_INTEGRITY:'0',
        AFORO_LAB_REPLICAS:String(replicas),AFORO_LAB_DIRECT:direct,AFORO_LAB_SESSION_MODE:mode,
        AFORO_CAPACITY:'100',AFORO_STEPS:'500',AFORO_K6_OUTPUT:folder,
      }});
      closeSync(log);
      const exitCode=await new Promise((resolve,reject)=>{
        child.once('error',reject); child.once('exit',code=>resolve(code??1));
      });
      runs.push({name,iteration,folder:name+'-'+iteration,started,finished:new Date().toISOString(),exitCode});
      writeFileSync(index+'.tmp',JSON.stringify(runs,null,2)+'\n');
      renameSync(index+'.tmp',index);
      console.log(name,iteration,exitCode);
    }
  }
  process.exitCode=runs.some(run=>run.exitCode!==0)?1:0;
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
