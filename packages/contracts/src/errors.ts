/** Body of every non-2xx API response. */
export interface ApiError {
  /** Stable, machine-readable code, for example JOB_NOT_FOUND. */
  code: string;
  /** Human-readable explanation. Not shown to users as is. */
  message: string;
}
