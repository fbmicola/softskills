import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "./errors";

/**
 * Extracts a single human-readable message from a ZodError, since API
 * responses must return plain text for forms to display — never the
 * structured `flatten()`/`issues` object.
 */
export function zodErrorMessage(error: ZodError): string {
  return error.issues[0]?.message ?? "Les dades no són vàlides.";
}

export function errorToResponse(error: unknown) {
  if (error instanceof UnauthorizedError) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
  if (error instanceof ForbiddenError) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
  if (error instanceof ConflictError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if (error instanceof NotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof ValidationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  throw error;
}
