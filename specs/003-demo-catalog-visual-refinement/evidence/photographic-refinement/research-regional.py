import urllib.request,urllib.parse,json,concurrent.futures
from pathlib import Path
queries=['Eva Ayllón','Pelo D\'Ambrosio','Damaris cantante','Mar de Copas','Grupo 5 banda','Corazón Serrano','Armonía 10','Daniela Darcourt','Los Mirlos','Ayacucho festival music','guitar stage concert','concert stage audience light']
def get(q):
 p=dict(action='query',generator='search',gsrsearch=q+' filetype:bitmap',gsrnamespace=6,gsrlimit=5,prop='imageinfo',iiprop='url|extmetadata|size',format='json')
 try:return q,json.load(urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(p),headers={'User-Agent':'AforoAcademicDemo/1.0'}),timeout=25))
 except Exception as e:return q,{'error':str(e)}
d=dict(concurrent.futures.ThreadPoolExecutor(max_workers=4).map(get,queries));Path('specs/003-demo-catalog-visual-refinement/evidence/photographic-refinement/commons-regional-candidates.json').write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8')
for a,r in d.items():
 print(a.encode('ascii','backslashreplace').decode())
 for x in sorted(r.get('query',{}).get('pages',{}).values(),key=lambda x:x.get('index',0)):
  i=x.get('imageinfo',[{}])[0];print(' ',x.get('title'),i.get('width'),i.get('height'),i.get('extmetadata',{}).get('LicenseShortName',{}).get('value'))
