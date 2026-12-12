/** Every service call returns this. It never throws. */
export interface ApiResult<T = unknown> {
  ok: boolean;
  status: number; // HTTP status (0 = network problem)
  message: string; // backend message, exactly as received
  data: T | null;
  errors: Record<string, string[]>;
  raw: Record<string, unknown>; // whole JSON body (scope_applied, user_account ...)
}

export type FieldErrors = Record<string, string>;
