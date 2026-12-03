import { fileURLToPath } from 'node:url';

const target=process.env.AFORO_DEV_API_TARGET || 'http://127.0.0.1:4311';
const url=new URL(target);
if (url.origin!==target || url.protocol!=='http:' || !['127.0.0.1','localhost'].includes(url.hostname))
  throw new Error('AFORO_DEV_API_TARGET requiere un origen HTTP local.');
const decoder=fileURLToPath(new URL('../frontend/node_modules/jsqr/dist/jsQR.js',import.meta.url));
export default {
  resolve:{alias:{jsqr:decoder}},
  optimizeDeps:{include:['jsqr']},
  server:{host:'127.0.0.1',port:5176,strictPort:true,proxy:{'/api/v1':target}},
};
