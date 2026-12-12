/** Every service call returns this. It never throws. */
export interface ApiResult<T = unknown> {
  ok: boolean;
  status: number; // HTTP status (0 = network problem)
  message: string;
  data: T | null;
  errors: Record<string, string[]>;
  raw: Record<string, unknown>;
}

export interface Pagination { page: number; page_size: number; total: number; total_pages: number }
