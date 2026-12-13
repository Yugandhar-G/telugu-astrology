// Shared JSON response and zod-parsing helpers for src/app/api/** routes.
// Every response is `{ success, data? | error? }`.

import { NextResponse } from 'next/server';
import type { z, ZodError } from 'zod';

const NO_STORE = { 'Cache-Control': 'no-store' };

export function jsonError(status: number, error: string): NextResponse {
  return NextResponse.json({ success: false, error }, { status, headers: NO_STORE });
}

/** `{success:true}` or `{success:true,data}` with `Cache-Control: no-store`. */
export function jsonOk(data?: unknown): NextResponse {
  const body = data === undefined ? { success: true } : { success: true, data };
  return NextResponse.json(body, { headers: NO_STORE });
}

/** `Invalid <path>: <message>` from the first zod issue. */
export function formatZodError(error: ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Invalid request';
  const path = issue.path.length ? issue.path.join('.') : 'request';
  return `Invalid ${path}: ${issue.message}`;
}

export type ParseResult<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

export function parseWith<S extends z.ZodTypeAny>(input: unknown, schema: S): ParseResult<z.output<S>> {
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, response: jsonError(400, formatZodError(result.error)) };
}

export async function parseJsonBody<S extends z.ZodTypeAny>(req: Request, schema: S): Promise<ParseResult<z.output<S>>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { ok: false, response: jsonError(400, 'Invalid JSON body') };
  }
  return parseWith(body, schema);
}

export function parseSearchParams<S extends z.ZodTypeAny>(params: URLSearchParams, schema: S): ParseResult<z.output<S>> {
  return parseWith(Object.fromEntries(params.entries()), schema);
}
