// Genera configuración en stdout. No contacta a Vercel.
const [app,value]=process.argv.slice(2);
const apps={web:{build:'npm --prefix frontend run build',output:'frontend/dist',install:'npm ci --prefix frontend'},
  studio:{build:'npm --prefix studio run build',output:'studio/dist',install:'npm ci --prefix studio'},
  access:{build:'npm run build:access',output:'access/dist',install:'npm ci --prefix frontend'}};
if(!Object.hasOwn(apps,app))throw new Error('Elige web, studio o access.');
const origin=new URL(value??'');
if(origin.origin!==value || origin.protocol!=='https:')throw new Error('Proporciona un origen HTTPS exacto de Core.');
const current=apps[app];
const privateHeaders={'X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store'};
const protection={'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin',
  'Permissions-Policy':app==='access'?'camera=(self), microphone=(), geolocation=()':app==='web'?'camera=(), microphone=(), geolocation=(self)':'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':app==='studio'?"frame-ancestors 'none'; object-src 'none'; base-uri 'self'":
    "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:;"};
const routes=[
  {src:'/api/v1/(.*)',dest:origin.origin+'/api/v1/$1'},
  {src:'/(.*)',headers:{...protection,'X-Robots-Tag':'noindex, nofollow'},continue:true},
  ...(app==='web'?[
    {src:'/(cuenta(?:/.*)?|checkout|compra(?:/.*)?)',headers:privateHeaders,continue:true},
    {src:'^/eventos/([a-zA-Z0-9_-]+?)/?$',dest:'/eventos?slug=$1'},
  ]:[]),
  {handle:'filesystem'},
  ...(app==='web'?[{src:'/(eventos(?:/[^/]+)?|escena-local|cuenta/[^/]+|checkout|compra/[^/]+|legal/[^/]+)/?',dest:'/index.html'},
    {src:'/(.*)',dest:'/404.html',status:404}]:[]),
];
console.log(JSON.stringify({$schema:'https://openapi.vercel.sh/vercel.json',framework:null,installCommand:current.install,
  buildCommand:current.build,outputDirectory:current.output,routes},null,2));
