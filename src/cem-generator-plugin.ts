import type { Plugin } from "@wc-toolkit/cem-generator";
import { generateEffectUiWrappers } from "./generator.js";
import type { EffectUiWrapperOptions } from "./types.js";

export function effectUiWrapperGeneratorPlugin(options: EffectUiWrapperOptions = {}): Plugin {
  return {
    name: "effect-ui-wrappers",
    afterGenerate(manifest) {
      generateEffectUiWrappers(manifest, options);
    },
  };
}
