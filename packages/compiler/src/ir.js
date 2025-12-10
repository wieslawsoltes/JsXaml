
/**
 * @fileoverview Intermediate Representation (IR) for compiled XAML.
 *
 * The IR is a lower-level representation than the AST, designed for code generation.
 * It resolves property references, extracts binding metadata, and organizes data
 * in a form that's easier to emit as JavaScript code.
 *
 * @module ir
 */

/**
 * Binding modes matching Avalonia/WPF semantics
 * @readonly
 * @enum {string}
 */
export const BindingMode = Object.freeze({
  /** Source updates target (default) */
  OneWay: "OneWay",
  /** Source and target update each other */
  TwoWay: "TwoWay",
  /** Source updates target once on initialization */
  OneTime: "OneTime",
  /** Target updates source only */
  OneWayToSource: "OneWayToSource",
  /** Binding chooses mode based on property metadata */
  Default: "Default",
});

/**
 * Markup extension types supported by the compiler
 * @readonly
 * @enum {string}
 */
export const MarkupExtensionType = Object.freeze({
  Binding: "Binding",
  StaticResource: "StaticResource",
  DynamicResource: "DynamicResource",
  TemplateBinding: "TemplateBinding",
  RelativeSource: "RelativeSource",
  Null: "x:Null",
  Type: "x:Type",
  Static: "x:Static",
});

/**
 * IR Document node - root of compiled tree
 * @typedef {Object} DocumentIR
 * @property {"Document"} kind - Node kind
 * @property {ElementIR[]} children - Top-level elements
 */

/**
 * IR Element node - compiled element
 * @typedef {Object} ElementIR
 * @property {"Element"} kind - Node kind
 * @property {string} typeName - Local type name (e.g., "Button")
 * @property {string|null} namespaceUri - Namespace URI
 * @property {AttributeIR[]} attributes - Element attributes
 * @property {ElementIR[]} children - Child elements
 * @property {import("./ast.js").SourceLocation} location - Source location for diagnostics
 */

/**
 * IR Attribute node - compiled attribute
 * @typedef {Object} AttributeIR
 * @property {"Attribute"} kind - Node kind
 * @property {string} property - Property name (e.g., "Content")
 * @property {string|null} owner - Attached property owner type (e.g., "Grid" for Grid.Row)
 * @property {BindingIR|null} binding - Binding metadata if this is a binding
 * @property {*} value - Static value if not a binding
 * @property {import("./ast.js").SourceLocation} location - Source location
 */

/**
 * IR Binding node - compiled binding expression
 * @typedef {Object} BindingIR
 * @property {"Binding"} kind - Node kind
 * @property {string} mode - Binding mode (OneWay, TwoWay, etc.)
 * @property {string|null} path - Property path expression
 * @property {string} raw - Original binding string for debugging
 * @property {string|null} targetProperty - Target property name
 * @property {string|null} converter - Converter name if specified
 * @property {*} converterParameter - Converter parameter if specified
 * @property {string|null} stringFormat - String format if specified
 * @property {*} fallbackValue - Fallback value if specified
 * @property {*} targetNullValue - Value to use when target is null
 * @property {RelativeSourceIR|null} relativeSource - Relative source if specified
 * @property {string|null} elementName - Element name for ElementName bindings
 */

/**
 * IR RelativeSource node
 * @typedef {Object} RelativeSourceIR
 * @property {"RelativeSource"} kind - Node kind
 * @property {string} mode - RelativeSource mode (Self, TemplatedParent, FindAncestor)
 * @property {string|null} ancestorType - Type to find for FindAncestor mode
 * @property {number} ancestorLevel - Ancestor level (default 1)
 */

/**
 * IR StaticResource node
 * @typedef {Object} StaticResourceIR
 * @property {"StaticResource"} kind - Node kind
 * @property {string} resourceKey - Resource dictionary key
 */

/**
 * IR DynamicResource node
 * @typedef {Object} DynamicResourceIR
 * @property {"DynamicResource"} kind - Node kind
 * @property {string} resourceKey - Resource dictionary key
 */

/**
 * IR Text node - compiled text content
 * @typedef {Object} TextIR
 * @property {"Text"} kind - Node kind
 * @property {string} value - Text content
 * @property {import("./ast.js").SourceLocation} location - Source location
 */

/**
 * Create an Element IR node
 * @param {Object} options - Element options
 * @param {string} options.typeName - Local type name
 * @param {string|null} options.namespaceUri - Namespace URI
 * @param {AttributeIR[]} options.attributes - Compiled attributes
 * @param {ElementIR[]} options.children - Child elements
 * @param {import("./ast.js").SourceLocation} options.location - Source location
 * @returns {ElementIR} Element IR node
 */
export function createElementIR({ typeName, namespaceUri, attributes, children, location }) {
  return {
    kind: "Element",
    typeName,
    namespaceUri: namespaceUri ?? null,
    attributes: attributes ?? [],
    children: children ?? [],
    location,
  };
}

/**
 * Create an Attribute IR node
 * @param {Object} options - Attribute options
 * @param {string} options.property - Property name
 * @param {string|null} [options.owner=null] - Attached property owner
 * @param {BindingIR|null} [options.binding=null] - Binding metadata
 * @param {*} [options.value=null] - Static value
 * @param {import("./ast.js").SourceLocation} options.location - Source location
 * @returns {AttributeIR} Attribute IR node
 */
export function createAttributeIR({ property, owner = null, binding = null, value = null, location }) {
  return {
    kind: "Attribute",
    property,
    owner,
    binding,
    value,
    location,
  };
}

/**
 * Create a Binding IR node
 * @param {Object} options - Binding options
 * @param {string} [options.mode="OneWay"] - Binding mode
 * @param {string|null} [options.path=null] - Property path
 * @param {string} options.raw - Original binding string
 * @param {string|null} [options.targetProperty=null] - Target property
 * @param {string|null} [options.converter=null] - Converter name
 * @param {*} [options.converterParameter=null] - Converter parameter
 * @param {string|null} [options.stringFormat=null] - String format
 * @param {*} [options.fallbackValue=null] - Fallback value
 * @param {*} [options.targetNullValue=null] - Target null value
 * @param {RelativeSourceIR|null} [options.relativeSource=null] - Relative source
 * @param {string|null} [options.elementName=null] - Element name
 * @returns {BindingIR} Binding IR node
 */
export function createBindingIR({
  mode = BindingMode.OneWay,
  path = null,
  raw,
  targetProperty = null,
  converter = null,
  converterParameter = null,
  stringFormat = null,
  fallbackValue = null,
  targetNullValue = null,
  relativeSource = null,
  elementName = null,
}) {
  return {
    kind: "Binding",
    mode,
    path,
    raw,
    targetProperty,
    converter,
    converterParameter,
    stringFormat,
    fallbackValue,
    targetNullValue,
    relativeSource,
    elementName,
  };
}

/**
 * Create a RelativeSource IR node
 * @param {Object} options - RelativeSource options
 * @param {string} options.mode - RelativeSource mode
 * @param {string|null} [options.ancestorType=null] - Ancestor type for FindAncestor
 * @param {number} [options.ancestorLevel=1] - Ancestor level
 * @returns {RelativeSourceIR} RelativeSource IR node
 */
export function createRelativeSourceIR({ mode, ancestorType = null, ancestorLevel = 1 }) {
  return {
    kind: "RelativeSource",
    mode,
    ancestorType,
    ancestorLevel,
  };
}

/**
 * Create a StaticResource IR node
 * @param {string} resourceKey - Resource dictionary key
 * @returns {StaticResourceIR} StaticResource IR node
 */
export function createStaticResourceIR(resourceKey) {
  return {
    kind: "StaticResource",
    resourceKey,
  };
}

/**
 * Create a DynamicResource IR node
 * @param {string} resourceKey - Resource dictionary key
 * @returns {DynamicResourceIR} DynamicResource IR node
 */
export function createDynamicResourceIR(resourceKey) {
  return {
    kind: "DynamicResource",
    resourceKey,
  };
}

/**
 * Create a Document IR node
 * @param {ElementIR[]} children - Top-level elements
 * @returns {DocumentIR} Document IR node
 */
export function createDocumentIR(children) {
  return {
    kind: "Document",
    children: children ?? [],
  };
}

/**
 * Create a Text IR node
 * @param {Object} options - Text options
 * @param {string} options.value - Text content
 * @param {import("./ast.js").SourceLocation} options.location - Source location
 * @returns {TextIR} Text IR node
 */
export function createTextIR({ value, location }) {
  return {
    kind: "Text",
    value,
    location,
  };
}

/**
 * Check if an IR node is a specific kind
 * @param {Object} node - IR node to check
 * @param {string} kind - Expected kind
 * @returns {boolean} True if node matches the kind
 */
export function isIRKind(node, kind) {
  return node?.kind === kind;
}

/**
 * Check if an attribute has a binding
 * @param {AttributeIR} attr - Attribute to check
 * @returns {boolean} True if attribute has binding
 */
export function hasBinding(attr) {
  return attr?.binding != null;
}

/**
 * Get all bindings from an element and its descendants
 * @param {ElementIR} element - Element to search
 * @returns {Array<{element: ElementIR, attribute: AttributeIR, binding: BindingIR}>}
 */
export function collectBindings(element) {
  const bindings = [];

  function walk(el) {
    for (const attr of el.attributes) {
      if (attr.binding) {
        bindings.push({ element: el, attribute: attr, binding: attr.binding });
      }
    }
    for (const child of el.children) {
      walk(child);
    }
  }

  walk(element);
  return bindings;
}
