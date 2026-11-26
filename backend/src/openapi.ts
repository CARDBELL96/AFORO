const text={type:'string'};
const uuid={type:'string',format:'uuid'};
const quantity={type:'integer',minimum:1,maximum:4};
const object=(properties:Record<string,unknown>,required=Object.keys(properties))=>({type:'object',properties,required});
const array=(items:unknown)=>({type:'array',items});
const response=(description:string,schema:unknown)=>({description,content:{'application/json':{schema}}});
const error=object({error:object({code:text,message:text})});
const method={type:'string',enum:['card','yape','plin']};
const responses=(schema:unknown)=>({200:response('Operación completada',schema),...Object.fromEntries(
  [400,401,403,404,409,413,415,500].map(code=>[code,response('Error '+code,error)]))});
const post=(summary:string,input:unknown,output:unknown,role?:string,key=false)=>({post:{
  summary,...(role?{description:'Requiere rol '+role,security:[{bearerAuth:[]}]}:{}),
  ...(key?{parameters:[{name:'Idempotency-Key',in:'header',required:true,schema:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,100}$'}}]}:{}),
  requestBody:{required:true,content:{'application/json':{schema:input}}},responses:responses(output)
}});
const hold=post('Reservar durante 600 segundos',object({eventId:text,sectorId:text,quantity}),
  object({id:uuid,buyerId:uuid,eventId:text,sectorId:text,quantity,unitCents:{type:'integer'},expiresAt:{type:'string',format:'date-time'},status:text}),'FAN',true);
export const spec={
  openapi:'3.0.3',
  info:{title:'AFORO API Core',version:'0.1.0',description:'Inventario académico en PostgreSQL, pago simulado y validación en línea.'},
  servers:[{url:'/'}],
  components:{securitySchemes:{bearerAuth:{type:'http',scheme:'bearer',bearerFormat:'JWT'}}},
  paths:{
    '/metrics/cache':{get:{summary:'Contadores de catálogo de este proceso',responses:responses(object({enabled:{type:'boolean'},...Object.fromEntries(['requests','hits','misses','readFailures','writeFailures','sourceLoads','coalesced'].map(key=>[key,{type:'integer'}]))}))}},
    '/health':{get:{summary:'Disponibilidad de API y PostgreSQL',responses:{...responses(object({service:text,mode:text})),503:response('PostgreSQL no disponible',error)}}},
    '/api/v1/catalog/events':{get:{summary:'Consultar catálogo',responses:responses(array(object({
      id:text,slug:text,title:text,sectors:array(object({id:text,name:text,priceCents:{type:'integer'}}))
    })))}},
    '/api/v1/identity/demo-session':post('Abrir sesión de demostración',
      object({role:{type:'string',enum:['FAN','GATE_OPERATOR']},operatorKey:{type:'string',writeOnly:true}},['role']),object({token:text})),
    '/api/v1/reservations/hold':hold,
    '/api/v1/reservations':{post:{...hold.post,summary:'Reservar · ruta del escenario EAC-02'}},
    '/api/v1/payments/demo':post('Aprobar pago simulado y emitir entradas',
      object({reservationId:uuid,method}),object({order:object({id:uuid,reservationId:uuid,buyerId:uuid,eventId:text,sectorId:text,quantity,totalCents:{type:'integer'},method}),
        tickets:array(object({id:uuid,orderId:uuid,eventId:text,sectorId:text,ordinal:{type:'integer'},token:text})),simulation:{type:'boolean',enum:[true]}}),'FAN',true),
    '/api/v1/access/validate-entry':post('Validar firma e ingreso único',
      object({attemptId:uuid,token:text}),object({ticketId:uuid,admitted:{type:'boolean'}}),'GATE_OPERATOR')
  }
};
