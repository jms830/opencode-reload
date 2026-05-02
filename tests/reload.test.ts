import { describe, expect, test } from "bun:test"
import { createEventSink } from "../src/events"
import { createNativeReload } from "../src/reload-native"
import { buildPolyfillCommand, createPolyfillReload } from "../src/reload-polyfill"

describe("native reload", () => {
  test("emits before and after events while delegating to client.config.reload", async () => {
    const seen: string[] = []
    const events = createEventSink({ emit: async (name) => { seen.push(name) } })
    let called = false
    const reload = createNativeReload({
      client: { config: { reload: async () => { called = true } } },
      events,
    })

    const result = await reload({ trigger: "slash" })

    expect(called).toBe(true)
    expect(result.path).toBe("native")
    expect(seen).toEqual(["reload.before", "reload.after"])
  })

  test("cancels when before hook requests cancellation", async () => {
    const events = createEventSink({ beforeReload: async () => ({ cancel: true, reason: "blocked" }) })
    let called = false
    const reload = createNativeReload({
      client: { config: { reload: async () => { called = true } } },
      events,
    })

    await expect(reload({ trigger: "slash" })).rejects.toThrow("blocked")
    expect(called).toBe(false)
  })
})

describe("polyfill reload", () => {
  test("builds an opencode --continue command", () => {
    const command = buildPolyfillCommand({ executable: "opencode", supportsContinue: true })

    expect(command).toEqual(["opencode", "--continue"])
  })

  test("emits events and spawns restart command", async () => {
    const seen: string[] = []
    const spawned: string[][] = []
    const events = createEventSink({ emit: async (name) => { seen.push(name) } })
    const reload = createPolyfillReload({
      cwd: "/tmp/project",
      executable: "opencode",
      supportsContinue: true,
      events,
      spawn: async (command) => { spawned.push(command) },
      exit: () => {},
    })

    const result = await reload({ trigger: "restart" })

    expect(result.path).toBe("polyfill")
    expect(spawned).toEqual([["opencode", "--continue"]])
    expect(seen).toEqual(["reload.before", "config.reload.executing", "reload.after", "config.reload.done"])
  })
})
