import { useId, useRef, type PointerEvent } from "react";
import { useMotionSurface } from "../lib/motion";

function Waveform() {
  const gradient=useId();
  return <>
    <defs>
      <linearGradient id={gradient}>
        <stop stopColor="currentColor" stopOpacity="0"/>
        <stop offset=".22" stopColor="currentColor"/>
        <stop offset=".55" stopColor="#fffdeb"/>
        <stop offset=".78" stopColor="currentColor"/>
        <stop offset="1" stopColor="currentColor" stopOpacity="0"/>
      </linearGradient>
    </defs>
    <path d="M12 83H388M200 16V150" stroke="currentColor" opacity=".19" strokeDasharray="2 5"/>
    {[0,1,2].map(layer=><g key={layer} className={"wave-band band-"+layer} stroke={"url(#"+gradient+")"} fill="none">
      {Array.from({length:13},(_,i)=>{
        const phase=(i+layer*9)/30;
        return <path key={i} opacity={.28+i*.05}
          d={"M0 83 Q54 "+(30+phase*97)+" 95 83 C145 "+(171-phase*177)+" 160 "+(-32+phase*125)+" 209 82 S270 "+(186-phase*183)+" 315 83 Q350 "+(42+phase*84)+" 400 83"}/>;
      })}
    </g>)}
    <path className="wave-peak" fill="currentColor" d="M255 16 Q256 32 272 33 Q256 34 255 50 Q254 34 238 33 Q254 32 255 16"/>
  </>;
}

function Editions(){
  return <>{[-1,1,0].map(side=><g key={side} transform={"translate("+(200+side*65)+" "+(80+Math.abs(side)*10)+") rotate("+side*12+")"}>
    <g className={"edition "+(side<0?"left":side?"right":"center")}>
      <rect x="-46" y="-60" width="92" height="120" rx="5" fill={side?"#201d23":"#ff684c"} stroke="currentColor"/>
      <g fill={side?"currentColor":"#191b22"} fontFamily="Inter,sans-serif" fontWeight="700">
        <text x="-36" y="-42" fontSize="9">AFORO</text>
        <text x="23" y="-42" fontSize="9">0{side+2}</text>
        {side===0 ? <>
          <text x="-37" y="-3" fontSize="32" letterSpacing="-2">VIVO</text>
          <text x="-37" y="24" fontSize="32" letterSpacing="-2">VIVO</text>
        </> : side<0 ? Array.from({length:12},(_,i)=>
          <circle key={i} r={3+2.6*i} cy="1" fill="none" stroke="currentColor" strokeWidth="1.4"/>)
          : Array.from({length:10},(_,i)=><path key={i} d={"M-35 "+(i*6-29)+"l25 7 20 -10 25 5"} stroke="currentColor" strokeWidth="2" fill="none"/>)}
        {Array.from({length:21},(_,i)=><rect key={i} x={-35+i*3.4} y="40" width={i%3===0?2.5:1} height="10"/>)}
      </g>
    </g>
  </g>)}</>;
}

export function CreationArtwork({assisted=false}:{assisted?:boolean}){
  const surface=useMotionSurface();
  return <div ref={surface} className="art-depth" aria-hidden="true">
    <svg className="creation-art" viewBox="0 0 400 166">
      {assisted?<Waveform/>:<Editions/>}
    </svg>
  </div>;
}

export function useArtPointer(){
  const bounds=useRef<DOMRect|undefined>(undefined);
  const reset=(event:PointerEvent<HTMLButtonElement>)=>{
    bounds.current=undefined;
    event.currentTarget.style.removeProperty("--pointer-x");
    event.currentTarget.style.removeProperty("--pointer-y");
  };
  return {
    onPointerLeave:reset,onPointerCancel:reset,
    onPointerMove(event:PointerEvent<HTMLButtonElement>){
      if(event.pointerType==="touch" || matchMedia("(prefers-reduced-motion: reduce)").matches)return;
      const node=event.currentTarget;
      const rect=bounds.current??=node.getBoundingClientRect();
      node.style.setProperty("--pointer-x",String((event.clientX-rect.left)/rect.width-.5));
      node.style.setProperty("--pointer-y",String((event.clientY-rect.top)/rect.height-.5));
    }
  };
}
