import type { AforoEvent } from '../data/events';
export type VenueTemplate = 'arena' | 'auditorium' | 'open-air';
export interface VenueConfig { template: VenueTemplate; runway: boolean; }
const auditorium = ['mustard-service','los-vaguens','mon-laferte-noche-de-autor','eva-ayllon-raices-del-peru','pelo-dambrosio-sonidos-andinos','damaris-encuentro-andino','cigarettes-after-sex'];
const arena = ['the-1975-aforo-sessions','coldplay-colors-experience','bad-bunny-urban-night','feid-ferxxo-session','grupo-5-fiesta-nortena','daniela-darcourt-salsa-night'];
export function venueConfig(event: AforoEvent): VenueConfig {
  return {template: auditorium.includes(event.slug) ? 'auditorium' : arena.includes(event.slug) ? 'arena' : 'open-air', runway: ['the-1975-aforo-sessions','coldplay-colors-experience'].includes(event.slug)};
}
export const templateLabel = {arena:'Arena',auditorium:'Auditorio','open-air':'Explanada'};
export function displayTier(name: string) { return name.replace(/\s*DEMO\b/gi,''); }
export function sectorGeometry(template: VenueTemplate, index: number) {
 const arenaPaths = ['M160 155H480V285H160Z','M70 130H140V280Q140 310 175 310H465Q500 310 500 280V130H570V300Q570 350 520 350H120Q70 350 70 300Z','M20 105H50V370H590V105H620V410H20Z'];
 const paths = template==='arena'?arenaPaths:template==='auditorium'?['M155 140H485V215H155Z','M110 235H530V310H110Z','M65 330H575V405H65Z']:['M100 145H540V215H100Z','M75 235H565V305H75Z','M50 325H590V400H50Z'];
 return {path:paths[index%3]!,x:320,y:template==='arena'?[210,330,395][index%3]!: [180,275,370][index%3]!};
}
export interface PlanBlock { path: string; x: number; y: number; code: string; seats?: {x:number;y:number}[] }
export function sectorColor(id: string) { return id==='preferente'?'#FF5538':id==='general'?'#D8F36A':'#F4F0E8'; }
function point(cx:number,cy:number,rx:number,ry:number,a:number) {const r=a*Math.PI/180;return {x:cx+rx*Math.cos(r),y:cy+ry*Math.sin(r)};}
function band(cx:number,cy:number,rx:number,ry:number,inner:number,start:number,end:number):PlanBlock {
 const a=point(cx,cy,rx,ry,start),b=point(cx,cy,rx,ry,end),c=point(cx,cy,rx-inner,ry-inner*.65,end),d=point(cx,cy,rx-inner,ry-inner*.65,start),mid=point(cx,cy,rx-inner/2,ry-inner*.32,(start+end)/2);
 return {path:`M${a.x} ${a.y} A${rx} ${ry} 0 0 1 ${b.x} ${b.y} L${c.x} ${c.y} A${rx-inner} ${ry-inner*.65} 0 0 0 ${d.x} ${d.y} Z`,x:mid.x,y:mid.y,code:''};
}
export function planBlocks(template: VenueTemplate, tierIndex:number): PlanBlock[] {
 if(template==='arena') {
  if(tierIndex===2)return Array.from({length:20},(_,j)=>({...band(450,230,367,190,56,-145+j*14.5,-132+j*14.5),code:`G${j+1}`}));
  return Array.from({length:6},(_,j)=>{const x=(tierIndex===0?240:440)+(j%3)*60,y=120+Math.floor(j/3)*130;return {path:`M${x} ${y}h48v90h-48Z`,x:x+24,y:y+48,code:`${tierIndex===0?'P':'C'}${j+1}`};});
 }
 if(template==='auditorium')return Array.from({length:5},(_,j)=>{const block=band(450,10,245+tierIndex*83,190+tierIndex*75,65,26+j*26,49+j*26);const seats=[];for(let row=0;row<4;row++)for(let col=0;col<6;col++)seats.push(point(450,10,232+tierIndex*83-row*12,181+tierIndex*75-row*10,29+j*26+col*3.2));return {...block,code:`${tierIndex+1}.${j+1}`,seats};});
 return Array.from({length:6},(_,j)=>{const x=200+(j%3)*170,y=123+tierIndex*100+Math.floor(j/3)*42;return {path:`M${x} ${y}h154v33h-154Z`,x:x+77,y:y+21,code:`${tierIndex===0?'P':tierIndex===1?'C':'F'}${j+1}`};});
}
