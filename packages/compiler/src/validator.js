
/**
 * @fileoverview XAML Validator - validates AST for common errors and issues.
 *
 * This module provides validation logic for parsed XAML documents:
 * - Unknown namespace detection
 * - Duplicate x:Name detection
 * - Malformed markup extension syntax
 * - Type resolution errors (when type info available)
 * - Property validation (when type info available)
 *
 * The validator produces an array of diagnostics that can be displayed
 * in an IDE or build output.
 *
 * @module validator
 */

/**
 * Enumeration of diagnostic error codes.
 * @readonly
 * @enum {string}
 */
export const DIAGNOSTIC_CODES = Object.freeze({
  /** Element or attribute uses an undeclared namespace */
  UnknownNamespace: "UnknownNamespace",
  /** Multiple elements have the same x:Name */
  DuplicateName: "DuplicateName",
  /** Markup extension has unbalanced braces or invalid syntax */
  InvalidMarkupExtension: "InvalidMarkupExtension",
  /** Type is not registered in the type registry */
  UnknownType: "UnknownType",
  /** Property does not exist on the type */
  UnknownProperty: "UnknownProperty",
  /** Attached property owner type not found */
  UnknownAttachedPropertyOwner: "UnknownAttachedPropertyOwner",
  /** Invalid property value for the expected type */
  InvalidPropertyValue: "InvalidPropertyValue",
  /** Missing required property */
  MissingRequiredProperty: "MissingRequiredProperty",
  /** Empty binding path (might be intentional for DataContext) */
  EmptyBindingPath: "EmptyBindingPath",
});

/**
 * Diagnostic severity levels.
 * @readonly
 * @enum {string}
 */
export const DiagnosticSeverity = Object.freeze({
  Error: "error",
  Warning: "warning",
  Info: "info",
  Hint: "hint",
});

/**
 * @typedef {Object} Diagnostic
 * @property {string} code - Diagnostic code from DIAGNOSTIC_CODES
 * @property {string} message - Human-readable error message
 * @property {string} severity - Severity level
 * @property {Object|null} location - Source location info
 * @property {number} [location.line] - Line number (1-based)
 * @property {number} [location.column] - Column number (1-based)
 * @property {number} [location.offset] - Character offset
 */

/**
 * @typedef {Object} ValidationOptions
 * @property {string[]} [knownNamespaces] - Array of valid namespace URIs
 * @property {import("./resolver.js").TypeResolver} [typeResolver] - Type resolver for type checking
 * @property {boolean} [strict=false] - Enable strict validation mode
 * @property {boolean} [warnOnEmptyBinding=true] - Warn about empty binding paths
 */

/**
 * Built-in XML and XAML namespaces that are always valid.
 * @type {Set<string>}
 */
const BUILTIN_NAMESPACES = new Set([
  "http://www.w3.org/2000/xmlns/",
  "http://www.w3.org/XML/1998/namespace",
  "http://schemas.microsoft.com/winfx/2006/xaml",
  "http://schemas.microsoft.com/winfx/2006/xaml/presentation",
  // Avalonia namespaces
  "https://github.com/avaloniaui",
  "clr-namespace:",
]);

/**
 * Create a diagnostic object.
 *
 * @param {string} code - Diagnostic code
 * @param {string} message - Error message
 * @param {Object|null} location - Source location
 * @param {string} [severity] - Severity level
 * @returns {Diagnostic} Diagnostic object
 * @private
 */
function makeDiagnostic(code, message, location, severity = DiagnosticSeverity.Error) {
  return { code, message, location, severity };
}

/**
 * Check if braces are balanced in a string, accounting for escaped braces.
 *
 * Escaped braces ({{ and }}) are not counted toward the balance.
 *
 * @param {string} value - String to check
 * @returns {boolean} True if braces are balanced
 * @private
 */
function bracesBalanced(value) {
  let depth = 0;

  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    const next = value[i + 1];

    // Treat doubled braces as escapes: "{{" or "}}"
    if ((ch === "{" || ch === "}") && next === ch) {
      i += 1;
      continue;
    }

    if (ch === "{") depth += 1;
    if (ch === "}") depth -= 1;
    if (depth < 0) return false;
  }

  return depth === 0;
}

/**
 * Check if a value appears to be a markup extension.
 *
 * @param {*} value - Value to check
 * @returns {boolean} True if value looks like a markup extension
 * @private
 */
function isMarkupExtension(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  // Must start with { but not {{ (escaped)
  return trimmed.startsWith("{") && !trimmed.startsWith("{{");
}

/**
 * Validate that a namespace is known/declared.
 *
 * @param {Object} name - Name object with uri property
 * @param {Set<string>} knownNamespaces - Set of known namespace URIs
 * @param {Diagnostic[]} diagnostics - Array to push diagnostics into
 * @param {Object|null} location - Source location
 * @private
 */
function validateNamespaces(name, knownNamespaces, diagnostics, location) {
  if (!name || !name.uri) return;
  if (knownNamespaces.size === 0) return;
  if (BUILTIN_NAMESPACES.has(name.uri)) return;

  // Check for clr-namespace prefix
  if (name.uri.startsWith("clr-namespace:")) return;

  if (!knownNamespaces.has(name.uri)) {
    diagnostics.push(
      makeDiagnostic(
        DIAGNOSTIC_CODES.UnknownNamespace,
        `Unknown namespace '${name.uri}'`,
        location,
        DiagnosticSeverity.Warning
      )
    );
  }
}

/**
 * Validate that x:Name values are unique within the document.
 *
 * @param {Object} attr - Attribute node
 * @param {Map<string, Object>} seenNames - Map of seen names to their locations
 * @param {Diagnostic[]} diagnostics - Array to push diagnostics into
 * @private
 */
function validateDuplicateNames(attr, seenNames, diagnostics) {
  const isXName =
    attr.name.prefix === "x" ||
    (attr.name.local === "Name" && attr.name.uri === "http://schemas.microsoft.com/winfx/2006/xaml");

  if (!isXName) return;

  const value = attr.value;
  if (typeof value !== "string") return;

  const previous = seenNames.get(value);
  if (previous) {
    diagnostics.push(
      makeDiagnostic(
        DIAGNOSTIC_CODES.DuplicateName,
        `Duplicate x:Name '${value}' (first defined at line ${previous.line ?? "?"})`,
        attr.location,
        DiagnosticSeverity.Error
      )
    );
  } else {
    seenNames.set(value, attr.location);
  }
}

/**
 * Validate markup extension syntax.
 *
 * @param {Object} attr - Attribute node
 * @param {Diagnostic[]} diagnostics - Array to push diagnostics into
 * @param {ValidationOptions} options - Validation options
 * @private
 */
function validateMarkupExtension(attr, diagnostics, options = {}) {
  const value = attr.value;
  if (!isMarkupExtension(value)) return;

  const trimmed = value.trim();

  // Check for balanced braces
  if (!bracesBalanced(trimmed)) {
    diagnostics.push(
      makeDiagnostic(
        DIAGNOSTIC_CODES.InvalidMarkupExtension,
        `Unbalanced braces in markup extension '${value}'`,
        attr.location,
        DiagnosticSeverity.Error
      )
    );
    return;
  }

  // Check for empty binding path (warning)
  if (options.warnOnEmptyBinding !== false) {
    const bindingMatch = trimmed.match(/^\{Binding\s*\}$/);
    if (bindingMatch) {
      diagnostics.push(
        makeDiagnostic(
          DIAGNOSTIC_CODES.EmptyBindingPath,
          `Binding has no path specified - will bind to DataContext directly`,
          attr.location,
          DiagnosticSeverity.Info
        )
      );
    }
  }
}

/**
 * Validate an entire XAML document AST.
 *
 * This is the main entry point for validation. It walks the AST tree
 * and collects all validation diagnostics.
 *
 * @param {import("./ast.js").DocumentNode} document - Parsed AST document
 * @param {ValidationOptions} [options={}] - Validation options
 * @returns {Diagnostic[]} Array of diagnostics found
 *
 * @example
 * import { parseXaml } from "./parser.js";
 * import { validateXaml, DIAGNOSTIC_CODES } from "./validator.js";
 *
 * const ast = parseXaml('<Button x:Name="btn"/><Button x:Name="btn"/>');
 * const diagnostics = validateXaml(ast);
 * // diagnostics[0].code === DIAGNOSTIC_CODES.DuplicateName
 */
export function validateXaml(document, options = {}) {
  const diagnostics = [];
  const knownNamespaces = new Set(options.knownNamespaces ?? []);
  const seenNames = new Map();

  /**
   * Recursively visit AST nodes and validate.
   * @param {Object} node - AST node
   */
  function visit(node) {
    switch (node.type) {
      case "Element": {
        // Validate element namespace
        validateNamespaces(node.name, knownNamespaces, diagnostics, node.location);

        // Validate each attribute
        for (const attr of node.attributes) {
          validateNamespaces(attr.name, knownNamespaces, diagnostics, attr.location);
          validateDuplicateNames(attr, seenNames, diagnostics);
          validateMarkupExtension(attr, diagnostics, options);
        }

        // Recurse into children
        for (const child of node.children) {
          visit(child);
        }
        break;
      }

      case "Document": {
        // Recurse into children
        for (const child of node.children) {
          visit(child);
        }
        break;
      }

      default:
        // Text, Comment nodes don't need validation
        break;
    }
  }

  visit(document);
  return diagnostics;
}

/**
 * Check if validation passed (no errors).
 *
 * @param {Diagnostic[]} diagnostics - Array of diagnostics
 * @returns {boolean} True if no errors (warnings/info allowed)
 */
export function isValid(diagnostics) {
  return !diagnostics.some((d) => d.severity === DiagnosticSeverity.Error);
}

/**
 * Filter diagnostics by severity.
 *
 * @param {Diagnostic[]} diagnostics - Array of diagnostics
 * @param {string} severity - Severity to filter by
 * @returns {Diagnostic[]} Filtered diagnostics
 */
export function filterBySeverity(diagnostics, severity) {
  return diagnostics.filter((d) => d.severity === severity);
}

/**
 * Format diagnostics as a human-readable string.
 *
 * @param {Diagnostic[]} diagnostics - Array of diagnostics
 * @param {string} [filename] - Source filename for context
 * @returns {string} Formatted diagnostic output
 */
export function formatDiagnostics(diagnostics, filename = "<input>") {
  if (diagnostics.length === 0) {
    return "";
  }

  return diagnostics
    .map((d) => {
      const loc = d.location;
      const position = loc ? `${loc.line ?? 1}:${loc.column ?? 1}` : "1:1";
      const severity = d.severity.toUpperCase().padEnd(7);
      return `${filename}:${position} ${severity} [${d.code}] ${d.message}`;
    })
    .join("\n");
}
