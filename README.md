# opencode-reload

`@jms830/opencode-reload` is a small OpenCode plugin for reloading configuration while native reload support rolls out.

It provides:

- `/reload` compatibility for OpenCode builds that do not yet expose native reload;
- `/restart` as an alias, enabled by default;
- automatic delegation to `client.config.reload()` when native support exists;
- optional config-file auto-reload;
- a small event surface for other plugins: `reload.before`, `reload.after`, and mirrored `config.reload.*` events.

The plugin is intentionally boring. It does not patch OpenCode internals. If native reload is unavailable, it restarts OpenCode with `--continue` from the same working directory.

## Install

```bash
bun add @jms830/opencode-reload
```

Then add it to `opencode.jsonc`:

```jsonc
{
  "plugin": ["@jms830/opencode-reload"]
}
```

## Use

Run either command from OpenCode:

```text
/reload
/restart
```

When OpenCode exposes native reload, the plugin delegates to it. Otherwise, it performs a process restart with `--continue`.

## Configuration

Auto-reload is off by default. Enable it only if you want OpenCode to reload after config saves:

```jsonc
{
  "@jms830/opencode-reload": {
    "autoReload": true,
    "watch": ["opencode.jsonc", ".opencode/**", "AGENTS.md"],
    "debounceMs": 750,
    "registerRestartAlias": true,
    "logLevel": "info"
  }
}
```

If your OpenCode build does not support scoped plugin config keys, use the fallback key:

```jsonc
{
  "opencode-reload": {
    "autoReload": true
  }
}
```

## Behavior

### Native path

If `client.config.reload()` exists, the plugin calls it and lets OpenCode handle config invalidation, plugin reloads, MCP restarts, LSP restarts, and TUI reload state.

### Polyfill path

If native reload is unavailable, the plugin waits for the current session to become idle, spawns a new OpenCode process with `--continue`, inherits stdio and environment, then exits the old process.

This preserves the session better than asking users to quit and restart manually, but it is still a restart. In-flight tool calls are not preserved.

## Events

The plugin emits:

| Event | Payload |
| --- | --- |
| `reload.before` | `{ trigger, changedPath?, nativeAvailable }` |
| `reload.after` | `{ trigger, path, durationMs }` |
| `config.reload.executing` | `{ executing: true }` on the polyfill path |
| `config.reload.done` | `{}` on the polyfill path |

`reload.before` is cancellable by integrations that use the internal event sink. Public OpenCode event-bus wiring depends on the plugin APIs exposed by the host OpenCode version.

## When not to use this

Do not use this plugin if your OpenCode build already has a native `/reload` command and you do not need `/restart` or opt-in auto-reload.

## Deprecation path

This package is a bridge. Once supported OpenCode versions all ship native reload:

1. remove the polyfill restart path;
2. keep `/restart` only if users still want it;
3. keep the watcher only if upstream does not provide auto-reload;
4. archive the package if OpenCode covers the full workflow.

## Development

```bash
bun install
bun test
bun run typecheck
bun run build
bun run verify
```

## License

MIT
