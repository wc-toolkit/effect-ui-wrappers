import { generateEffectUiWrappers } from "./generator.js";
import type { EffectUiWrapperOptions } from "./types.js";

export function effectUiWrapperGeneratorPlugin(options: EffectUiWrapperOptions = {}): {
  name: string;
  afterGenerate(manifest: unknown): void;
} {
  return {
    name: "effect-ui-wrappers",
    afterGenerate(manifest) {
      generateEffectUiWrappers(manifest, options);
    },
  };
}
