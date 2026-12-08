import fs from "fs";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { generateEffectUiWrappers } from "./generator";
import { eventDetailToSchema, typeToSchema } from "./schema";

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
          members: [
            {
              kind: "field",
              name: "variant",
              type: { text: "ButtonVariant" },
              parsedType: { text: "'primary' | 'secondary'" },
            },
            { kind: "field", name: "count", type: { text: "number" } },
            {
              kind: "field",
              name: "config",
              type: { text: "Config" },
              parsedType: { text: "{ label: string; size?: number }" },
            },
            {
              kind: "field",
              name: "secret",
              privacy: "private",
              type: { text: "string" },
            },
            { kind: "field", name: "id", type: { text: "string" } },
          ],
          events: [
            {
              name: "my-click",
              type: { text: "CustomEvent<ClickDetail>" },
              parsedType: { text: "CustomEvent<{ clickCount: number }>" },
            },
            { name: "ready", type: { text: "CustomEvent" } },
          ],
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
    {
      kind: "javascript-module",
      path: "src/zd-flex.css.js",
      declarations: [
        {
          kind: "class",
          name: "zd-flex",
          tagName: "zd-flex",
          customElement: true,
          superclass: { name: "HTMLUnknownElement" },
          members: [],
        },
      ],
    },
    {
      kind: "javascript-module",
      path: "src/other.js",
      declarations: [
        {
          kind: "class",
          name: "Other",
          tagName: "other-el",
          customElement: true,
          members: [],
        },
      ],
    },
  ],
};

describe("generateEffectUiWrappers", () => {
  let outdir: string;

  beforeEach(() => {
    fs.mkdirSync("/tmp/opencode", { recursive: true });
    outdir = fs.mkdtempSync(path.join("/tmp/opencode", "effect-ui-"));
  });

  afterEach(() => {
    fs.rmSync(outdir, { recursive: true, force: true });
  });

  it("generates a customElement binding with typed properties and events", () => {
    generateEffectUiWrappers(manifest, {
      outdir,
      modulePath: (_name, _tag, cemPath) => `../dist/${cemPath}`,
    });

    const output = fs.readFileSync(path.join(outdir, "MyButton.ts"), "utf8");
    expect(output).toContain('import { Html } from "effect/ui/html";');
    expect(output).toContain('import "../dist/src/my-button.js";');
    expect(output).toContain("MyButton as MyButtonElement");
    expect(output).toContain('export const MyButton = Html.customElement({');
    expect(output).toContain('tag: "my-button"');
    expect(output).toContain(
      'variant: Schema.Literals(["primary", "secondary"])',
    );
    expect(output).toContain("count: Schema.Number");
    expect(output).toContain("config: Schema.Struct({");
    expect(output).toContain("label: Schema.String,");
    expect(output).toContain("size: Schema.optional(Schema.Number),");
    expect(output).toContain(
      '"my-click": Schema.Struct({ clickCount: Schema.Number })',
    );
    expect(output).toContain('ready: Schema.Struct({})');
    expect(output).not.toContain("secret");
    expect(output).not.toContain("id:");
  });

  it("writes a barrel file and skips excluded components", () => {
    generateEffectUiWrappers(manifest, {
      outdir,
      exclude: ["Other"],
      modulePath: (_name, _tag, cemPath) => `../dist/${cemPath}`,
    });

    expect(fs.existsSync(path.join(outdir, "Other.ts"))).toBe(false);
    const barrel = fs.readFileSync(path.join(outdir, "index.ts"), "utf8");
    expect(barrel).toContain('export * from "./MyButton.js";');
    expect(barrel).toContain('export * from "./ZdFlex.js";');
    expect(barrel).not.toContain("Other");
  });

  it("generates CSS-only wrappers without importing a module", () => {
    generateEffectUiWrappers(manifest, { outdir });

    const output = fs.readFileSync(path.join(outdir, "ZdFlex.ts"), "utf8");
    expect(output).toContain("export type ZdFlexElement = HTMLElement;");
    expect(output).not.toContain("import \"");
    expect(output).toContain('tag: "zd-flex"');
  });

  it("uses the default export import when defaultExport is set", () => {
    generateEffectUiWrappers(manifest, {
      outdir,
      defaultExport: true,
      modulePath: (_name, _tag, cemPath) => `../dist/${cemPath}`,
    });

    const output = fs.readFileSync(path.join(outdir, "MyButton.ts"), "utf8");
    expect(output).toContain('import type MyButtonElement from "../dist/src/my-button.js";');
  });

  it("throws when a component has no module path and no modulePath option", () => {
    const noPath = structuredClone(manifest);
    noPath.modules[0].path = undefined as unknown as string;
    expect(() => generateEffectUiWrappers(noPath, { outdir })).toThrow(
      /no module path/,
    );
  });

  it("does nothing when skip is set", () => {
    generateEffectUiWrappers(manifest, { outdir, skip: true });
    expect(fs.readdirSync(outdir)).toEqual([]);
  });
});

describe("typeToSchema", () => {
  it.each([
    ["string", "Schema.String"],
    ["number", "Schema.Number"],
    ["boolean", "Schema.Boolean"],
    ["any", "Schema.Unknown"],
    ["'a' | 'b'", 'Schema.Literals(["a", "b"])'],
    ["'a' | null", 'Schema.NullOr(Schema.Literals(["a"]))'],
    ["string | number", "Schema.Union([Schema.String, Schema.Number])"],
    ["string | undefined", "Schema.String"],
    ["string[]", "Schema.Array(Schema.String)"],
    ["Array<number>", "Schema.Array(Schema.Number)"],
    ["(string | number)[]", "Schema.Array(Schema.Union([Schema.String, Schema.Number]))"],
    ["HTMLElement", "Schema.Unknown"],
    ["", "Schema.Unknown"],
    [undefined, "Schema.Unknown"],
  ])("maps %s", (input, expected) => {
    expect(typeToSchema(input)).toBe(expected);
  });

  it("falls back to Unknown for object members it cannot read", () => {
    expect(typeToSchema("{ fn: () => void }")).toBe(
      "Schema.Struct({ fn: Schema.Unknown })",
    );
  });
});

describe("eventDetailToSchema", () => {
  it.each([
    [undefined, "Schema.Struct({})"],
    ["Event", "Schema.Struct({})"],
    ["CustomEvent", "Schema.Struct({})"],
    ["CustomEvent<number>", "Schema.Number"],
    ["{ value: string }", "Schema.Struct({ value: Schema.String })"],
    ["MyDetail", "Schema.Unknown"],
  ])("maps %s", (input, expected) => {
    expect(eventDetailToSchema(input)).toBe(expected);
  });
});
