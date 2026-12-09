import { generateEffectUiWrappers } from "./generator.js";
import type { EffectUiWrapperOptions } from "./types.js";

export function effectUiAnalyzerWrapperPlugin(options: EffectUiWrapperOptions = {}) {
  return {
    name: "effect-ui-wrappers",
    packageLinkPhase({ customElementsManifest }: { customElementsManifest: unknown }) {
      generateEffectUiWrappers(customElementsManifest, options);
    },
  };
}
