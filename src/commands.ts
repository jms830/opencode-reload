import type { OpenCodeEvent, ReloadPluginConfig, ReloadRequest } from "./types"

export type ReloadInvoker = (request: ReloadRequest) => Promise<unknown>

export function commandNameFromEvent(event: OpenCodeEvent): string | undefined {
  if (event.type !== "tui.command.execute") return undefined
  const command = event.properties?.command
  return typeof command === "string" ? command.replace(/^\//, "") : undefined
}

export async function handleCommandEvent(event: OpenCodeEvent, config: ReloadPluginConfig, reload: ReloadInvoker): Promise<boolean> {
  const command = commandNameFromEvent(event)
  if (command === "reload") {
    await reload({ trigger: "slash" })
    return true
  }
  if (command === "restart" && config.registerRestartAlias) {
    await reload({ trigger: "restart" })
    return true
  }
  return false
}
