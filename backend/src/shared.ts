export class BusinessError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export const conflict = (code: string, message: string) => new BusinessError(409, code, message);
export const missing = () => new BusinessError(404, 'NOT_FOUND', 'Recurso no encontrado.');
export interface Sql {
  query(statement: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
}
export interface Transaction { <T>(run: (db: Sql) => Promise<T>): Promise<T>; }
