# @wc-toolkit/effect-ui-wrappers

Generates [Effect UI](https://effect.website/docs/v4/api/effect/ui/html/Html) wrappers for your web components from a Custom Elements Manifest (CEM). Each component becomes an `Html.customElement` binding with typed properties and events.

## Usage

Programmatically, with a manifest:

```ts
import manifest from "./custom-elements.json" with { type: "json" };
import { generateEffectUiWrappers } from "@wc-toolkit/effect-ui-wrappers";

generateEffectUiWrappers(manifest, { outdir: "./effect-ui" });
```

As a Custom Elements Manifest Analyzer plugin:

```js
// custom-elements-manifest.config.mjs
import { effectUiWrapperPlugin } from "@wc-toolkit/effect-ui-wrappers";

export default {
  plugins: [effectUiWrapperPlugin({ outdir: "./effect-ui" })],
};
```

Then use a wrapper in an Effect UI view. A binding is called with the view's `h`, and its properties and events are typed from the manifest:

```ts
import { Html } from "effect/ui/html";
import { Schema } from "effect";
import { MyButton } from "./effect-ui";

const Msg = Schema.Struct({ _tag: Schema.Literal("Clicked"), clickCount: Schema.Number });
type Msg = typeof Msg.Type;

export const view = (h: Html.H<Msg>) =>
  MyButton(h)
    .variant("primary")
    .on("my-click", ({ clickCount }) => ({ _tag: "Clicked" as const, clickCount }));
```

## Generated output

For each custom element, one `.ts` file is written to `outdir`, plus an `index.ts` barrel:

```ts
export const MyButton = Html.customElement({
  tag: "my-button",
  properties: {
    variant: Schema.Literals(["primary", "secondary"]),
  },
  events: {
    "my-click": Schema.Struct({ clickCount: Schema.Number }),
  },
});
```

The generated module imports the element's source module, so its `customElements.define` call runs when the wrapper is loaded.

## Type mapping

The generator reads each member's `type.text` string and converts it to an Effect Schema. When the CEM includes a `parsedType` field (which framework plugins in `@wc-toolkit/cem-generator` generate using the TypeScript checker), the resolved type is used instead, so named types like `ButtonVariant` are expanded to their actual shape.

| CEM type                            | Schema                                             |
| ----------------------------------- | -------------------------------------------------- |
| `string`, `number`, `boolean`       | `Schema.String`, `Schema.Number`, `Schema.Boolean` |
| `'a' \| 'b'`                        | `Schema.Literals(["a", "b"])`                      |
| `string[]`, `Array<T>`              | `Schema.Array(...)`                                |
| `T \| null`                         | `Schema.NullOr(...)`                               |
| `{ a: string; b?: number }`         | `Schema.Struct({ ... })`                           |
| Event `CustomEvent<T>` or `{ ... }` | Schema for the event's `detail`                    |
| Event with no detail                | `Schema.Struct({})`                                |
| Named type with `parsedType`        | Schema derived from the resolved type              |
| Anything else                       | `Schema.Unknown`                                   |

## Options

| Option                   | Type                                             | Default         | Description                                  |
| ------------------------ | ------------------------------------------------ | --------------- | -------------------------------------------- |
| `outdir`                 | `string`                                         | `"./effect-ui"` | Output directory                             |
| `modulePath`             | `(className, tagName, cemModulePath?) => string` | CEM module path | Overrides the import path for each component |
| `defaultExport`          | `boolean`                                        | `false`         | Component classes are default exports        |
| `tagFormatter`           | `(tagName, componentName) => string`             |                 | Changes the rendered tag name                |
| `componentNameFormatter` | `(tagName, componentName) => string`             |                 | Changes the generated export name            |
| `exclude`                | `string[]`                                       | `[]`            | Class names to skip                          |
| `debug`                  | `boolean`                                        | `false`         | Log progress                                 |
| `skip`                   | `boolean`                                        | `false`         | Skip generation                              |

## Limitations

- Only public, non-static class fields become properties. Attributes with no matching field are not generated.
- Properties that clash with reserved Effect builder names (such as `id`, `class`, `style`, `key`, `ref`, `children`) are skipped.
- Generated files are TypeScript source and need `effect` at build time.

## License

MIT
