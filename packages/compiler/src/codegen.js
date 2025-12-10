
/**
 * @fileoverview Code Generation - transforms IR to executable JavaScript.
 *
 * This module takes the IR tree and generates JavaScript code that can be
 * executed at runtime. The generated code produces a virtual DOM-like
 * structure that the runtime reconciler can render.
 *
 * Features:
 * - Generates ES module exports
 * - Preserves binding metadata for runtime resolution
 * - Supports StaticResource and DynamicResource extensions
 * - Generates source maps for debugging
 *
 * @module codegen
 */

import { SourceMapGenerator, createSourceMapFromIR, appendSourceMap } from "./sourcemap.js";

/**
 * @typedef {Object} CodegenResult
 * @property {string} code - Generated JavaScript source code
 * @property {string} [map] - Source map JSON string (when enabled)
 * @property {Object} [mapObject] - Source map as object (when enabled)
 */

/**
 * @typedef {Object} CodegenOptions
 * @property {boolean} [sourceMap=false] - Generate source maps
 * @property {boolean} [inlineSourceMap=false] - Embed source map in code
 * @property {string} [filename] - Original filename for source maps
 * @property {string} [sourceContent] - Original source content for source maps
 * @property {boolean} [minify=false] - Minify output
 * @property {string} [importPath] - Custom import path for runtime
 */

/**
 * Safely escape a JavaScript value as a string literal.
 * Handles null, undefined, and uses JSON.stringify for proper escaping.
 *
 * @param {*} value - Value to escape
 * @returns {string} JavaScript string literal
 * @private
 */
function escapeString(value) {
  if (value === null || value === undefined) {
    return "null";
  }
  return JSON.stringify(value);
}

/**
 * Emit a BindingIR node as a JavaScript object literal.
 *
 * @param {import("./ir.js").BindingIR|null} binding - Binding to emit
 * @returns {string} JavaScript object literal string
 * @private
 */
function emitBinding(binding) {
  if (!binding) return "null";

  const props = [
    `kind: "Binding"`,
    `mode: ${escapeString(binding.mode)}`,
    `path: ${escapeString(binding.path)}`,
    `raw: ${escapeString(binding.raw)}`,
    `targetProperty: ${escapeString(binding.targetProperty)}`,
  ];

  // Add optional binding properties if present
  if (binding.converter) {
    props.push(`converter: ${escapeString(binding.converter)}`);
  }
  if (binding.converterParameter) {
    props.push(`converterParameter: ${escapeString(binding.converterParameter)}`);
  }
  if (binding.stringFormat) {
    props.push(`stringFormat: ${escapeString(binding.stringFormat)}`);
  }
  if (binding.fallbackValue !== undefined && binding.fallbackValue !== null) {
    props.push(`fallbackValue: ${escapeString(binding.fallbackValue)}`);
  }
  if (binding.targetNullValue !== undefined && binding.targetNullValue !== null) {
    props.push(`targetNullValue: ${escapeString(binding.targetNullValue)}`);
  }
  if (binding.elementName) {
    props.push(`elementName: ${escapeString(binding.elementName)}`);
  }
  if (binding.relativeSource) {
    props.push(
      `relativeSource: { mode: ${escapeString(binding.relativeSource.mode)}, ancestorType: ${escapeString(
        binding.relativeSource.ancestorType
      )}, ancestorLevel: ${binding.relativeSource.ancestorLevel ?? 1} }`
    );
  }

  return `{\n    ${props.join(",\n    ")}\n  }`;
}

/**
 * Emit a StaticResource or DynamicResource markup extension.
 *
 * @param {Object} markupExt - Markup extension IR node
 * @returns {string} JavaScript object literal string
 * @private
 */
function emitMarkupExtension(markupExt) {
  if (!markupExt || typeof markupExt !== "object") {
    return escapeString(markupExt);
  }

  if (markupExt.kind === "StaticResource") {
    return `{ kind: "StaticResource", resourceKey: ${escapeString(markupExt.resourceKey)} }`;
  }

  if (markupExt.kind === "DynamicResource") {
    return `{ kind: "DynamicResource", resourceKey: ${escapeString(markupExt.resourceKey)} }`;
  }

  // Unknown object - try to serialize
  return escapeString(markupExt);
}

/**
 * Emit an array of AttributeIR nodes as a JavaScript array literal.
 *
 * @param {import("./ir.js").AttributeIR[]} attrs - Attributes to emit
 * @param {number} indent - Current indentation level
 * @returns {string} JavaScript array literal string
 * @private
 */
function emitAttributes(attrs, indent) {
  if (attrs.length === 0) {
    return "[]";
  }

  const pad = " ".repeat(indent);
  const lines = attrs.map((attr) => {
    // Determine how to emit the value
    let valueExpr;
    if (attr.binding) {
      valueExpr = "null";
    } else if (attr.value && typeof attr.value === "object" && attr.value.kind) {
      // It's a markup extension
      valueExpr = emitMarkupExtension(attr.value);
    } else {
      valueExpr = escapeString(attr.value);
    }

    return `${pad}{ kind: "Attribute", property: ${escapeString(attr.property)}, owner: ${
      attr.owner ? escapeString(attr.owner) : "null"
    }, binding: ${emitBinding(attr.binding)}, value: ${valueExpr} }`;
  });

  return `[\n${lines.join(",\n")}\n${" ".repeat(indent - 2)}]`;
}

/**
 * Emit an ElementIR node as a JavaScript object literal.
 *
 * @param {import("./ir.js").ElementIR} node - Element to emit
 * @param {number} [indent=2] - Current indentation level
 * @returns {string} JavaScript object literal string
 * @private
 */
function emitElement(node, indent = 2) {
  const pad = " ".repeat(indent);

  const children = node.children
    .map((child) => {
      if (child.kind === "Element") {
        return emitElement(child, indent + 2);
      }
      if (child.kind === "Text") {
        return `${" ".repeat(indent + 2)}{ kind: "Text", value: ${escapeString(child.value)} }`;
      }
      return null;
    })
    .filter(Boolean)
    .join(",\n");

  return `${pad}{\n${pad}  kind: "Element",\n${pad}  typeName: ${escapeString(
    node.typeName
  )},\n${pad}  namespaceUri: ${escapeString(node.namespaceUri)},\n${pad}  attributes: ${emitAttributes(
    node.attributes,
    indent + 4
  )},\n${pad}  children: [${children ? `\n${children}\n${pad}` : ""}],\n${pad}  location: ${escapeString(
    node.location
  )}\n${pad}}`;
}

/**
 * Generate JavaScript module code from an IR document.
 *
 * This is the main entry point for code generation. It takes a Document IR
 * and produces a JavaScript module that exports a render() function.
 *
 * @param {import("./ir.js").DocumentIR} ir - IR document to generate from
 * @param {CodegenOptions} [options={}] - Code generation options
 * @returns {CodegenResult} Generated code and optional source map
 * @throws {Error} If ir is not a Document IR node
 *
 * @example
 * import { generateModule } from "./codegen.js";
 *
 * const result = generateModule(ir);
 * console.log(result.code);
 * // Output:
 * // export function render(props = {}) {
 * //   return { kind: "Element", typeName: "Button", ... };
 * // }
 */
export function generateModule(ir, options = {}) {
  if (!ir || ir.kind !== "Document") {
    throw new Error("generateModule expects a Document IR node");
  }

  // Handle empty documents
  if (!ir.children || ir.children.length === 0) {
    return { code: "// Auto-generated by JsXaml compiler\nexport function render(){ return null; }\n" };
  }

  // Find the root element (skip text nodes at document level)
  const rootElement = ir.children.find((c) => c.kind === "Element");
  if (!rootElement) {
    return { code: "// Auto-generated by JsXaml compiler\nexport function render(){ return null; }\n" };
  }

  const body = emitElement(rootElement, 2);

  // Build the module code
  const lines = [
    "// Auto-generated by JsXaml compiler",
    `// Source: ${options.filename || "unknown"}`,
    "",
  ];

  // Add import statement if runtime path specified
  if (options.importPath) {
    lines.push(`import { createElement } from "${options.importPath}";`);
    lines.push("");
  }

  lines.push("export function render(props = {}) {");
  lines.push("  void props;");
  lines.push(`  return ${body.trim()};`);
  lines.push("}");
  lines.push("");

  const code = lines.join("\n");

  // Generate source map if requested
  if (options.sourceMap && options.filename) {
    const generator = createSourceMapFromIR(
      ir,
      code,
      options.filename,
      options.sourceContent || ""
    );

    if (options.inlineSourceMap) {
      const result = appendSourceMap(code, generator, true);
      return { code: result.code, map: result.map, mapObject: generator.toJSON() };
    }

    return { code, map: generator.toString(), mapObject: generator.toJSON() };
  }

  return { code };
}

/**
 * Generate a createElement-based module (alternative output format).
 *
 * Instead of returning raw object literals, this generates code that uses
 * a createElement() function similar to React's JSX transform.
 *
 * @param {import("./ir.js").DocumentIR} ir - IR document to generate from
 * @param {CodegenOptions} [options={}] - Code generation options
 * @returns {CodegenResult} Generated code
 */
export function generateCreateElementModule(ir, options = {}) {
  if (!ir || ir.kind !== "Document") {
    throw new Error("generateCreateElementModule expects a Document IR node");
  }

  if (!ir.children || ir.children.length === 0) {
    return { code: "export function render(){ return null; }\n" };
  }

  const rootElement = ir.children.find((c) => c.kind === "Element");
  if (!rootElement) {
    return { code: "export function render(){ return null; }\n" };
  }

  /**
   * Emit element as createElement call
   * @param {Object} node - IR node
   * @param {number} indent - Indentation
   * @returns {string} Code
   */
  function emitCreateElement(node, indent = 2) {
    const pad = " ".repeat(indent);

    // Build props object
    const props = {};
    for (const attr of node.attributes) {
      if (attr.binding) {
        props[attr.property] = `__BINDING__${JSON.stringify(attr.binding)}__`;
      } else if (attr.value && typeof attr.value === "object") {
        props[attr.property] = `__MARKUP__${JSON.stringify(attr.value)}__`;
      } else {
        props[attr.property] = attr.value;
      }
    }

    // Serialize props, then fix up bindings
    let propsStr = JSON.stringify(props, null, 2)
      .replace(/"__BINDING__(.+?)__"/g, (_, json) => JSON.parse(json))
      .replace(/"__MARKUP__(.+?)__"/g, (_, json) => JSON.parse(json));

    // Re-indent props
    propsStr = propsStr
      .split("\n")
      .map((line, i) => (i === 0 ? line : pad + "  " + line))
      .join("\n");

    // Emit children
    const childrenCode = node.children
      .map((child) => {
        if (child.kind === "Element") {
          return emitCreateElement(child, indent + 2);
        }
        if (child.kind === "Text") {
          return `${" ".repeat(indent + 2)}${escapeString(child.value)}`;
        }
        return null;
      })
      .filter(Boolean);

    if (childrenCode.length === 0) {
      return `${pad}createElement(${escapeString(node.typeName)}, ${propsStr})`;
    }

    return `${pad}createElement(\n${pad}  ${escapeString(node.typeName)},\n${pad}  ${propsStr},\n${childrenCode.join(
      ",\n"
    )}\n${pad})`;
  }

  const body = emitCreateElement(rootElement, 2);

  const lines = [
    "// Auto-generated by JsXaml compiler (createElement format)",
    `import { createElement } from "${options.importPath || "@jsxaml/runtime"}";`,
    "",
    "export function render(props = {}) {",
    "  void props;",
    `  return ${body.trim()};`,
    "}",
    "",
  ];

  return { code: lines.join("\n") };
}
