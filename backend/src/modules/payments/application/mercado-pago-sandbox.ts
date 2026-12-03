import { randomUUID } from 'node:crypto';
import { BusinessError, conflict, missing, type Sql, type Transaction } from '../../../shared';

export interface SandboxAttempt {
  reservationId:string;
  buyerId:string;
  attemptId:string;
  totalCents:number;
  expiresAt:Date;
  providerOrderId?:string;
  checkoutUrl?:string;
  state:'pending'|'paid'|'expired';
  paidOrderId?:string;
}
export interface SandboxOrdersPort {
  lock(reservation:string):Promise<void>;
  find(reservation:string):Promise<SandboxAttempt|undefined>;
  byProvider(id:string):Promise<SandboxAttempt|undefined>;
  add(attempt:SandboxAttempt):Promise<void>;
  connect(attempt:SandboxAttempt,order:{id:string;url:string}):Promise<void>;
  finish(id:string,state:'paid'|'expired',orderId?:string):Promise<void>;
}
export interface SandboxGateway {
  requireTestSeller():Promise<void>;
  create(attempt:SandboxAttempt,email:string):Promise<{id:string;url:string}>;
  accredited(attempt:SandboxAttempt):Promise<boolean>;
}
export class MercadoPagoSandbox {
  constructor(private readonly tx:Transaction,private readonly repo:(db:Sql)=>SandboxOrdersPort,
    private readonly pending:(db:Sql,id:string,buyer:string)=>Promise<{unitCents:number;quantity:number;expiresAt:Date}>,
    private readonly gateway:SandboxGateway,
    private readonly settle:(attempt:SandboxAttempt)=>Promise<string>) {}

  async start(reservationId:string,buyerId:string,email:string) {
    await this.gateway.requireTestSeller();
    const attempt=await this.tx(async db=>{
      const store=this.repo(db);
      await store.lock(reservationId);
      const before=await store.find(reservationId);
      if(before){
        if(before.buyerId!==buyerId)throw missing();
        if(before.state!=='pending' || before.expiresAt.getTime()<=Date.now())
          throw conflict('RESERVATION_UNAVAILABLE','La reserva ya no permite iniciar un pago.');
        return before;
      }
      const hold=await this.pending(db,reservationId,buyerId);
      if(hold.expiresAt.getTime()-Date.now()<330_000)
        throw conflict('RESERVATION_UNAVAILABLE','La reserva está por vencer.');
      const next:SandboxAttempt={reservationId,buyerId,attemptId:randomUUID(),
        totalCents:hold.unitCents*hold.quantity,expiresAt:hold.expiresAt,state:'pending'};
      await store.add(next);
      return next;
    });
    if(attempt.checkoutUrl)return {checkoutUrl:attempt.checkoutUrl};
    const order=await this.gateway.create(attempt,email);
    await this.tx(db=>this.repo(db).connect(attempt,order));
    return {checkoutUrl:order.url};
  }

  async status(reservation:string,buyer:string) {
    const attempt=await this.tx(db=>this.repo(db).find(reservation));
    if(!attempt || attempt.buyerId!==buyer)throw missing();
    return this.reconcile(attempt);
  }

  async notify(orderId:string) {
    const attempt=await this.tx(db=>this.repo(db).byProvider(orderId));
    if(attempt)await this.reconcile(attempt);
    return {accepted:true};
  }

  private async reconcile(attempt:SandboxAttempt) {
    if(attempt.state!=='pending')return {state:attempt.state,orderId:attempt.paidOrderId};
    if(!attempt.providerOrderId || !await this.gateway.accredited(attempt)) {
      return {state:attempt.expiresAt.getTime()<=Date.now()?'expired':'pending'};
    }
    try {
      const orderId=await this.settle(attempt);
      await this.tx(db=>this.repo(db).finish(attempt.attemptId,'paid',orderId));
      return {state:'paid',orderId};
    }catch(error){
      if(!(error instanceof BusinessError)||error.code!=='RESERVATION_EXPIRED')throw error;
      await this.tx(db=>this.repo(db).finish(attempt.attemptId,'expired'));
      return {state:'expired'};
    }
  }
}
