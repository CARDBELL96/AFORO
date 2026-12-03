"""Arte editorial vectorial original F2. Sin imágenes, logos ni tipografías de terceros.
Reproducción: python specs/003-demo-catalog-visual-refinement/evidence/generate-art.py
"""
from pathlib import Path
import json,html,hashlib
ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'frontend/public/img/events'
rows=json.loads((Path(__file__).parent/'art-directions.json').read_text(encoding='utf-8'))
palettes=[('#131518','#eeeae1','#7f8e99'),('#1b2027','#e5e3e1','#78858c'),('#e8d9af','#342c24','#b46e2b'),('#ded8c9','#1e2323','#b43b25'),('#122139','#ece9dd','#e67e7d'),('#251c2c','#f6deb7','#d39248'),('#142322','#e1e6c0','#9ac779'),('#152a38','#d6d4c4','#bd865d'),('#122632','#d6ebe2','#63b9cd'),('#371f2a','#efd5c2','#b97079'),('#412b1d','#f4dfb1','#dca74d'),('#eed9c4','#622d3e','#be6f75'),('#2d2420','#efe2c9','#c98a40'),('#522c26','#ffe7c0','#d69568'),('#e7dcc4','#402f28','#987752'),('#bba58b','#302f2d','#765b43'),('#e1d2c1','#4c283f','#946877'),('#152d29','#d8dfa7','#8baf74'),('#25323d','#e0dfd7','#849aab'),('#e4d9bd','#183f40','#b76a45')]
def rect(x,y,w,h,fill,extra=''):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}" {extra}/>'
def path(d,fill,extra=''):return f'<path d="{d}" fill="{fill}" {extra}/>'
def line(x1,y1,x2,y2,stroke,width=2,extra=''):return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" stroke-width="{width}" {extra}/>'
def text(x,y,t,size,color,family='sans-serif',extra=''):return f'<text x="{x}" y="{y}" fill="{color}" font-family="{family}" font-size="{size}" {extra}>{html.escape(t)}</text>'
def motif(n,b,f,a):
 if n==0: # Architecture, two offset illuminated windows, no logo replica.
  return rect(180,50,360,500,a,'opacity=".13"')+''.join(rect(210+col*155,90+row*140,110,90,f,f'opacity="{.18+row*.17}"') for row in range(3) for col in range(2))+line(110,580,620,580,f,2)+path('M160 580 L180 50 M540 550 L620 580','none',f'stroke="{a}" stroke-width="3"')
 if n==1:
  return ''.join(path(f'M-60 {220+j*38} Q160 {110+j*42} 350 {250+j*32} T780 {210+j*41}','none',f'stroke="{f}" stroke-width="{2+j*.8}" opacity="{.06+j*.025}"') for j in range(10))+rect(110,260,400,100,f,'opacity=".06" transform="rotate(-12 320 300)"')
 if n==2:
  return '<g transform="rotate(-12 350 340)">'+rect(95,180,510,315,a,'rx="24"')+rect(125,213,450,175,f,'rx="10"')+rect(200,255,300,74,b,'rx="35"')+''.join(f'<circle cx="{x}" cy="292" r="25" fill="{a}"/><circle cx="{x}" cy="292" r="8" fill="{f}"/>' for x in [239,461])+path('M210 480 L260 402 L440 402 L490 480',b)+'</g>'+line(90,550,580,550,b,4)
 if n==3:
  return path('M100 80 L570 130 L590 470 L530 440 L500 480 L450 455 L410 500 L350 475 L310 520 L260 480 L200 540 L150 500',f)+text(180,245,'FUERA',86,b,'monospace',extra='transform="rotate(8 180 245)" font-weight="900"')+text(175,350,'DEL',110,b,'serif')+text(175,430,'MARGEN',68,a,'monospace')+line(60,540,580,90,a,14)
 if n==4:
  return ''.join(path(f'M{-100+j*105} 560 C{50+j*85} 160 {400+j*70} 650 {420+j*90} 20','none',f'stroke="{c}" stroke-width="44" opacity=".72"') for j,c in enumerate(['#a8b9a5','#d3b66c','#d68266','#b08baf','#6b9aa5']))
 if n==5:
  return ''.join(rect(60+j*90,100+j%3*65,68,510-j%3*65,a if j%2 else f,f'opacity="{.10+j*.035}"')+''.join(rect(70+j*90,130+k*65+j%3*65,8,18,f,'opacity=".4"') for k in range(5)) for j in range(7))+path('M30 610 L620 610 L490 410 L280 410',b)
 if n==6:
  return path('M150 590 L150 190 Q350 -60 550 190 L550 590','none',f'stroke="{a}" stroke-width="14"')+''.join(path(f'M350 600 Q{90+j*65} {300+j*20} {170+j*65} {180+j*18}','none',f'stroke="{f}" stroke-width="4" opacity=".55"') for j in range(6))+rect(160,510,380,100,a,'opacity=".14"')
 if n==7:
  return '<circle cx="520" cy="130" r="45" fill="'+a+'"/>'+''.join(path(f'M-40 {360+j*75} Q180 {180+j*90} 360 {360+j*65} T760 {310+j*80} L760 660 L-40 660',c) for j,c in enumerate(['#405866','#62797d','#9b9b8a',a]))+line(0,610,700,610,f,2)
 if n==8:
  return path('M130 520 L370 70 L610 520 Z',a,'opacity=".5"')+path('M370 70 L420 410 L610 520 Z',f,'opacity=".4"')+''.join(line(-30,90+j*95,580,310,f if j%2 else a,3) for j in range(5))+line(420,410,780,430,a,8)
 if n==9:
  return ''.join(f'<ellipse cx="350" cy="290" rx="64" ry="175" fill="{a}" opacity=".75" transform="rotate({j*60} 350 290)"/>' for j in range(6))+path('M350 390 Q280 530 370 640','none',f'stroke="{f}" stroke-width="7"')+path('M350 510 Q500 400 500 470 Q430 570 350 570',f)
 if n==10:
  return '<g transform="rotate(-16 350 340)">'+path('M120 150 L225 150 L225 420 Q225 540 350 540 Q475 540 475 420 L475 250 L570 200 L570 450 Q570 635 350 635 Q120 635 120 450 Z',a)+rect(260,260,180,28,f)+rect(260,320,180,28,f)+''.join(rect(275+j*55,160,22,160,f) for j in range(3))+'</g>'
 if n==11:
  return ''.join(path(f'M350 560 L{40+j*62} {140+abs(j-5)*25} L{102+j*62} {140+abs(j-4)*25} Z',a if j%2 else f,'opacity=".85"') for j in range(10))+path('M150 570 Q350 400 550 570','none',f'stroke="{b}" stroke-width="20"')
 if n==12:
  return '<g transform="rotate(18 350 320)">'+''.join(rect(80+j*72,120,66,440,f)+ (rect(130+j*72,120,35,250,b) if j not in [2,6] else '') for j in range(8))+'</g>'+text(320,470,'10',180,a,'serif',extra='font-weight="900"')
 if n==13:
  return ''.join(rect(100+j*64,130+j*68,450-j*30,40,a if j%2 else f,'opacity=".8"') for j in range(7))+path('M80 100 Q420 60 630 300','none',f'stroke="{a}" stroke-width="4"')
 if n==14:
  return path('M280 580 C60 520 170 340 240 350 C170 220 230 170 295 200 L330 50 L385 50 L410 210 C500 210 520 290 455 350 C610 490 480 600 360 580 Z',a,'opacity=".45"')+''.join(line(335+j*8,50,310+j*15,580,b,2) for j in range(6))+path('M240 415 Q350 340 460 420','none',f'stroke="{f}" stroke-width="3"')
 if n==15:
  return ''.join(path(f'M-70 {560-j*55} L{170+j*70} {190+j*12} L{310+j*50} {350-j*20} L{490+j*50} {120+j*60} L760 {490-j*60} L760 660 L-70 660',c) for j,c in enumerate([a,'#9a8065','#776451','#514c42']))+line(20,620,650,620,f,2)
 if n==16:
  return ''.join(path(f'M{80+j*90} 60 L{130+j*90} 60 L{560-j*35} 620 L{510-j*35} 620',a if j%2 else f,'opacity=".8"') for j in range(7))+''.join(rect(50,120+j*85,600,20,b,'opacity=".24"') for j in range(6))
 if n==17:
  return ''.join(path(f'M{60+j*105} 610 Q{10+j*110} 340 {90+j*100} 60 Q{250+j*70} 290 {60+j*105} 610',a if j%2 else f,f'opacity="{.25+j*.08}"')+line(60+j*105,610,90+j*100,120,b,3) for j in range(6))
 if n==18:
  return rect(80,100,530,440,a,'opacity=".2"')+path('M80 430 Q230 370 400 450 T610 430 L610 540 L80 540',f,'opacity=".4"')+''.join(line(75+j*42,70,25+j*42,590,f,2,'opacity=".3"') for j in range(16))+rect(470,220,24,170,f,'opacity=".65"')
 return rect(80,100,260,240,a,'transform="rotate(-12 210 220)"')+path('M330 80 L650 170 L570 480 L270 400',f)+rect(100,370,300,230,'#8d9a7f','transform="rotate(8 250 485)"')+text(150,310,'AYA',100,b,'serif',extra='font-weight="900"')+text(310,420,'2026',75,b,'monospace')+line(70,570,600,90,b,8)
manifest=[]
for n,row in enumerate(rows):
 b,f,a=palettes[n];sl=row['slug']; artist=row['artist']; body=motif(n,b,f,a)
 for layout in ['poster','wide']:
  w,h=(800,1000) if layout=='poster' else (1600,900)
  if layout=='poster':
   # Graphics occupy the upper canvas; text has an uncropped lower safe area.
   graphic=f'<g transform="translate(50 35) scale(1)">{body}</g>'
   words=artist.split();lines=[];acc=''
   for word in words:
    if len(acc+' '+word)>19 and acc:lines.append(acc);acc=word
    else:acc=(acc+' '+word).strip()
   if acc:lines.append(acc)
   titles=''.join(text(56,755+j*65,t,58 if len(t)<18 else 46,f,'serif' if n in [1,9,14,18] else 'sans-serif',extra='font-weight="700"') for j,t in enumerate(lines[:3]))
   footer=text(56,958,'AFORO / '+row['city'].upper()+' / ARTE DEMO',16,f,'monospace')
  else:
   graphic=f'<g transform="translate(720 80) scale(1.15)">{body}</g>'
   titles=text(140,170,'AFORO',21,f,'monospace',extra='letter-spacing="6"')+text(140,410,f'{n+1:02}',170,f,'serif',extra='opacity=".18"')
   footer=text(140,775,row['city'].upper()+' / EXPERIENCIA DEMO',19,f,'monospace')
  label=text(56 if layout=='poster' else 140,42,'DEMO · EVENTO FICTICIO · SIN VENTA OFICIAL',13,f,'monospace')
  svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img"><title>{html.escape(artist)} — arte DEMO original, sin venta oficial</title><desc>Composición {row["motif"]}; no es material promocional del artista.</desc>{rect(0,0,w,h,b)}{graphic}{titles}{footer}{label}</svg>'
  name=f'{sl}-{layout}.svg';(OUT/name).write_text(svg,encoding='utf-8')
  manifest.append(dict(eventId='demo-f2-'+sl,artist=artist,file=name,variant=layout,width=w,height=h,bytes=len(svg.encode()),sha256=hashlib.sha256(svg.encode()).hexdigest(),type='arte editorial vectorial DEMO original',author='Dirección técnica AFORO / Codex',createdAt='2026-11-20',source='generate-art.py y art-directions.json del Sprint F2',permission='Creación original para este proyecto; sin material de terceros incorporado',attribution='Arte DEMO AFORO; no material oficial del artista',motif=row['motif'],alt=f'Arte DEMO original {row["motif"]} para {artist}'))
(OUT/'resource-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
(OUT/'resource-manifest.md').write_text('# Recursos editoriales F2\n\nCreación original vectorial por Codex para AFORO, 2026-11-20. Sin fotos, logos, imágenes externas ni fuentes incrustadas de terceros. Los nombres se muestran como referencias de eventos ficticios, sin venta oficial. No se declara permiso de los artistas ni se reproduce su material promocional.\n\nEl registro exhaustivo de 40 variantes, dimensiones, pesos, hashes, autoría y motivo está en [resource-manifest.json](resource-manifest.json). Fuente reproducible: specs/003-demo-catalog-visual-refinement/evidence/generate-art.py y art-directions.json. Cambios permitidos dentro del proyecto como recursos creados para él; no se inventa una licencia de terceros.\n\nCada propuesta dispone de un paisaje horizontal 1600×900 y afiche vertical 800×1000. Cada variante sirve de respaldo de la otra mediante Photo.tsx; si ambas fallan se conserva su glifo y texto alternativo. Los antiguos WebP permanecen intactos. Los Vaguens usa arte de fanzine original sin atribuir identidad fotográfica no verificada.\n',encoding='utf-8')
print(f'{len(rows)} composiciones originales; {len(manifest)} variantes; {sum(m["bytes"] for m in manifest)} bytes SVG')
