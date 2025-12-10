
/**
 * @fileoverview JsXaml Compiler - main entry point and public API.
 *
 * This module exports the complete compiler pipeline and provides the
 * main `compileXaml` function that transforms XAML source into JavaScript.
 *
 * Compilation Pipeline:
 * 1. Parse - XAML source → AST
 * 2. Validate - Check AST for errors
 * 3. Generate IR - AST → Intermediate Representation
 * 4. Resolve - Validate types/properties against registry
 * 5. Generate Code - IR → JavaScript
 *
 * @module @jsxaml/compiler
 */

// Parser
import { parseXaml, tryParseXaml } from "./parser.js";

// Validator
import { validateXaml, DIAGNOSTIC_CODES, DiagnosticSeverity, isValid, formatDiagnostics } from "./validator.js";

// IR Generator
import { generateIR, isMarkupExtension, parseMarkupExtension, resolveContentProperties } from "./ir-generator.js";

// Resolver
import { resolveIR, RESOLVER_DIAGNOSTICS, createRegistryAdapter } from "./resolver.js";

// Code Generator
import { generateModule, generateCreateElementModule } from "./codegen.js";

// Source Maps
export {
  SourceMapGenerator,
  encodeVLQ,
  decodeVLQ,
  createSourceMapFromIR,
  appendSourceMap,
} from "./sourcemap.js";

// Build Plugins
export { createEsbuildPlugin, createVitePlugin, createRollupPlugin, createWebpackLoader } from "./plugins.js";

// AST Types and Utilities
export {
  NODE_TYPES,
  createDocument,
  createElement,
  createAttribute,
  createText,
  createComment,
  createNamespaceDeclaration,
  createMarkupExtension,
  walkAST,
  findNodes,
  findNode,
  getElementsByName,
  isElement,
  isText,
  isComment,
  isNodeType,
} from "./ast.js";

// IR Types and Utilities
export {
  BindingMode,
  MarkupExtensionType,
  createDocumentIR,
  createElementIR,
  createAttributeIR,
  createBindingIR,
  createTextIR,
  createStaticResourceIR,
  createDynamicResourceIR,
  createRelativeSourceIR,
  isIRKind,
  hasBinding,
  collectBindings,
} from "./ir.js";

// Re-export primary functions
export {
  // Parser
  parseXaml,
  tryParseXaml,
  // Validator
  validateXaml,
  DIAGNOSTIC_CODES,
  DiagnosticSeverity,
  isValid,
  formatDiagnostics,
  // IR Generator
  generateIR,
  isMarkupExtension,
  parseMarkupExtension,
  resolveContentProperties,
  // Resolver
  resolveIR,
  RESOLVER_DIAGNOSTICS,
  createRegistryAdapter,
  // Code Generator
  generateModule,
  generateCreateElementModule,
};

/**
 * @typedef {Object} CompilerOptions
 * @property {import("./validator.js").ValidationOptions} [validation] - Validation options
 * @property {import("./resolver.js").TypeRegistry} [typeRegistry] - Type registry for resolution
 * @property {boolean} [skipValidation=false] - Skip validation phase
 * @property {boolean} [skipResolution=false] - Skip type resolution phase
 * @property {string} [filename] - Source filename for error messages
 * @property {string} [outputFormat="object"] - Output format: "object" or "createElement"
 * @property {boolean} [sourceMap=false] - Generate source maps
 * @property {boolean} [inlineSourceMap=false] - Inline source map in output
 * @property {string} [sourceContent] - Original source content for source maps
 */

/**
 * @typedef {Object} CompilerResult
 * @property {import("./ast.js").DocumentNode} ast - Parsed AST
 * @property {import("./ir.js").DocumentIR} ir - Generated IR
 * @property {string} code - Generated JavaScript code
 * @property {string} [map] - Source map JSON string (if sourceMap enabled)
 * @property {Object} [mapObject] - Source map as object (if sourceMap enabled)
 * @property {Array} diagnostics - Validation and resolution diagnostics
 * @property {boolean} success - True if no error-level diagnostics
 */

/**
 * Compile XAML source to JavaScript.
 *
 * This is the main entry point for the compiler. It runs the full
 * compilation pipeline and returns the generated code along with
 * any diagnostics.
 *
 * @param {string} input - XAML source code
 * @param {CompilerOptions} [options={}] - Compiler options
 * @returns {CompilerResult} Compilation result
 * @throws {Error} If parsing fails (syntax error)
 *
 * @example
 * import { compileXaml } from "@jsxaml/compiler";
 *
 * const result = compileXaml(`
 *   <Button Content="{Binding Title}"/>
 * `);
 *
 * console.log(result.code);
 * // export function render(props = {}) {
 * //   return { kind: "Element", typeName: "Button", ... };
 * // }
 *
 * @example
 * // With type registry for validation
 * import { compileXaml } from "@jsxaml/compiler";
 * import { TypeRegistry } from "@jsxaml/runtime";
 *
 * const registry = new TypeRegistry();
 * registry.register("Button", { dependencyProperties: new Set(["Content"]) });
 *
 * const result = compileXaml('<Button Foo="bar"/>', { typeRegistry: registry });
 * // result.diagnostics will contain UnknownProperty error for "Foo"
 */
export function compileXaml(input, options = {}) {
  // Phase 1: Parse
  const ast = parseXaml(input);

  // Phase 2: Validate
  let diagnostics = [];
  if (!options.skipValidation) {
    diagnostics = validateXaml(ast, options.validation);
  }

  // Phase 3: Generate IR
  const ir = generateIR(ast);

  // Phase 4: Resolve types (if registry provided)
  let resolverDiagnostics = [];
  if (!options.skipResolution && options.typeRegistry) {
    resolverDiagnostics = resolveIR(ir, options.typeRegistry);
  }

  // Phase 5: Generate code
  const codegenOptions = {
    filename: options.filename,
    sourceMap: options.sourceMap,
    sourceContent: options.sourceContent ?? input,
    inlineSourceMap: options.inlineSourceMap,
  };

  let result;
  if (options.outputFormat === "createElement") {
    result = generateCreateElementModule(ir, codegenOptions);
  } else {
    result = generateModule(ir, codegenOptions);
  }

  // Combine diagnostics
  const allDiagnostics = [...diagnostics, ...resolverDiagnostics];

  // Determine success (no error-level diagnostics)
  const success = isValid(allDiagnostics);

  return {
    ast,
    ir,
    code: result.code,
    map: result.map,
    mapObject: result.mapObject,
    diagnostics: allDiagnostics,
    success,
  };
}

/**
 * Compile XAML without throwing on errors.
 *
 * Like `compileXaml` but catches parsing errors and returns them
 * as diagnostics instead of throwing.
 *
 * @param {string} input - XAML source code
 * @param {CompilerOptions} [options={}] - Compiler options
 * @returns {CompilerResult} Compilation result (may have null ast/ir on parse error)
 *
 * @example
 * const result = tryCompileXaml('<Button Content="Hello"');
 * if (!result.success) {
 *   console.error("Compilation failed:", result.diagnostics);
 * }
 */
export function tryCompileXaml(input, options = {}) {
  try {
    return compileXaml(input, options);
  } catch (error) {
    // Parse error - return as diagnostic
    return {
      ast: null,
      ir: null,
      code: "",
      diagnostics: [
        {
          code: "ParseError",
          message: error.message,
          location: error.location ?? null,
          severity: DiagnosticSeverity.Error,
        },
      ],
      success: false,
    };
  }
}

/**
 * Create a compiler instance with preset options.
 *
 * Useful when compiling multiple files with the same configuration.
 *
 * @param {CompilerOptions} [defaultOptions={}] - Default options for all compilations
 * @returns {{ compile: function, tryCompile: function }} Compiler instance
 *
 * @example
 * const compiler = createCompiler({ typeRegistry: myRegistry });
 * const result1 = compiler.compile(source1);
 * const result2 = compiler.compile(source2);
 */
export function createCompiler(defaultOptions = {}) {
  return {
    /**
     * Compile XAML with the preset options.
     * @param {string} input - XAML source
     * @param {CompilerOptions} [options] - Override options
     * @returns {CompilerResult} Compilation result
     */
    compile(input, options = {}) {
      return compileXaml(input, { ...defaultOptions, ...options });
    },

    /**
     * Compile XAML without throwing.
     * @param {string} input - XAML source
     * @param {CompilerOptions} [options] - Override options
     * @returns {CompilerResult} Compilation result
     */
    tryCompile(input, options = {}) {
      return tryCompileXaml(input, { ...defaultOptions, ...options });
    },
  };
}

/**
 * Convenience function that compiles XAML to JavaScript.
 * Alias for compileXaml with simplified return (just code and map).
 *
 * @param {string} source - XAML source code
 * @param {CompilerOptions} [options={}] - Compiler options
 * @returns {{ code: string, map?: string, warnings: Array }} Simplified result
 */
export function compile(source, options = {}) {
  const result = compileXaml(source, {
    ...options,
    sourceMap: options.sourceMaps ?? options.sourceMap ?? false,
  });
  
  return {
    code: result.code,
    map: result.map,
    warnings: result.diagnostics.filter(d => d.severity !== 'Error'),
  };
}
