export interface EffectUiWrapperOptions {
  /** Used to get a specific path for a given component. Defaults to the resolved module path in the CEM. */
  modulePath?: (className: string, tagName: string, cemModulePath?: string) => string;
  /** Path to output directory */
  outdir?: string;
  /** Indicates if the component classes are a default export rather than a named export */
  defaultExport?: boolean;
  /** Optional function to format the custom element tag names before processing. */
  tagFormatter?: (tagName: string, componentName: string) => string;
  /** Optional function to format the Effect UI component names. Defaults to the component class name. */
  componentNameFormatter?: (tagName: string, componentName: string) => string;
  /** Class names of any components you would like to exclude from the custom data */
  exclude?: string[];
  /** Show debug logs produced by the plugin */
  debug?: boolean;
  /** Prevents plugin from executing */
  skip?: boolean;
}
