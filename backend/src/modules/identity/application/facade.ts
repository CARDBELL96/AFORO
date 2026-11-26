export type Role = 'FAN'|'GATE_OPERATOR';
export interface IIdentityModuleFacade {
  session(role:Role,operatorKey?:string):{token:string};
  authorize(header:string|undefined,role:Role):string;
}
