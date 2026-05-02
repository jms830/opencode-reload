# opencode-reload Design

Date: 2026-05-01  
Repository: `github.com/jms830/opencode-reload`  
Package: `@jms830/opencode-reload`  
License: MIT

## Summary

`opencode-reload` is a small OpenCode plugin that provides `/reload` and `/restart` while OpenCode's native reload support is still landing. It detects native reload support at runtime. If native support exists, the plugin delegates to it. If not, the plugin performs a safe process restart with `--continue` from the same working directory.

The plugin must stay vanilla: no OpenCode fork, no private monkey patches, no large framework, and no fragile version checks. Its main job is to bridge the gap until OpenCode PR #9871 is available everywhere, then become a thin compatibility layer.

## Sources

The design is informed by these upstream discussions:

- `anomalyco/opencode#6719`: request for `/reload` to reload `opencode.jsonc`, global and project config, and `.opencode/` without restarting the TUI.
- `anomalyco/opencode#9871`: implementation of native `/reload`, `sdk.client.config.reload()`, and `config.reload.pending`, `config.reload.executing`, and `config.reload.done` events.
- `anomalyco/opencode#9113`: request for `/restart` as a workflow shortcut for config reloads.
- `anomalyco/opencode#6815`: request for a command palette action to reload configuration, commands, hooks, providers, MCP servers, and AGENTS.md changes.

## Goals

1. Provide `/reload` on current stable OpenCode builds that do not yet have native reload.
2. Provide `/restart` as an alias by default.
3. Delegate to native `sdk.client.config.reload()` when available.
4. Avoid version sniffing. Use runtime feature detection.
5. Support opt-in automatic reload when config files change.
6. Emit a stable, small event surface so other plugins can observe reloads.
7. Keep the package simple enough to delete or archive when native OpenCode support makes it unnecessary.

## Non-goals

- Do not fork or patch OpenCode core.
- Do not try to rebuild providers, keybinds, plugin lists, MCP clients, or the TUI in-process when OpenCode does not expose a native API.
- Do not preserve in-flight tool calls during the polyfill restart path.
- Do not support obsolete OpenCode versions. The support floor is the current stable line at implementation time.
- Do not add a plugin-specific daemon, database, or background service.

## User experience

### Manual reload

Users add the plugin, then run:

```text
/reload
```

If the active OpenCode build has native reload support, the plugin delegates to `sdk.client.config.reload()`. If not, it restarts OpenCode with `--continue` in the same working directory.

### Restart alias

The plugin registers `/restart` by default. It follows the same path as `/reload`. This keeps the user-facing mental model simple: reload means "apply config changes"; restart means "do the same thing, but I am expecting a restart if needed."

### Auto-reload

Auto-reload is off by default. Users can enable it in config. The implementation plan must confirm the exact OpenCode plugin config lookup available at the time of coding. The desired user-facing shape is:

```jsonc
{
  "opencode-reload": {
    "autoReload": true,
    "watch": ["opencode.jsonc", ".opencode/**", "AGENTS.md"],
    "debounceMs": 750,
    "registerRestartAlias": true,
    "logLevel": "info"
  }
}
```

When enabled, the plugin watches the configured paths, debounces changes, and triggers the same reload flow as `/reload`.

## Package shape

The package is a standalone npm package:

```text
opencode-reload/
├── package.json
├── tsconfig.json
├── README.md
├── LICENSE
├── src/
│   ├── index.ts
│   ├── feature-detect.ts
│   ├── reload-native.ts
│   ├── reload-polyfill.ts
│   ├── gate.ts
│   ├── watcher.ts
│   ├── events.ts
│   ├── commands.ts
│   ├── config.ts
│   ├── types.ts
│   └── log.ts
├── dist/
└── tests/
    ├── feature-detect.test.ts
    ├── gate.test.ts
    └── watcher.test.ts
```

The npm name is `@jms830/opencode-reload`. The GitHub repository is `github.com/jms830/opencode-reload`.

## Runtime architecture

The plugin has five internal areas.

### 1. Feature detection

`feature-detect.ts` probes the runtime instead of parsing OpenCode versions.

It checks:

- whether `client.config.reload` exists and is callable;
- whether upstream reload events appear on the bus;
- whether `/reload` is already owned by OpenCode.

If OpenCode owns a native surface, the plugin yields to it. This prevents slash command collisions after PR #9871 lands.

### 2. Native reload adapter

`reload-native.ts` is a thin wrapper around `sdk.client.config.reload()`.

It should:

- emit `reload.before`;
- call the native API;
- emit `reload.after` when the call resolves;
- let OpenCode handle pending, executing, done, bootstrap cycles, MCP teardown, LSP teardown, and TUI state.

The native adapter must not duplicate OpenCode's reload logic.

### 3. Polyfill reload adapter

`reload-polyfill.ts` handles OpenCode builds without native reload.

It should:

1. wait until the session gate reports idle;
2. emit `reload.before` and honor cancellation;
3. emit mirrored `config.reload.executing`;
4. spawn a fresh OpenCode process from the same working directory;
5. pass `--continue` when supported;
6. inherit stdio and environment;
7. exit the old process after spawning the new process;
8. emit `reload.after` and `config.reload.done` before exit when possible.

This path is intentionally a restart, not an in-process reload. That is the safest behavior available without OpenCode core support.

### 4. Session gate

`gate.ts` tracks active LLM turns using plugin events such as `session.status` and `session.idle`.

If a reload is requested during an active turn, the gate queues it until the turn finishes. This mirrors the design in PR #9871, where reload waits until active sessions and blockers clear.

The gate is best-effort. If a runtime does not emit enough session status detail, the plugin should prefer safety: show a warning and restart only on explicit slash command, not automatically from a watcher.

### 5. Watcher

`watcher.ts` implements opt-in auto-reload.

It should:

- watch only configured paths;
- debounce events;
- ignore generated files in `dist/`, `node_modules/`, `.git/`, and plugin state directories;
- collapse bursts into one reload;
- avoid reload loops from its own writes;
- call the same reload controller as slash commands.

## Event surface

The plugin mirrors upstream reload events and adds two plugin-specific lifecycle events.

| Event | Source | Cancellable | Payload |
| --- | --- | --- | --- |
| `reload.before` | Plugin | Yes | `{ trigger, path?, nativeAvailable }` |
| `reload.after` | Plugin | No | `{ trigger, path, durationMs }` |
| `config.reload.pending` | Native or plugin mirror | No | `{ pending }` |
| `config.reload.executing` | Native or plugin mirror | No | `{ executing, bootstrapCycle? }` |
| `config.reload.done` | Native or plugin mirror | No | `{ resumeSessionID? }` |

The plugin should keep this event surface small. More granular events create maintenance burden and make future native alignment harder.

## Command behavior

`commands.ts` owns command dispatch. OpenCode plugin documentation currently exposes `tui.command.execute`, custom tool registration, and command directories, but it does not clearly document a stable plugin API for adding first-class slash commands. The implementation must therefore prefer the least surprising native surface in this order:

1. use a documented command registration API if OpenCode exposes one by implementation time;
2. otherwise, intercept `tui.command.execute` for `reload` and `restart`;
3. otherwise, ship markdown command files as package assets and document the copy step.

The plugin should still present this as `/reload` and `/restart` to users, but the code must not depend on an undocumented private command registry.

Rules:

- Register `/reload` only when the engine does not already own it.
- Register `/restart` by default, unless config disables `registerRestartAlias`.
- If either command collides with OpenCode or another plugin, do not fail startup. Log the collision and skip that command.
- Command handlers route to the same reload controller used by the watcher.

## Configuration

The plugin config is intentionally small. The implementation plan must verify the exact OpenCode config path for npm plugins. The preferred config keys, in order, are:

1. a plugin-scoped key for `@jms830/opencode-reload` if OpenCode supports scoped package keys;
2. `opencode-reload` as the documented fallback key;
3. defaults only, with a warning, if neither can be read safely.

```ts
type ReloadPluginConfig = {
  enabled?: boolean
  autoReload?: boolean
  watch?: string[]
  debounceMs?: number
  registerRestartAlias?: boolean
  logLevel?: "silent" | "error" | "warn" | "info" | "debug"
}
```

Defaults:

```ts
{
  enabled: true,
  autoReload: false,
  watch: ["opencode.jsonc", ".opencode/**", "AGENTS.md"],
  debounceMs: 750,
  registerRestartAlias: true,
  logLevel: "info"
}
```

Invalid config should not crash OpenCode. The plugin should warn, use defaults, and continue.

## Error handling

The plugin should favor clear, boring failure modes.

- If native reload fails, show a toast and log the error.
- If polyfill restart cannot resolve the OpenCode executable, show a toast with a manual fallback: exit and restart OpenCode with `--continue`.
- If `--continue` is unsupported, restart without it only after warning the user.
- If auto-reload fires while a session is active and the gate cannot confirm idleness, queue only one pending reload.
- If command registration collides, skip the duplicate registration.

## Testing strategy

Unit tests use Bun's test runner.

Required tests:

1. `feature-detect.test.ts`
   - detects native reload when `client.config.reload` exists;
   - handles missing client fields;
   - does not throw on partial plugin context.
2. `gate.test.ts`
   - queues reload while active;
   - releases pending reload on idle;
   - collapses multiple queued requests into one.
3. `watcher.test.ts`
   - debounces bursts;
   - ignores generated directories;
   - respects custom watch paths.

Smoke tests should run only when OpenCode is available in CI or locally. They should not be required for every unit test run.

## Build and release

Build output is ESM for Bun:

```bash
bun build src/index.ts --target=bun --format=esm --outdir=dist
tsc -p tsconfig.json --emitDeclarationOnly
```

Release uses GitHub Actions:

1. install Bun;
2. install dependencies;
3. run tests;
4. build;
5. publish on `v*` tags with `npm publish --provenance --access=public`.

The first package version should be `0.1.0`. Use `1.0.0` only after native delegation has been tested against an OpenCode stable release that includes PR #9871 or equivalent behavior.

## README requirements

The README should include:

- what the plugin does;
- when not to use it;
- install instructions for `@jms830/opencode-reload`;
- manual `/reload` and `/restart` usage;
- opt-in auto-reload config;
- explanation of native vs polyfill behavior;
- caveats for in-flight tool calls;
- deprecation plan once native reload is widely available.

## Future deprecation plan

When supported OpenCode versions all ship native reload:

1. remove the polyfill restart path;
2. keep `/restart` as a tiny alias if users still want it;
3. keep opt-in watcher if upstream does not provide auto-reload;
4. publish a final major version or archive the package if upstream covers the full use case.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| OpenCode plugin context changes | Guard every optional field and centralize types in `types.ts`. |
| Native `/reload` collides with plugin `/reload` | Feature-detect and skip registration when the engine owns it. |
| Polyfill loses in-flight work | Gate on active session state and document that in-flight tool calls are not preserved. |
| Auto-reload loops | Ignore generated paths and debounce changes. |
| `--continue` changes or disappears | Probe support and fall back with a warning. |
| Plugin becomes obsolete | Design it as a bridge and document its removal path. |

## Approval status

Approved decisions:

- MIT license.
- Scoped npm package: `@jms830/opencode-reload`.
- GitHub repository: `github.com/jms830/opencode-reload`.
- `/restart` alias on by default.
- Polyfill path uses process re-exec with `--continue`.
- Auto-reload is off by default and opt-in.
- Event surface mirrors upstream reload events and adds `reload.before` and `reload.after`.
