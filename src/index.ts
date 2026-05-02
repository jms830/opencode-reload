import { handleCommandEvent } from "./commands"
import { readReloadConfig } from "./config"
import { createOpenCodeEventSink } from "./events"
import { detectFeatures } from "./feature-detect"
import { ReloadGate } from "./gate"
import { createNativeReload } from "./reload-native"
import { createPolyfillReload } from "./reload-polyfill"
import { startFsWatcher } from "./watcher"
import type { OpenCodeConfigObject, OpenCodeEvent, OpenCodePluginContext } from "./types"

type PluginHooks = {
  event?: (input: { event: OpenCodeEvent }) => Promise<void>
  config?: (config: OpenCodeConfigObject) => Promise<void> | void
}

export async function ReloadPlugin(context: OpenCodePluginContext = {}): Promise<PluginHooks> {
  const config = readReloadConfig(context.config)
  if (!config.enabled) return {}

  const features = detectFeatures(context)
  const events = createOpenCodeEventSink(context.client?.tui?.publish)
  const gate = new ReloadGate()
  const reload = features.hasNativeReload
    ? createNativeReload({ client: context.client, events })
    : createPolyfillReload({
        cwd: context.directory ?? process.cwd(),
        executable: "opencode",
        supportsContinue: true,
        events,
        spawn: async (command, options) => {
          Bun.spawn(command, { cwd: options.cwd, env: options.env, stdin: "inherit", stdout: "inherit", stderr: "inherit" })
        },
        exit: () => process.exit(0),
      })

  let stopWatcher: (() => void) | undefined
  if (config.autoReload) {
    stopWatcher = startFsWatcher({
      root: context.directory ?? process.cwd(),
      patterns: config.watch,
      debounceMs: config.debounceMs,
      reload: async (changedPath) => {
        await gate.runWhenIdle(async () => {
          await runReloadSafely(reload, { trigger: "watcher", changedPath }, context)
        })
      },
    })
  }

  return {
    config(openCodeConfig) {
      openCodeConfig.command ??= {}
      openCodeConfig.command.reload ??= {
        template: "Reload OpenCode configuration by triggering the opencode-reload plugin.",
        description: "Reload OpenCode configuration",
        subtask: false,
      }
      if (config.registerRestartAlias) {
        openCodeConfig.command.restart ??= {
          template: "Restart OpenCode by triggering the opencode-reload plugin.",
          description: "Restart OpenCode and continue the current session",
          subtask: false,
        }
      }
    },
    async event({ event }) {
      const sessionID = readSessionID(event)
      if (event.type === "server.instance.disposed") stopWatcher?.()
      if (event.type === "session.status" && sessionID && isActiveStatus(event.properties?.status)) gate.markActive(sessionID)
      if (event.type === "session.idle" && sessionID) await gate.markIdle(sessionID)
      await handleCommandEvent(event, config, async (request) => {
        const immediate = await gate.runWhenIdle(async () => { await runReloadSafely(reload, request, context) })
        if (!immediate) await context.client?.tui?.publish?.({ type: "config.reload.pending", properties: { pending: true } })
      })
    },
  }
}

async function runReloadSafely(
  reload: (request: { trigger: "slash" | "restart" | "watcher" | "api"; changedPath?: string }) => Promise<unknown>,
  request: { trigger: "slash" | "restart" | "watcher" | "api"; changedPath?: string },
  context: OpenCodePluginContext,
): Promise<void> {
  try {
    await reload(request)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await context.client?.tui?.toast?.({ message: `Reload failed: ${message}`, variant: "error" })
  }
}

function readSessionID(event: OpenCodeEvent): string | undefined {
  const value = event.properties?.sessionID ?? event.properties?.sessionId ?? event.properties?.id
  return typeof value === "string" ? value : undefined
}

function isActiveStatus(status: unknown): boolean {
  return status === "thinking" || status === "executing" || status === "busy" || status === "running"
}

export default ReloadPlugin
