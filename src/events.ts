import type { AfterReloadPayload, BeforeReloadPayload, BeforeReloadResult } from "./types"

export type EventSink = {
  beforeReload(payload: BeforeReloadPayload): Promise<BeforeReloadResult>
  afterReload(payload: AfterReloadPayload): Promise<void>
  emit(name: string, payload?: Record<string, unknown>): Promise<void>
}

type EventSinkOptions = {
  beforeReload?: (payload: BeforeReloadPayload) => Promise<BeforeReloadResult> | BeforeReloadResult
  afterReload?: (payload: AfterReloadPayload) => Promise<void> | void
  emit?: (name: string, payload?: Record<string, unknown>) => Promise<void> | void
}

export function createEventSink(options: EventSinkOptions = {}): EventSink {
  return {
    async beforeReload(payload) {
      await options.emit?.("reload.before", payload)
      return (await options.beforeReload?.(payload)) ?? {}
    },
    async afterReload(payload) {
      await options.emit?.("reload.after", payload)
      await options.afterReload?.(payload)
    },
    async emit(name, payload) {
      await options.emit?.(name, payload)
    },
  }
}

export function createOpenCodeEventSink(publish?: (event: { type: string; properties?: Record<string, unknown> | undefined }) => Promise<unknown>): EventSink {
  return createEventSink({
    emit: async (name, payload) => {
      await publish?.({ type: name, properties: payload })
    },
  })
}
