from pathlib import Path
import json,urllib.request,urllib.parse,tempfile,concurrent.futures,hashlib,time,re,html
base=Path('specs/003-demo-catalog-visual-refinement/evidence/photographic-refinement')
raw=[]
for name in ['thumbnail-metadata.json','mirlos-thumbnail.json','festival-candidates.json']:
 raw+=list(json.loads((base/name).read_text(encoding='utf-8'))['query']['pages'].values())
by={p['title'].removeprefix('File:'):p for p in raw}
choices=[
('the-1975-aforo-sessions','Matty Healy of The 1975.jpg','artist'),
('cigarettes-after-sex','POS17 @Kristsll-197 (35166607974).jpg','artist'),
('mustard-service','12 bar club stage.jpg','environment'),
('coldplay-colors-experience','ColdplayParis160717-22 (35267579284).jpg','artist'),
('bad-bunny-urban-night','Bad Bunny 2019 by Glenn Francis.jpg','artist'),
('feid-ferxxo-session','Feid 2022.jpg','artist'),
('rufus-du-sol-after-dark','Rufus Du Sol (29357069668).jpg','artist'),
('martin-garrix-electronic-night','Garrix Palmesus 2018.jpg','artist'),
('mon-laferte-noche-de-autor','MX KG MON LAFERTE (49635605121).jpg','artist'),
('grupo-5-fiesta-nortena','Stage before the concert 01.jpg','environment'),
('corazon-serrano-en-vivo','CS 04.jpg','artist'),
('armonia-10-noche-de-cumbia',"Drumstick Chang's drum kit on the stage 20210501a.jpg",'environment'),
('daniela-darcourt-salsa-night','Daniela Darcourt - 2021.jpg','artist'),
('eva-ayllon-raices-del-peru','Eva Ayllón.jpg','artist'),
('damaris-encuentro-andino','DAMARIS PERUANA square.jpg','artist'),
('los-mirlos-psicodelia-amazonica','Los Mirlos @ Muffatwerk.jpg','artist'),
('mar-de-copas-rock-peruano','Mar de copas 2.jpg','artist'),
('festival-bandas-ayacuchanas','Carnaval ayacuchano (24649634087).jpg','environment')]
folder=Path(tempfile.gettempdir())/'aforo-f21-sources';folder.mkdir(exist_ok=True)
def clean(s):return html.unescape(re.sub('<[^>]+>','',s)).strip()
def fetch(c):
 slug,title,kind=c;page=by[title];i=page['imageinfo'][0];m=i['extmetadata'];license=m.get('LicenseShortName',{}).get('value','');lu=m.get('LicenseUrl',{}).get('value','')
 assert license in ['CC BY 2.0','CC BY 3.0','CC BY 4.0','CC BY-SA 2.0','CC BY-SA 3.0','CC BY-SA 4.0'],(title,license)
 assert i['width']>=1000 and i['height']>=700
 u=i.get('thumburl',i['url']);assert urllib.parse.urlparse(u).hostname in ['upload.wikimedia.org','thumb.wikimedia.org']
 p=folder/(slug+'-'+hashlib.sha256(title.encode()).hexdigest()[:8]+'.jpg')
 if not p.exists():
  req=urllib.request.Request(u,headers={'User-Agent':'AforoAcademicDemo/1.0 (licensed image reuse)'})
  with urllib.request.urlopen(req,timeout=50) as response:p.write_bytes(response.read())
  time.sleep(.4)
 return dict(slug=slug,title=title,kind=kind,source=i['descriptionurl'],original=i['url'].split('?')[0],downloadUrl=u,author=clean(m.get('Artist',{}).get('value','')),credit=clean(m.get('Credit',{}).get('value','')),license=license,licenseUrl=lu,restrictions=clean(m.get('Restrictions',{}).get('value','')),description=clean(m.get('ImageDescription',{}).get('value','')),sourceWidth=i['width'],sourceHeight=i['height'],localSource=str(p),sourceSha256=hashlib.sha256(p.read_bytes()).hexdigest(),reviewedAt='2026-11-20')
records=[]
for c in choices:
 try:
  x=fetch(c);records.append(x);print(x['slug'],x['license'],x['author'].encode('ascii','backslashreplace').decode(),flush=True)
 except Exception as e:print('FAILED',c[0],str(e),flush=True)
(base/'photo-selection.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf-8')
print('Selected',len(records))
