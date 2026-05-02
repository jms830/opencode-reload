import type { EventSink } from "./events"
import type { ReloadRequest, ReloadResult, SpawnFn } from "./types"

export function buildPolyfillCommand(options: { executable: string; supportsContinue: boolean }): string[] {
  return options.supportsContinue ? [options.executable, "--continue"] : [options.executable]
}

export function createPolyfillReload(input: {
  cwd: string
  executable?: string
  supportsContinue?: boolean
  events: EventSink
  spawn: SpawnFn
  exit?: () => void
}): (request: ReloadRequest) => Promise<ReloadResult> {
  return async (request) => {
    const started = Date.now()
    const before = await input.events.beforeReload({
      trigger: request.trigger,
      changedPath: request.changedPath,
      nativeAvailable: false,
    })
    if (before.cancel) throw new Error(before.reason ?? "Reload cancelled")

    await input.events.emit("config.reload.executing", { executing: true })
    const command = buildPolyfillCommand({
      executable: input.executable ?? "opencode",
      supportsContinue: input.supportsContinue ?? true,
    })
    await input.spawn(command, { cwd: input.cwd, env: process.env })
    await input.events.afterReload({
      trigger: request.trigger,
      path: "polyfill",
      durationMs: Date.now() - started,
    })
    await input.events.emit("config.reload.done", {})
    input.exit?.()
    return { path: "polyfill", immediate: true }
  }
}
