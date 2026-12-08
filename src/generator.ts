import path from "path";
import {
  getAllComponents,
  toPascalCase,
  type Component,
} from "@wc-toolkit/cem-utilities";
import type { ClassField, Package } from "custom-elements-manifest";
import { eventDetailToSchema, isIdentifier, typeToSchema } from "./schema.js";
import { createOutDir, saveFile } from "./utils.js";
import type { EffectUiWrapperOptions } from "./types.js";

const RESERVED_PROPERTIES = new Set([
  "id",
  "class",
  "style",
  "content",
  "key",
  "ref",
  "children",
  "onMount",
  "constructor",
  "toString",
  "valueOf",
  "hasOwnProperty",
  "isPrototypeOf",
  "propertyIsEnumerable",
  "toLocaleString",
  "__proto__",
]);

let config: EffectUiWrapperOptions = {};

export function generateEffectUiWrappers(
  customElementsManifest: unknown,
  options: EffectUiWrapperOptions = {},
) {
  config = { outdir: "./effect-ui", exclude: [], ...options };

  if (config.skip) {
    log("[effect-ui-wrappers] - Skipped");
    return;
  }
  log("[effect-ui-wrappers] - Generating wrappers...");

  const packageManifest = structuredClone(customElementsManifest as Package);
  const components = getAllComponents(packageManifest, config.exclude).filter(
    (component) => !config.exclude?.includes(component.name),
  );

  createOutDir(config.outdir!);

  components.forEach((component) => {
    const cssOnly = isCssOnlyComponent(component);
    saveFile(
      config.outdir!,
      `${getFormattedComponentName(component)}.ts`,
      getComponentTemplate(component, cssOnly),
    );
  });

  saveFile(
    config.outdir!,
    "index.ts",
    components
      .map(
        (component) =>
          `export * from './${getFormattedComponentName(component)}.js';`,
      )
      .join("\n"),
  );

  log(`[effect-ui-wrappers] - Generated wrappers in "${config.outdir}".`);
}

function log(message: string) {
  if (config.debug) console.log(message);
}

function isCssOnlyComponent(component: Component) {
  return component.superclass?.name === "HTMLUnknownElement";
}

function getFormattedComponentName(component: Component) {
  return (
    config.componentNameFormatter?.(component.tagName!, component.name) ||
    (isCssOnlyComponent(component)
      ? toPascalCase(component.tagName!)
      : component.name)
  );
}

function getModulePath(component: Component): string {
  if (config.modulePath instanceof Function) {
    return config.modulePath(
      component.name,
      component.tagName!,
      component.modulePath,
    );
  }

  if (!component.modulePath) {
    throw new Error(
      `Component \`${component.name}\` has no module path in the Custom Elements Manifest. Provide a \`modulePath\` option to generate its Effect UI wrapper.`,
    );
  }

  if (!looksLikeFilePath(component.modulePath)) {
    return component.modulePath;
  }

  const relativePath = path
    .relative(path.resolve(config.outdir!), path.resolve(component.modulePath))
    .replaceAll(path.sep, "/");
  return relativePath.startsWith(".") ? relativePath : `./${relativePath}`;
}

function looksLikeFilePath(value: string): boolean {
  if (value.startsWith("@") && !/\.[cm]?[jt]sx?$/.test(value)) return false;
  return (
    path.isAbsolute(value) ||
    value.startsWith(".") ||
    value.includes("/") ||
    /\.[cm]?[jt]sx?$/.test(value)
  );
}

function getProperties(component: Component): ClassField[] {
  return (component.members?.filter(
    (member) =>
      member.kind === "field" &&
      member.name &&
      !member.static &&
      member.privacy !== "private" &&
      member.privacy !== "protected" &&
      !RESERVED_PROPERTIES.has(member.name),
  ) ?? []) as ClassField[];
}

function getTypeText(member: { type?: { text?: string }; parsedType?: { text?: string } }): string | undefined {
  return member.parsedType?.text ?? member.type?.text;
}

function getEvents(component: Component) {
  return (component.events ?? []).filter((event) => event.name);
}

function getComponentTemplate(component: Component, cssOnly: boolean) {
  const name = getFormattedComponentName(component);
  const tagName = config.tagFormatter?.(component.tagName!, component.name) ?? component.tagName;

  const properties = getProperties(component).map(
    (member) =>
      `${propertyKey(member.name)}: ${typeToSchema(getTypeText(member))},`,
  );
  const events = getEvents(component).map(
    (event) =>
      `${propertyKey(event.name)}: ${eventDetailToSchema(getTypeText(event))},`,
  );

  const imports = cssOnly
    ? [`export type ${name}Element = HTMLElement;`]
    : [
        `import "${getModulePath(component)}";`,
        config.defaultExport
          ? `import type ${name}Element from "${getModulePath(component)}";`
          : `import type { ${component.name} as ${name}Element } from "${getModulePath(component)}";`,
        `export type { ${name}Element };`,
      ];

  return `
    import { Schema } from "effect";
    import { Html } from "effect/ui/html";
    ${imports.join("\n")}

    export const ${name} = Html.customElement({
      tag: "${tagName}",
      properties: {
        ${properties.join("\n")}
      },
      events: {
        ${events.join("\n")}
      },
    });
  `;
}

function propertyKey(name: string) {
  return isIdentifier(name) ? name : JSON.stringify(name);
}
