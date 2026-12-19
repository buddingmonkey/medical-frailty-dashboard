import {
  type CoverageRebuildRequest,
  type CoverageRebuildResponse,
  coverageRebuildResponseSchema,
} from '@mfcd/shared'

import { ApiError, sendJson } from './api'

// Rebuild coverage (docs/deployment.md, "Preview data"), as Admin → Unified categories runs it
// for every state and the publish and rollback pages run it for one state whose recompute found
// the database busy (components/admin/CoverageUpdate.vue). The API does a bounded amount of
// work per call (about 0.5 s of D1 time, apps/api/src/routes/admin/coverage.ts) and answers
// with progress and a cursor; this calls again until it is done.
//
// D1 limits load over a 10-second window ("Too many resources consumed within a 10 second
// window", preview 2026-11-05), so it pauses between calls: at most about 0.5 s of D1 work per
// 2 s or so, well under the load that failed. 54 calls on preview (19 categories, 51 states,
// 44 states' pairs), so the pauses add about 80 s. When D1 still answers busy (`retryable`), it
// waits longer each time and sends the same cursor again, which is safe because a unit writes
// only what is still missing; after the last retry it throws the error.

/** Pause between two calls. */
export const CALL_PAUSE_MS = 1500
/** Waits before each retry of a call that found the database busy. */
export const RETRY_WAITS_MS = [5000, 10_000, 20_000]

export const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })

export interface CoverageRebuildHooks {
  /** After each call that succeeded. */
  onProgress?: (progress: CoverageRebuildResponse['progress']) => void
  /** True while a busy call waits to be retried, then false. */
  onWaiting?: (waiting: boolean) => void
}

/** One call, retried after a wait while the database is busy. */
async function rebuildCall(
  body: CoverageRebuildRequest,
  hooks: CoverageRebuildHooks,
): Promise<CoverageRebuildResponse> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await sendJson(
        'POST',
        '/api/admin/coverage/rebuild',
        body,
        coverageRebuildResponseSchema,
      )
    } catch (err) {
      const wait = RETRY_WAITS_MS[attempt]
      if (!(err instanceof ApiError && err.retryable) || wait === undefined) throw err
      hooks.onWaiting?.(true)
      await sleep(wait)
    } finally {
      hooks.onWaiting?.(false)
    }
  }
}

/**
 * Calls the rebuild until it is done. `scope` limits it to one state (after a busy publish or
 * rollback). The answer is the last call's, with `ms` summed over every call.
 */
export async function runCoverageRebuild(
  scope: CoverageRebuildRequest['scope'],
  hooks: CoverageRebuildHooks = {},
): Promise<CoverageRebuildResponse> {
  let body: CoverageRebuildRequest = scope ? { scope } : {}
  let ms = 0
  for (;;) {
    // `body` changes only after a call succeeds, so a retry resends the last good cursor.
    const r = await rebuildCall(body, hooks)
    ms += r.ms
    hooks.onProgress?.(r.progress)
    if (r.done || !r.next) return { ...r, ms }
    body = { ...(scope ? { scope } : {}), cursor: r.next }
    await sleep(CALL_PAUSE_MS)
  }
}
