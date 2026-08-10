import { runPluginBuild, createMaplibreWorkerInlinePlugin } from "./esbuild.shared.mjs";

// Stadia ships maplibre-gl 6, whose worker must be served from a URL. Inline the
// bundled worker so the provider can hand maplibre a blob URL at runtime.
await runPluginBuild({ plugins: [await createMaplibreWorkerInlinePlugin()] });
