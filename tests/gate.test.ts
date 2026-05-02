import { describe, expect, test } from "bun:test"
import { ReloadGate } from "../src/gate"

describe("ReloadGate", () => {
  test("runs immediately when no session is active", async () => {
    const gate = new ReloadGate()
    let calls = 0

    const immediate = await gate.runWhenIdle(async () => {
      calls++
    })

    expect(immediate).toBe(true)
    expect(calls).toBe(1)
  })

  test("queues work while active and runs after idle", async () => {
    const gate = new ReloadGate()
    gate.markActive("session-1")
    let calls = 0

    const immediate = await gate.runWhenIdle(async () => {
      calls++
    })

    expect(immediate).toBe(false)
    expect(calls).toBe(0)

    await gate.markIdle("session-1")
    expect(calls).toBe(1)
  })

  test("collapses multiple queued requests into one", async () => {
    const gate = new ReloadGate()
    gate.markActive("session-1")
    let calls = 0

    await gate.runWhenIdle(async () => {
      calls++
    })
    await gate.runWhenIdle(async () => {
      calls++
    })

    await gate.markIdle("session-1")
    expect(calls).toBe(1)
  })
})
