export class ReloadGate {
  private readonly active = new Set<string>()
  private pending: (() => Promise<void>) | undefined

  markActive(sessionID: string): void {
    this.active.add(sessionID)
  }

  async markIdle(sessionID: string): Promise<void> {
    this.active.delete(sessionID)
    if (this.active.size > 0) return

    const pending = this.pending
    this.pending = undefined
    if (pending) await pending()
  }

  async runWhenIdle(work: () => Promise<void>): Promise<boolean> {
    if (this.active.size === 0) {
      await work()
      return true
    }

    if (!this.pending) this.pending = work
    return false
  }
}
