
/**
 * @fileoverview Build Tool Plugins - integrations for Vite, esbuild, and more.
 *
 * This module provides plugins for popular build tools that enable
 * importing .xaml files directly in JavaScript/TypeScript projects.
 *
 * Features:
 * - Automatic .xaml to .js transformation
 * - Hot Module Replacement (HMR) support in Vite
 * - Source map support for debugging
 * - Configurable validation and type checking
 *
 * @module plugins
 */

import fs from "node:fs/promises";
import path from "node:path";
import { compileXaml } from "./index.js";

/**
 * @typedef {Object} PluginOptions
 * @property {boolean} [validation=true] - Enable XAML validation
 * @property {Object} [typeRegistry] - Type registry for resolution
 * @property {boolean} [sourceMaps=true] - Generate source maps
 * @property {boolean} [inlineSourceMaps=false] - Inline source maps in output
 * @property {string[]} [include] - Glob patterns to include
 * @property {string[]} [exclude] - Glob patterns to exclude
 * @property {function(string, string): void} [onWarn] - Warning callback
 * @property {function(Error, string): void} [onError] - Error callback
 */

/**
 * Compile XAML source to JavaScript with source maps.
 *
 * @param {string} source - XAML source code
 * @param {string} filename - Source filename (for error messages)
 * @param {PluginOptions} options - Plugin options
 * @returns {{ code: string, map: Object|null }} Compiled output
 * @private
 */
function compile(source, filename, options = {}) {
  try {
    const generateSourceMap = options.sourceMaps !== false;

    const result = compileXaml(source, {
      validation: options.validation,
      typeRegistry: options.typeRegistry,
      filename,
      sourceMap: generateSourceMap,
      sourceContent: source,
      inlineSourceMap: options.inlineSourceMaps,
    });

    // Report any diagnostics as warnings
    if (result.diagnostics?.length > 0 && options.onWarn) {
      for (const diag of result.diagnostics) {
        options.onWarn(diag.message, filename);
      }
    }

    return {
      code: result.code,
      map: result.mapObject || null,
    };
  } catch (error) {
    if (options.onError) {
      options.onError(error, filename);
    }
    throw error;
  }
}

/**
 * Check if a file path matches the include/exclude patterns.
 *
 * @param {string} filepath - File path to check
 * @param {string[]} [include] - Include patterns
 * @param {string[]} [exclude] - Exclude patterns
 * @returns {boolean} True if file should be processed
 * @private
 */
function shouldProcess(filepath, include, exclude) {
  // Must be a .xaml file
  if (!filepath.endsWith(".xaml")) {
    return false;
  }

  // Check exclude patterns
  if (exclude?.length) {
    for (const pattern of exclude) {
      if (filepath.includes(pattern) || minimatch(filepath, pattern)) {
        return false;
      }
    }
  }

  // Check include patterns (if specified, must match)
  if (include?.length) {
    for (const pattern of include) {
      if (filepath.includes(pattern) || minimatch(filepath, pattern)) {
        return true;
      }
    }
    return false;
  }

  return true;
}

/**
 * Simple glob pattern matching (supports * and **).
 *
 * @param {string} filepath - File path
 * @param {string} pattern - Glob pattern
 * @returns {boolean} True if matches
 * @private
 */
function minimatch(filepath, pattern) {
  // Convert glob to regex
  const regex = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&") // Escape special chars
    .replace(/\*\*/g, ".*") // ** matches anything
    .replace(/\*/g, "[^/]*"); // * matches within segment

  return new RegExp(`^${regex}$`).test(filepath);
}

/**
 * Create an esbuild plugin for XAML compilation.
 *
 * This plugin enables importing .xaml files in projects built with esbuild.
 * The plugin automatically compiles XAML to JavaScript during the build.
 *
 * @param {PluginOptions} [options={}] - Plugin options
 * @returns {import("esbuild").Plugin} Esbuild plugin object
 *
 * @example
 * // esbuild.config.js
 * import { createEsbuildPlugin } from "@jsxaml/compiler";
 *
 * export default {
 *   entryPoints: ["src/index.js"],
 *   bundle: true,
 *   plugins: [createEsbuildPlugin()],
 * };
 *
 * @example
 * // In your code
 * import { render } from "./MainWindow.xaml";
 * const view = render();
 */
export function createEsbuildPlugin(options = {}) {
  return {
    name: "jsxaml",

    setup(build) {
      // Handle .xaml file loading
      build.onLoad({ filter: /\.xaml$/ }, async (args) => {
        // Check include/exclude
        if (!shouldProcess(args.path, options.include, options.exclude)) {
          return null;
        }

        const source = await fs.readFile(args.path, "utf8");
        const { code, map } = compile(source, args.path, options);

        return {
          contents: code,
          loader: "js",
          resolveDir: path.dirname(args.path),
          // esbuild doesn't support inline source maps in the same way
          // so we'd need to handle this differently for proper support
        };
      });

      // Handle .xaml resolution (treat as .js)
      build.onResolve({ filter: /\.xaml$/ }, (args) => {
        return {
          path: path.resolve(args.resolveDir, args.path),
          namespace: "file",
        };
      });
    },
  };
}

/**
 * Create a Vite plugin for XAML compilation.
 *
 * This plugin enables importing .xaml files in Vite projects.
 * It supports Hot Module Replacement (HMR) for a great development experience.
 *
 * @param {PluginOptions} [options={}] - Plugin options
 * @returns {import("vite").Plugin} Vite plugin object
 *
 * @example
 * // vite.config.js
 * import { defineConfig } from "vite";
 * import { createVitePlugin } from "@jsxaml/compiler";
 *
 * export default defineConfig({
 *   plugins: [createVitePlugin()],
 * });
 *
 * @example
 * // In your code
 * import { render } from "./MainWindow.xaml";
 * const view = render();
 */
export function createVitePlugin(options = {}) {
  return {
    name: "jsxaml",

    // Run before other plugins
    enforce: "pre",

    /**
     * Transform .xaml files to JavaScript.
     * @param {string} code - File contents
     * @param {string} id - File path
     * @returns {Object|null} Transform result or null to skip
     */
    async transform(code, id) {
      // Check if this is a .xaml file
      if (!id.endsWith(".xaml")) {
        return null;
      }

      // Check include/exclude
      if (!shouldProcess(id, options.include, options.exclude)) {
        return null;
      }

      const { code: js, map } = compile(code, id, options);

      return {
        code: js,
        map: map || null,
      };
    },

    /**
     * Handle HMR for .xaml files.
     * @param {Object} ctx - HMR context
     */
    handleHotUpdate(ctx) {
      if (!ctx.file.endsWith(".xaml")) {
        return;
      }

      // Trigger full reload for XAML changes
      // A more sophisticated implementation could do partial updates
      ctx.server.ws.send({
        type: "full-reload",
        path: ctx.file,
      });
    },

    /**
     * Configure dev server to watch .xaml files.
     * @param {Object} server - Vite dev server
     */
    configureServer(server) {
      // Watch for .xaml file changes
      server.watcher.add("**/*.xaml");
    },
  };
}

/**
 * Create a Rollup plugin for XAML compilation.
 *
 * This plugin enables importing .xaml files in Rollup builds.
 *
 * @param {PluginOptions} [options={}] - Plugin options
 * @returns {import("rollup").Plugin} Rollup plugin object
 *
 * @example
 * // rollup.config.js
 * import { createRollupPlugin } from "@jsxaml/compiler";
 *
 * export default {
 *   input: "src/index.js",
 *   plugins: [createRollupPlugin()],
 * };
 */
export function createRollupPlugin(options = {}) {
  return {
    name: "jsxaml",

    /**
     * Transform .xaml files to JavaScript.
     * @param {string} code - File contents
     * @param {string} id - File path
     * @returns {Object|null} Transform result or null to skip
     */
    async transform(code, id) {
      if (!id.endsWith(".xaml")) {
        return null;
      }

      if (!shouldProcess(id, options.include, options.exclude)) {
        return null;
      }

      const { code: js, map } = compile(code, id, options);

      return {
        code: js,
        map: map || null,
      };
    },
  };
}

/**
 * Create a Webpack loader configuration for XAML.
 *
 * Note: This returns a loader configuration object, not a plugin.
 * Use it in your webpack.config.js module.rules.
 *
 * @param {PluginOptions} [options={}] - Loader options
 * @returns {Object} Webpack loader configuration
 *
 * @example
 * // webpack.config.js
 * import { createWebpackLoader } from "@jsxaml/compiler";
 *
 * export default {
 *   module: {
 *     rules: [
 *       {
 *         test: /\.xaml$/,
 *         use: createWebpackLoader(),
 *       },
 *     ],
 *   },
 * };
 */
export function createWebpackLoader(options = {}) {
  return {
    loader: "jsxaml-loader",
    options: {
      ...options,
      compile: (source, filename) => compile(source, filename, options).code,
    },
  };
}
