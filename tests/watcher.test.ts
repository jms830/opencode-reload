import { describe, expect, test } from "bun:test"
import { createDebouncedReloader, shouldWatchPath } from "../src/watcher"

describe("shouldWatchPath", () => {
  test("matches default config paths", () => {
    const patterns = ["opencode.jsonc", ".opencode/**", "AGENTS.md"]

    expect(shouldWatchPath("opencode.jsonc", patterns)).toBe(true)
    expect(shouldWatchPath(".opencode/commands/reload.md", patterns)).toBe(true)
    expect(shouldWatchPath("AGENTS.md", patterns)).toBe(true)
  })

  test("ignores generated paths", () => {
    const patterns = ["**/*"]

    expect(shouldWatchPath("dist/index.js", patterns)).toBe(false)
    expect(shouldWatchPath("node_modules/pkg/index.js", patterns)).toBe(false)
    expect(shouldWatchPath(".git/config", patterns)).toBe(false)
  })

  test("respects custom literal paths", () => {
    expect(shouldWatchPath("custom.json", ["custom.json"])).toBe(true)
    expect(shouldWatchPath("other.json", ["custom.json"])).toBe(false)
  })
})

describe("createDebouncedReloader", () => {
  test("collapses bursts into one reload", async () => {
    let calls = 0
    const reloader = createDebouncedReloader(5, async () => {
      calls++
    })

    reloader("opencode.jsonc")
    reloader("opencode.jsonc")
    reloader("opencode.jsonc")
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(calls).toBe(1)
  })
})
