# opencode-reload Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `@jms830/opencode-reload`, a vanilla OpenCode plugin that provides reload/restart compatibility, delegates to native reload when present, and supports opt-in auto-reload.

**Architecture:** The plugin is a small TypeScript/Bun ESM package. Runtime-specific details are isolated behind feature detection and adapter modules; pure state machines and config parsing are tested without OpenCode.

**Tech Stack:** TypeScript, Bun test runner, Bun build, minimal Node/Bun standard APIs, no runtime dependencies.

---

## File map

- `package.json`: npm metadata, scripts, exports.
- `tsconfig.json`: strict TypeScript settings and declaration output.
- `src/types.ts`: local plugin context/event types and reload interfaces.
- `src/config.ts`: config defaults and parser.
- `src/feature-detect.ts`: native reload detection.
- `src/gate.ts`: active-session gate and pending request state.
- `src/events.ts`: tiny event sink abstraction.
- `src/reload-native.ts`: calls `client.config.reload()`.
- `src/reload-polyfill.ts`: prepares and spawns restart command.
- `src/watcher.ts`: debounce/path filter for auto-reload.
- `src/commands.ts`: command dispatch helpers.
- `src/index.ts`: OpenCode plugin entrypoint.
- `tests/*.test.ts`: Bun unit tests.
- `README.md`, `LICENSE`, `.github/workflows/ci.yml`: docs, license, CI.

## Tasks

### Task 1: Project skeleton

**Files:** `package.json`, `tsconfig.json`, `.gitignore`, `src/types.ts`

- [ ] Create package metadata for `@jms830/opencode-reload` with scripts: `test`, `typecheck`, `build`, `verify`.
- [ ] Create strict TypeScript config targeting Bun/ESM.
- [ ] Add `.gitignore` for `node_modules`, `dist`, coverage, logs.
- [ ] Define minimal local types for plugin context, config, events, reload trigger, and reload result.
- [ ] Run `bun test`; expect no tests found or success.

### Task 2: Config parser via TDD

**Files:** `tests/config.test.ts`, `src/config.ts`

- [ ] Write failing tests for defaults, override parsing, invalid values, and scoped package key fallback.
- [ ] Run tests and verify failure due to missing module.
- [ ] Implement `readReloadConfig(input)` with safe defaults.
- [ ] Run tests and verify pass.

### Task 3: Feature detection via TDD

**Files:** `tests/feature-detect.test.ts`, `src/feature-detect.ts`

- [ ] Write failing tests for `client.config.reload`, missing reload, and partial context.
- [ ] Run tests and verify failure.
- [ ] Implement `detectFeatures(context)`.
- [ ] Run tests and verify pass.

### Task 4: Session gate via TDD

**Files:** `tests/gate.test.ts`, `src/gate.ts`

- [ ] Write failing tests for idle execution, queued execution while active, and queue collapse.
- [ ] Run tests and verify failure.
- [ ] Implement `ReloadGate`.
- [ ] Run tests and verify pass.

### Task 5: Watcher debounce/path matching via TDD

**Files:** `tests/watcher.test.ts`, `src/watcher.ts`

- [ ] Write failing tests for ignored generated paths, watched default paths, custom paths, and debounce collapse.
- [ ] Run tests and verify failure.
- [ ] Implement pure helpers: `shouldWatchPath`, `createDebouncedReloader`.
- [ ] Run tests and verify pass.

### Task 6: Reload adapters via TDD

**Files:** `tests/reload.test.ts`, `src/events.ts`, `src/reload-native.ts`, `src/reload-polyfill.ts`

- [ ] Write failing tests for native delegation, before/after events, cancellable before hook, and polyfill argv construction.
- [ ] Run tests and verify failure.
- [ ] Implement event sink, native adapter, and polyfill adapter.
- [ ] Run tests and verify pass.

### Task 7: Commands and plugin entrypoint

**Files:** `tests/index.test.ts`, `src/commands.ts`, `src/index.ts`

- [ ] Write failing tests for event-based command handling of reload/restart and no-op when disabled.
- [ ] Run tests and verify failure.
- [ ] Implement command handling and plugin factory.
- [ ] Run tests and verify pass.

### Task 8: Docs, license, and CI

**Files:** `README.md`, `LICENSE`, `.github/workflows/ci.yml`

- [ ] Write README with install, usage, config, caveats, and deprecation path.
- [ ] Add MIT license for jms830.
- [ ] Add GitHub Actions CI for Bun install, test, typecheck, build, and npm publish on tags.

### Task 9: Final verification

**Files:** all

- [ ] Run `bun test`.
- [ ] Run `bun run typecheck`.
- [ ] Run `bun run build`.
- [ ] Run `bun run verify`.
- [ ] Inspect generated `dist/` and package metadata.
- [ ] Summarize remaining caveats.

## Self-review

This plan covers the approved design: package metadata, runtime detection, native delegation, polyfill restart, session gating, watcher, command handling, docs, CI, and verification. It intentionally leaves command-registration specifics flexible because official plugin docs do not currently expose a stable instant slash-command registration API for npm plugins.
