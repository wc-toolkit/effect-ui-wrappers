import fs from "fs";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { effectUiWrapperGeneratorPlugin } from "./cem-generator-plugin";

const manifest = {
  schemaVersion: "1.0.0",
  modules: [
    {
      kind: "javascript-module",
      path: "src/my-button.js",
      declarations: [
        {
          kind: "class",
          name: "MyButton",
          tagName: "my-button",
          customElement: true,
          members: [{ kind: "field", name: "count", type: { text: "number" } }],
        },
      ],
      exports: [
        {
          kind: "js",
          name: "MyButton",
          declaration: { name: "MyButton", module: "src/my-button.js" },
        },
      ],
    },
  ],
};

describe("effectUiWrapperGeneratorPlugin", () => {
  let outdir: string;

  beforeEach(() => {
    fs.mkdirSync("/tmp/opencode", { recursive: true });
    outdir = fs.mkdtempSync(path.join("/tmp/opencode", "effect-ui-plugin-"));
  });

  afterEach(() => {
    fs.rmSync(outdir, { recursive: true, force: true });
  });

  it("has a name", () => {
    expect(effectUiWrapperGeneratorPlugin().name).toBe("effect-ui-wrappers");
  });

  it("writes wrappers after the CEM is generated", () => {
    const plugin = effectUiWrapperGeneratorPlugin({ outdir });
    plugin.afterGenerate?.(manifest as never);

    const output = fs.readFileSync(path.join(outdir, "MyButton.ts"), "utf8");
    expect(output).toContain('tag: "my-button"');
    expect(output).toContain("count: Schema.Number");
  });

  it("does nothing when skip is set", () => {
    const plugin = effectUiWrapperGeneratorPlugin({ outdir, skip: true });
    plugin.afterGenerate?.(manifest as never);

    expect(fs.existsSync(path.join(outdir, "MyButton.ts"))).toBe(false);
  });
});
