import urllib.request,urllib.parse,json,time
from pathlib import Path
out={}
for q in ['Bad Bunny concert','Feid concert','Coldplay Music of the Spheres','Pelo D Ambrosio','Mustard Service band','Los Vaguens']:
 params=dict(action='query',generator='search',gsrsearch=q+' filetype:bitmap',gsrnamespace=6,gsrlimit=4,prop='imageinfo',iiprop='url|extmetadata|size',iiurlwidth=1280,format='json')
 try:out[q]=json.load(urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(params),headers={'User-Agent':'AforoAcademicDemo/1.0 (licensed photo research)'}),timeout=25))
 except Exception as e:out[q]={'error':str(e)}
 time.sleep(.4)
 for x in out[q].get('query',{}).get('pages',{}).values():
  i=x.get('imageinfo',[{}])[0];print(q,x['title'].encode('ascii','backslashreplace').decode(),i.get('width'),i.get('height'),i.get('extmetadata',{}).get('LicenseShortName',{}).get('value'))
Path('specs/003-demo-catalog-visual-refinement/evidence/photographic-final/artist-candidates.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf-8')
