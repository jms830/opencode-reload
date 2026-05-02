import { describe, expect, test } from "bun:test"
import { detectFeatures } from "../src/feature-detect"

describe("detectFeatures", () => {
  test("detects native reload when client.config.reload is callable", () => {
    const features = detectFeatures({ client: { config: { reload: async () => ({ immediate: true }) } } })

    expect(features.hasNativeReload).toBe(true)
  })

  test("reports no native reload when reload is missing", () => {
    expect(detectFeatures({ client: { config: {} } }).hasNativeReload).toBe(false)
  })

  test("handles partial or missing context safely", () => {
    expect(detectFeatures(undefined).hasNativeReload).toBe(false)
    expect(detectFeatures({}).hasNativeReload).toBe(false)
  })
})
