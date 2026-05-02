import { describe, expect, test } from "bun:test"
import { DEFAULT_CONFIG, readReloadConfig } from "../src/config"

describe("readReloadConfig", () => {
  test("returns defaults when no config is present", () => {
    expect(readReloadConfig(undefined)).toEqual(DEFAULT_CONFIG)
  })

  test("reads the scoped package config first", () => {
    const config = readReloadConfig({
      "@jms830/opencode-reload": { autoReload: true, debounceMs: 100 },
      "opencode-reload": { autoReload: false, debounceMs: 2000 },
    })

    expect(config.autoReload).toBe(true)
    expect(config.debounceMs).toBe(100)
  })

  test("falls back to the unscoped config key", () => {
    const config = readReloadConfig({
      "opencode-reload": { registerRestartAlias: false, logLevel: "debug" },
    })

    expect(config.registerRestartAlias).toBe(false)
    expect(config.logLevel).toBe("debug")
  })

  test("ignores invalid values and keeps safe defaults", () => {
    const config = readReloadConfig({
      "@jms830/opencode-reload": {
        enabled: "yes",
        autoReload: "true",
        watch: ["opencode.jsonc", 7],
        debounceMs: -1,
        registerRestartAlias: "no",
        logLevel: "trace",
      },
    })

    expect(config).toEqual(DEFAULT_CONFIG)
  })
})
