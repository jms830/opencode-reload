import type { LogLevel, ReloadPluginConfig } from "./types"

export const SCOPED_CONFIG_KEY = "@jms830/opencode-reload"
export const UNSCOPED_CONFIG_KEY = "opencode-reload"

export const DEFAULT_CONFIG: ReloadPluginConfig = {
  enabled: true,
  autoReload: false,
  watch: ["opencode.jsonc", ".opencode/**", "AGENTS.md"],
  debounceMs: 750,
  registerRestartAlias: true,
  logLevel: "info",
}

const LOG_LEVELS = new Set<LogLevel>(["silent", "error", "warn", "info", "debug"])

export function readReloadConfig(input: unknown): ReloadPluginConfig {
  const root = isRecord(input) ? input : {}
  const raw = isRecord(root[SCOPED_CONFIG_KEY])
    ? root[SCOPED_CONFIG_KEY]
    : isRecord(root[UNSCOPED_CONFIG_KEY])
      ? root[UNSCOPED_CONFIG_KEY]
      : {}

  return {
    enabled: booleanOr(raw.enabled, DEFAULT_CONFIG.enabled),
    autoReload: booleanOr(raw.autoReload, DEFAULT_CONFIG.autoReload),
    watch: watchOr(raw.watch, DEFAULT_CONFIG.watch),
    debounceMs: debounceOr(raw.debounceMs, DEFAULT_CONFIG.debounceMs),
    registerRestartAlias: booleanOr(raw.registerRestartAlias, DEFAULT_CONFIG.registerRestartAlias),
    logLevel: logLevelOr(raw.logLevel, DEFAULT_CONFIG.logLevel),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback
}

function watchOr(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return [...fallback]
  if (!value.every((item) => typeof item === "string" && item.length > 0)) return [...fallback]
  return [...value]
}

function debounceOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback
}

function logLevelOr(value: unknown, fallback: LogLevel): LogLevel {
  return typeof value === "string" && LOG_LEVELS.has(value as LogLevel) ? (value as LogLevel) : fallback
}
