import { describe, expect, test } from "bun:test"
import ReloadPlugin from "../src/index"

describe("ReloadPlugin", () => {
  test("returns disabled hooks when config disables plugin", async () => {
    const hooks = await ReloadPlugin({ config: { "@jms830/opencode-reload": { enabled: false } } })

    expect(hooks).toEqual({})
  })

  test("handles reload and restart command events", async () => {
    const calls: string[] = []
    const hooks = await ReloadPlugin({
      directory: "/tmp/project",
      client: { config: { reload: async () => { calls.push("native") } } },
    })

    await hooks.event?.({ event: { type: "tui.command.execute", properties: { command: "reload" } } })
    await hooks.event?.({ event: { type: "tui.command.execute", properties: { command: "restart" } } })

    expect(calls).toEqual(["native", "native"])
  })

  test("injects command config entries", async () => {
    const hooks = await ReloadPlugin({
      client: { config: { reload: async () => {} } },
    })
    const config: { command?: Record<string, { template: string; description: string; subtask?: boolean }> } = {}

    await hooks.config?.(config)

    expect(config.command?.reload).toBeDefined()
    expect(config.command?.restart).toBeDefined()
  })

  test("publishes reload events when the host exposes tui.publish", async () => {
    const published: string[] = []
    const hooks = await ReloadPlugin({
      client: {
        config: { reload: async () => {} },
        tui: { publish: async (event) => { published.push(event.type) } },
      },
    })

    await hooks.event?.({ event: { type: "tui.command.execute", properties: { command: "reload" } } })

    expect(published).toContain("reload.before")
    expect(published).toContain("reload.after")
  })

  test("publishes pending event when reload waits for active session", async () => {
    const published: string[] = []
    const hooks = await ReloadPlugin({
      client: {
        config: { reload: async () => {} },
        tui: { publish: async (event) => { published.push(event.type) } },
      },
    })

    await hooks.event?.({ event: { type: "session.status", properties: { sessionID: "s1", status: "thinking" } } })
    await hooks.event?.({ event: { type: "tui.command.execute", properties: { command: "reload" } } })

    expect(published).toContain("config.reload.pending")
  })
})
