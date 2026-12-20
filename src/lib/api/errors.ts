import type { ApiValidationErrors } from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errors?: ApiValidationErrors,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** What to tell the user: the fields that are wrong, or what went wrong. */
export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (!(error instanceof ApiError)) return fallback;
  return Object.values(error.errors ?? {}).flat().join(" ") || error.message;
}
