import {
  adminErrorMessage,
  classifyServerError,
  type CoveragePending,
  coverageStaleWarning,
  type ErrorBody,
  errorReferenceSchema,
  isRetryableServerError,
  publicErrorMessage,
} from '@mfcd/shared'
import type { Context } from 'hono'

import type { AppEnv } from '../types'

/** The request's cf-ray when it has a usable one, else a short random id. */
function errorReference(c: Context<AppEnv>): string {
  const ray = errorReferenceSchema.safeParse(c.req.header('cf-ray'))
  return ray.success ? ray.data : crypto.randomUUID().slice(0, 8)
}

/**
 * The error's message with the messages of its causes: drizzle's `db.run` throws "Failed to run
 * the query '…'" with D1's own error ("D1_ERROR: D1 DB is overloaded…") only as its `cause`.
 * Used to classify the error, not to log it.
 */
function messageChain(err: unknown): string {
  const parts: string[] = [err instanceof Error ? err.message : String(err)]
  let cause: unknown = err instanceof Error ? err.cause : undefined
  for (let depth = 0; depth < 5 && cause instanceof Error; depth++) {
    parts.push(cause.message)
    cause = cause.cause
  }
  return parts.join('\n')
}

/**
 * `app.onError`: one JSON log line with a reference, and a 500. Admin routes (behind Access)
 * get a plain-language message for the D1 failures an admin can hit, with the reference to quote
 * (texts in packages/shared/src/errors.ts), and `retryable: true` when the database was busy, so
 * the page can wait and try again. Every other route keeps the generic text, so no internals
 * reach the public. The log holds the error message, method and path only: no body.
 */
export function onServerError(err: Error, c: Context<AppEnv>): Response {
  const ref = errorReference(c)
  console.error(
    JSON.stringify({
      level: 'error',
      message: err.message,
      method: c.req.method,
      path: c.req.path,
      ref,
    }),
  )
  const admin = c.req.path === '/api/admin' || c.req.path.startsWith('/api/admin/')
  if (!admin) return c.json({ error: publicErrorMessage } satisfies ErrorBody, 500)
  const kind = classifyServerError(messageChain(err))
  const body: ErrorBody = {
    error: adminErrorMessage(kind, ref),
    ...(isRetryableServerError(kind) ? { retryable: true } : {}),
  }
  return c.json(body, 500)
}

/**
 * Runs the coverage recompute that follows a committed save (placements, pair similarity). The
 * save stands either way, so a failure here is logged with a reference and returned as the
 * answer's `warning` (Rebuild coverage repairs it) instead of a 500 that would read as "not
 * saved".
 *
 * When the failure was D1 being busy ("overloaded", production 2026-12-19, publishing lists of
 * 6k to 22k entries) and the caller says what is left (`pending`, read after the failure), the
 * answer also carries `coveragePending`: the admin page then waits and runs the paced rebuild
 * for that state itself (apps/web/src/components/admin/CoverageUpdate.vue). The save itself is
 * never sent again.
 */
export async function recomputeAfterSave(
  c: Context<AppEnv>,
  work: () => Promise<unknown>,
  pending?: () => CoveragePending,
): Promise<{ warning?: string; coveragePending?: CoveragePending }> {
  try {
    await work()
    return {}
  } catch (err) {
    const ref = errorReference(c)
    const message = err instanceof Error ? err.message : String(err)
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'recompute.after-save',
        message,
        method: c.req.method,
        path: c.req.path,
        ref,
      }),
    )
    const busy = isRetryableServerError(classifyServerError(messageChain(err)))
    return {
      warning: coverageStaleWarning(ref),
      ...(busy && pending ? { coveragePending: pending() } : {}),
    }
  }
}
