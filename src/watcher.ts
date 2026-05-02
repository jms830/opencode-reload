import { existsSync, readdirSync, statSync, watch as fsWatch } from "node:fs"
import { dirname, join, relative } from "node:path"

const IGNORED_PREFIXES = ["dist/", "node_modules/", ".git/"]

export function shouldWatchPath(path: string, patterns: string[]): boolean {
  const normalized = normalizePath(path)
  if (IGNORED_PREFIXES.some((prefix) => normalized === prefix.slice(0, -1) || normalized.startsWith(prefix))) {
    return false
  }
  return patterns.some((pattern) => matchesPattern(normalized, normalizePath(pattern)))
}

export function createDebouncedReloader(debounceMs: number, reload: (path: string) => Promise<void> | void): (path: string) => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let latestPath = ""

  return (path: string) => {
    latestPath = path
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = undefined
      void reload(latestPath)
    }, debounceMs)
  }
}

export function startFsWatcher(input: {
  root: string
  patterns: string[]
  debounceMs: number
  reload: (path: string) => Promise<void> | void
}): () => void {
  const debounced = createDebouncedReloader(input.debounceMs, input.reload)
  const watchedDirs = expandWatchDirs(input.root, input.patterns)
  const controllers = [...watchedDirs].map((dir) => {
    const target = join(input.root, dir)
    try {
      return fsWatch(target, { persistent: false }, (_eventType, filename) => {
        if (!filename) return
        const relative = normalizePath(join(dir, filename.toString()))
        if (shouldWatchPath(relative, input.patterns)) debounced(relative)
      })
    } catch {
      return undefined
    }
  })

  return () => {
    for (const controller of controllers) controller?.close()
  }
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/$/, "")
}

function matchesPattern(path: string, pattern: string): boolean {
  if (pattern === "**/*") return true
  if (pattern.endsWith("/**")) {
    const prefix = pattern.slice(0, -3)
    return path === prefix || path.startsWith(`${prefix}/`)
  }
  return path === pattern
}

function watchDirForPattern(pattern: string): string {
  const normalized = normalizePath(pattern)
  if (normalized.endsWith("/**")) return normalized.slice(0, -3)
  const dir = dirname(normalized)
  return dir === "." ? "." : dir
}

function expandWatchDirs(root: string, patterns: string[]): Set<string> {
  const dirs = new Set<string>()
  for (const pattern of patterns) {
    const dir = watchDirForPattern(pattern)
    dirs.add(dir)
    if (pattern.endsWith("/**")) {
      for (const nested of listDirs(join(root, dir))) {
        const rel = normalizePath(relative(root, nested))
        if (rel) dirs.add(rel)
      }
    }
  }
  return dirs
}

function listDirs(root: string): string[] {
  if (!existsSync(root)) return []
  const found: string[] = []
  for (const entry of readdirSync(root)) {
    const full = join(root, entry)
    try {
      if (!statSync(full).isDirectory()) continue
    } catch {
      continue
    }
    found.push(full, ...listDirs(full))
  }
  return found
}
