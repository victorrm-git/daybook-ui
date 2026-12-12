export interface FieldError {
  field: string;
  message: string;
}

/** Normalised version of the ProblemDetail (RFC 9457) responses of daybook-service. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly detail?: string,
    readonly errors: FieldError[] = [],
    /** Extra ProblemDetail fields, e.g. `missing` for CLOSE_INCOMPLETE. */
    readonly extra: Record<string, unknown> = {},
  ) {
    super(detail ?? code);
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }
}
