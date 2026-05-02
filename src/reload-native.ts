import type { EventSink } from "./events"
import type { OpenCodeClient, ReloadRequest, ReloadResult } from "./types"

export function createNativeReload(input: { client: OpenCodeClient | undefined; events: EventSink }): (request: ReloadRequest) => Promise<ReloadResult> {
  return async (request) => {
    const started = Date.now()
    const before = await input.events.beforeReload({
      trigger: request.trigger,
      changedPath: request.changedPath,
      nativeAvailable: true,
    })
    if (before.cancel) throw new Error(before.reason ?? "Reload cancelled")

    const reload = input.client?.config?.reload
    if (typeof reload !== "function") throw new Error("Native OpenCode reload API is not available")
    await reload({})

    await input.events.afterReload({
      trigger: request.trigger,
      path: "native",
      durationMs: Date.now() - started,
    })
    return { path: "native", immediate: true }
  }
}
