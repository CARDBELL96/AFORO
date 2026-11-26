import json,urllib.request,urllib.parse,time,tempfile
from pathlib import Path
names=['Gavin James Concert at The Fonda Theatre in Los Angeles - Empty Stage.jpg','Empty stage (4236248147).jpg','The Tank - 56 Seat Theater.jpg','Stage in sight from everywhere.jpg','Concerto chitarra.jpg','Acoustic guitar on stage.jpg']
params=dict(action='query',titles='|'.join('File:'+x for x in names),prop='imageinfo',iiprop='url|extmetadata|size',iiurlwidth=1280,format='json')
u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(params);d=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'AforoAcademicDemo/1.0'}),timeout=25))
e=Path('specs/003-demo-catalog-visual-refinement/evidence/photographic-final');(e/'ambient-candidates.json').write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8')
pages=list(d['query']['pages'].values());a=json.loads((e/'artist-candidates.json').read_text(encoding='utf-8'))
for query,target in [('Bad Bunny concert','File:Bad Bunny Performs.jpg'),('Coldplay Music of the Spheres','File:Coldplay live in Kai Tak Stadium 9 April 2025 as part of their Music of Spheres World Tour.jpg')]:
 pages += [p for p in a[query]['query']['pages'].values() if p['title']==target]
folder=Path(tempfile.gettempdir())/'aforo-final-candidates';folder.mkdir(exist_ok=True);records=[]
for n,p in enumerate(pages):
 if not p.get('imageinfo'):continue
 i=p['imageinfo'][0];m=i['extmetadata'];lic=m.get('LicenseShortName',{}).get('value','');print(n,p['title'],lic,flush=True)
 if not lic.startswith(('CC BY','CC0')):continue
 file=folder/(str(n)+'.jpg')
 try:
  file.write_bytes(urllib.request.urlopen(urllib.request.Request(i.get('thumburl',i['url']),headers={'User-Agent':'AforoAcademicDemo/1.0'}),timeout=30).read());records.append(dict(index=n,page=p,path=str(file)))
 except Exception as exc:print(str(exc),flush=True)
 time.sleep(.3)
(e/'downloaded-candidates.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf-8')
