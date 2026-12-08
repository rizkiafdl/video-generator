// Rspack/webpack `import.meta.webpackContext` (compile-time directory import).
// Only available inside the Remotion bundle, never in Node scripts.
interface WebpackContext {
  keys(): string[];
  (id: string): unknown;
}

interface ImportMeta {
  webpackContext(
    request: string,
    options: { recursive?: boolean; regExp?: RegExp; mode?: "sync" },
  ): WebpackContext;
}
