export type LogLevel = "silent" | "error" | "warn" | "info" | "debug"

export type ReloadTrigger = "slash" | "restart" | "watcher" | "api"

export type ReloadPath = "native" | "polyfill"

export type ReloadPluginConfig = {
  enabled: boolean
  autoReload: boolean
  watch: string[]
  debounceMs: number
  registerRestartAlias: boolean
  logLevel: LogLevel
}

export type PartialReloadPluginConfig = Partial<ReloadPluginConfig>

export type ReloadRequest = {
  trigger: ReloadTrigger
  changedPath?: string
}

export type ReloadResult = {
  path: ReloadPath
  immediate: boolean
}

export type OpenCodeClient = {
  config?: {
    reload?: (parameters?: Record<string, unknown>) => Promise<unknown>
  }
  session?: {
    command?: (parameters: { name: string }) => Promise<unknown>
  }
  tui?: {
    toast?: (input: { message: string; variant?: "info" | "error" | "success" | "warning" }) => Promise<unknown>
    publish?: (event: { type: string; properties?: Record<string, unknown> | undefined }) => Promise<unknown>
  }
}

export type OpenCodePluginContext = {
  client?: OpenCodeClient
  directory?: string
  worktree?: string
  project?: Record<string, unknown>
  $?: unknown
  config?: Record<string, unknown>
}

export type OpenCodeConfigObject = {
  command?: Record<string, { template: string; description: string; subtask?: boolean }>
  [key: string]: unknown
}

export type OpenCodeEvent = {
  type: string
  properties?: Record<string, unknown>
}

export type FeatureSet = {
  hasNativeReload: boolean
}

export type BeforeReloadPayload = {
  trigger: ReloadTrigger
  changedPath?: string | undefined
  nativeAvailable: boolean
}

export type AfterReloadPayload = {
  trigger: ReloadTrigger
  path: ReloadPath
  durationMs: number
}

export type BeforeReloadResult = {
  cancel?: boolean
  reason?: string
}

export type SpawnFn = (command: string[], options: { cwd: string; env: Record<string, string | undefined> }) => Promise<void> | void
