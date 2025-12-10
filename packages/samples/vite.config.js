import { defineConfig } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Simple XAML plugin that transforms .xaml files to JS
function jsxamlPlugin() {
  return {
    name: "vite-plugin-jsxaml",
    
    async transform(code, id) {
      if (!id.endsWith(".xaml")) {
        return null;
      }
      
      try {
        // Dynamic import to handle workspace resolution
        const compilerPath = path.resolve(__dirname, "../compiler/src/index.js");
        const compiler = await import(compilerPath);
        const result = compiler.compile(code, { filename: id, sourceMaps: true });
        return {
          code: result.code,
          map: result.map,
        };
      } catch (e) {
        console.warn(`XAML compilation error: ${e.message}`);
        // Return a stub module when compiler fails
        const filename = path.basename(id);
        return {
          code: `
            // Stub for ${filename} - compilation error: ${e.message}
            export function render() {
              return {
                kind: 'Element',
                typeName: 'TextBlock',
                namespaceUri: null,
                attributes: [{ kind: 'Attribute', property: 'Text', owner: null, binding: null, value: 'Error compiling: ${filename}' }],
                children: [],
                location: null
              };
            }
            export default { render };
          `,
          map: null,
        };
      }
    },
  };
}

export default defineConfig({
  plugins: [jsxamlPlugin()],
  server: {
    port: 3000,
    open: true,
  },
  build: {
    outDir: "dist",
    sourcemap: true,
  },
  resolve: {
    alias: {
      "@jsxaml/runtime": path.resolve(__dirname, "../runtime/src/index.js"),
      "@jsxaml/compiler": path.resolve(__dirname, "../compiler/src/index.js"),
    },
  },
});
