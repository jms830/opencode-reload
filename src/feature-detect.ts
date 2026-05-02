import type { FeatureSet, OpenCodePluginContext } from "./types"

export function detectFeatures(context?: OpenCodePluginContext): FeatureSet {
  return {
    hasNativeReload: typeof context?.client?.config?.reload === "function",
  }
}
