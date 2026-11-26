import urllib.request,urllib.parse,json,concurrent.futures
from pathlib import Path
artists=['The 1975','Cigarettes After Sex','Mustard Service','Los Vaguens','Coldplay','Bad Bunny','Feid','Rufus Du Sol','Martin Garrix','Mon Laferte','Grupo 5','Corazon Serrano','Armonia 10','Daniela Darcourt','Eva Ayllon','Pelo D Ambrosio','Damaris Mallma','Los Mirlos','Mar de Copas','Ayacucho music festival']
def query(artist):
 params=dict(action='query',generator='search',gsrsearch='"'+artist+'" filetype:bitmap',gsrnamespace=6,gsrlimit=6,prop='imageinfo',iiprop='url|extmetadata|size',format='json')
 u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(params)
 try:
  req=urllib.request.Request(u,headers={'User-Agent':'AforoAcademicDemo/1.0 (public license verification)'})
  d=json.load(urllib.request.urlopen(req,timeout=25));return artist,d
 except Exception as e:return artist,{'error':str(e)}
results=dict(concurrent.futures.ThreadPoolExecutor(max_workers=4).map(query,artists))
p=Path('specs/003-demo-catalog-visual-refinement/evidence/photographic-refinement/commons-candidates.json');p.write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
for a,d in results.items():
 print(a.encode('ascii','backslashreplace').decode())
 for x in sorted(d.get('query',{}).get('pages',{}).values(),key=lambda x:x.get('index',0)):
  i=x.get('imageinfo',[{}])[0];m=i.get('extmetadata',{});print(' ',x.get('title'),i.get('width'),i.get('height'),m.get('LicenseShortName',{}).get('value'),m.get('Restrictions',{}).get('value'))
