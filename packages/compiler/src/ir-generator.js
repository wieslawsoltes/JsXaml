
/**
 * @fileoverview IR Generator - transforms AST into IR for code generation.
 *
 * This module walks the parsed AST and produces an intermediate representation
 * that is ready for code generation. It handles:
 * - Parsing markup extension syntax (Binding, StaticResource, etc.)
 * - Resolving attached property syntax (Owner.Property)
 * - Extracting binding metadata (path, mode, converter, etc.)
 * - Property element syntax (Grid.RowDefinitions)
 * - TemplateBinding, RelativeSource, x:Null, x:Type, x:Static extensions
 *
 * @module ir-generator
 */

import {
  createAttributeIR,
  createBindingIR,
  createDocumentIR,
  createElementIR,
  createTextIR,
  createStaticResourceIR,
  createDynamicResourceIR,
  createRelativeSourceIR,
  BindingMode,
} from "./ir.js";

/**
 * Regular expression to match the start of a markup extension
 * @type {RegExp}
 */
const MARKUP_EXTENSION_START = /^\s*\{/;

/**
 * Regular expression to check for escaped braces
 * @type {RegExp}
 */
const ESCAPED_BRACE = /^\{\{|^\}\}/;

/**
 * Parse a binding markup extension string into a BindingIR node.
 *
 * Supports the following syntax patterns:
 * - {Binding} - DataContext binding
 * - {Binding Path} - Shorthand path syntax
 * - {Binding Path=Foo} - Explicit path
 * - {Binding Path=Foo, Mode=TwoWay} - Multiple properties
 * - {Binding Path=Foo, Converter={StaticResource MyConverter}} - Nested extensions
 *
 * @param {string} raw - Raw binding string including braces
 * @returns {import("./ir.js").BindingIR|null} Binding IR or null if not a binding
 * @private
 */
function parseBinding(raw) {
  const trimmed = raw.trim();

  // Check for escaped braces (not a markup extension)
  if (ESCAPED_BRACE.test(trimmed)) {
    return null;
  }

  // Must start with { and end with }
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
    return null;
  }

  const body = trimmed.slice(1, -1).trim();

  // Split on comma, but respect nested braces
  const parts = splitMarkupExtension(body);
  if (parts.length === 0) {
    return null;
  }

  // Parse the first part (extension type and optional positional argument)
  const [head, ...rest] = parts;
  const headParts = head.trim().split(/\s+/u);
  const extensionType = headParts[0];

  // Check if this is a Binding extension
  const isBinding = extensionType === "Binding";
  if (!isBinding) {
    return null;
  }

  // Positional argument (path without Path= prefix)
  let pathFromHead = headParts.slice(1).join(" ").trim() || null;

  // Parse named arguments
  const options = parseMarkupExtensionOptions(rest);

  // Resolve binding mode
  const mode = options.Mode ? normalizeBindingMode(options.Mode) : BindingMode.OneWay;

  // Resolve path (explicit Path= takes precedence)
  let path = options.Path ?? pathFromHead;

  // Handle Path=Path=Value quirk (sometimes appears in legacy XAML)
  if (path && path.startsWith("Path=")) {
    path = path.replace(/^Path=/, "");
  }

  // Parse nested RelativeSource if present
  let relativeSource = null;
  if (options.RelativeSource) {
    const rsValue = options.RelativeSource.trim();
    if (rsValue.startsWith("{")) {
      relativeSource = parseRelativeSource(rsValue);
    } else {
      // Simple mode value like RelativeSource=Self
      relativeSource = createRelativeSourceIR({ mode: rsValue });
    }
  }

  return createBindingIR({
    mode,
    path: path || null,
    raw: trimmed,
    targetProperty: null,
    converter: options.Converter ?? null,
    converterParameter: options.ConverterParameter ?? null,
    stringFormat: options.StringFormat ?? null,
    fallbackValue: options.FallbackValue ?? null,
    targetNullValue: options.TargetNullValue ?? null,
    elementName: options.ElementName ?? null,
    relativeSource,
  });
}

/**
 * Parse a StaticResource markup extension.
 * @param {string} raw - Raw markup extension string
 * @returns {import("./ir.js").StaticResourceIR|null} StaticResource IR or null
 * @private
 */
function parseStaticResource(raw) {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{StaticResource") || !trimmed.endsWith("}")) {
    return null;
  }

  const body = trimmed.slice(1, -1).trim();
  const match = body.match(/^StaticResource\s+(\S+)/);
  if (!match) {
    return null;
  }

  return createStaticResourceIR(match[1]);
}

/**
 * Parse a DynamicResource markup extension.
 * @param {string} raw - Raw markup extension string
 * @returns {import("./ir.js").DynamicResourceIR|null} DynamicResource IR or null
 * @private
 */
function parseDynamicResource(raw) {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{DynamicResource") || !trimmed.endsWith("}")) {
    return null;
  }

  const body = trimmed.slice(1, -1).trim();
  const match = body.match(/^DynamicResource\s+(\S+)/);
  if (!match) {
    return null;
  }

  return createDynamicResourceIR(match[1]);
}

/**
 * Split a markup extension body on commas, respecting nested braces.
 * @param {string} body - Extension body without outer braces
 * @returns {string[]} Array of parts
 * @private
 */
function splitMarkupExtension(body) {
  const parts = [];
  let current = "";
  let depth = 0;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];

    if (ch === "{") {
      depth++;
      current += ch;
    } else if (ch === "}") {
      depth--;
      current += ch;
    } else if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }

  if (current.trim()) {
    parts.push(current.trim());
  }

  return parts;
}

/**
 * Parse named options from markup extension parts.
 * @param {string[]} parts - Array of "Key=Value" strings
 * @returns {Object<string, string>} Parsed options
 * @private
 */
function parseMarkupExtensionOptions(parts) {
  const options = {};

  for (const part of parts) {
    const eqIndex = part.indexOf("=");
    if (eqIndex === -1) continue;

    const key = part.slice(0, eqIndex).trim();
    let value = part.slice(eqIndex + 1).trim();

    // Remove quotes if present
    value = value.replace(/^["']|["']$/g, "");

    if (key) {
      options[key] = value;
    }
  }

  return options;
}

/**
 * Normalize a binding mode string to a BindingMode enum value.
 * @param {string} mode - Mode string from XAML
 * @returns {string} Normalized BindingMode value
 * @private
 */
function normalizeBindingMode(mode) {
  const normalized = mode.trim();
  switch (normalized) {
    case "TwoWay":
      return BindingMode.TwoWay;
    case "OneTime":
      return BindingMode.OneTime;
    case "OneWayToSource":
      return BindingMode.OneWayToSource;
    case "Default":
      return BindingMode.Default;
    case "OneWay":
    default:
      return BindingMode.OneWay;
  }
}

/**
 * Parse a RelativeSource markup extension.
 * Supports: {RelativeSource Self}, {RelativeSource TemplatedParent}, 
 * {RelativeSource FindAncestor, AncestorType=Window}
 * @param {string} raw - Raw markup extension string
 * @returns {import("./ir.js").RelativeSourceIR|null}
 * @private
 */
function parseRelativeSource(raw) {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{RelativeSource") || !trimmed.endsWith("}")) {
    return null;
  }

  const body = trimmed.slice(1, -1).trim();
  const parts = splitMarkupExtension(body);
  
  if (parts.length === 0) return null;
  
  const [head, ...rest] = parts;
  const headParts = head.trim().split(/\s+/u);
  
  if (headParts[0] !== "RelativeSource") return null;
  
  // Positional mode argument
  let mode = headParts[1] || "Self";
  
  // Parse named options
  const options = parseMarkupExtensionOptions(rest);
  
  // Mode can also be specified as Mode=...
  if (options.Mode) {
    mode = options.Mode;
  }
  
  return createRelativeSourceIR({
    mode,
    ancestorType: options.AncestorType || null,
    ancestorLevel: options.AncestorLevel ? parseInt(options.AncestorLevel, 10) : 1,
  });
}

/**
 * Parse a TemplateBinding markup extension.
 * @param {string} raw - Raw markup extension string
 * @returns {Object|null} TemplateBinding object or null
 * @private
 */
function parseTemplateBinding(raw) {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{TemplateBinding") || !trimmed.endsWith("}")) {
    return null;
  }

  const body = trimmed.slice(1, -1).trim();
  const match = body.match(/^TemplateBinding\s+(\S+)/);
  
  // Return as a special binding with RelativeSource=TemplatedParent
  const path = match ? match[1] : null;
  
  return createBindingIR({
    mode: BindingMode.OneWay,
    path,
    raw: trimmed,
    targetProperty: null,
    relativeSource: createRelativeSourceIR({ mode: "TemplatedParent" }),
  });
}

/**
 * Parse x:Null markup extension
 * @param {string} raw - Raw markup extension string
 * @returns {Object|null} Null marker or null
 * @private
 */
function parseXNull(raw) {
  const trimmed = raw.trim();
  if (trimmed === "{x:Null}" || trimmed === "{ x:Null }") {
    return { kind: "Null", value: null };
  }
  return null;
}

/**
 * Parse x:Type markup extension
 * @param {string} raw - Raw markup extension string
 * @returns {Object|null} Type reference or null
 * @private
 */
function parseXType(raw) {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{x:Type") || !trimmed.endsWith("}")) {
    return null;
  }
  
  const body = trimmed.slice(1, -1).trim();
  const match = body.match(/^x:Type\s+(\S+)/);
  if (!match) return null;
  
  return { kind: "Type", typeName: match[1] };
}

/**
 * Parse x:Static markup extension
 * @param {string} raw - Raw markup extension string
 * @returns {Object|null} Static reference or null
 * @private
 */
function parseXStatic(raw) {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{x:Static") || !trimmed.endsWith("}")) {
    return null;
  }
  
  const body = trimmed.slice(1, -1).trim();
  const match = body.match(/^x:Static\s+(\S+)/);
  if (!match) return null;
  
  const memberPath = match[1];
  const lastDot = memberPath.lastIndexOf(".");
  
  return { 
    kind: "Static", 
    typeName: lastDot > 0 ? memberPath.slice(0, lastDot) : null,
    memberName: lastDot > 0 ? memberPath.slice(lastDot + 1) : memberPath,
    fullPath: memberPath,
  };
}

/**
 * Check if a value looks like a markup extension.
 * @param {string} value - Attribute value to check
 * @returns {boolean} True if value appears to be a markup extension
 */
export function isMarkupExtension(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  // Must start with { but not {{ (escaped)
  return MARKUP_EXTENSION_START.test(trimmed) && !ESCAPED_BRACE.test(trimmed);
}

/**
 * Parse any markup extension from an attribute value.
 * @param {string} raw - Raw attribute value
 * @returns {Object|null} Parsed markup extension IR or null
 */
export function parseMarkupExtension(raw) {
  // Try x:Null first (simplest)
  const xNull = parseXNull(raw);
  if (xNull) return xNull;
  
  // Try x:Type
  const xType = parseXType(raw);
  if (xType) return xType;
  
  // Try x:Static
  const xStatic = parseXStatic(raw);
  if (xStatic) return xStatic;
  
  // Try TemplateBinding
  const templateBinding = parseTemplateBinding(raw);
  if (templateBinding) return templateBinding;

  // Try Binding (most common)
  const binding = parseBinding(raw);
  if (binding) return binding;

  // Try StaticResource
  const staticRes = parseStaticResource(raw);
  if (staticRes) return staticRes;

  // Try DynamicResource
  const dynamicRes = parseDynamicResource(raw);
  if (dynamicRes) return dynamicRes;

  return null;
}

/**
 * Resolve property information from an AST attribute.
 *
 * Handles both regular properties and attached property syntax:
 * - Content="Hello" -> { owner: null, property: "Content" }
 * - Grid.Row="1" -> { owner: "Grid", property: "Row" }
 *
 * @param {import("./ast.js").AttributeNode} attr - AST attribute node
 * @returns {{ owner: string|null, property: string }} Resolved property info
 * @private
 */
function resolveProperty(attr) {
  const qualifiedName = attr.name.qualifiedName;

  // Check for Owner.Property pattern (attached property)
  if (qualifiedName.includes(".")) {
    const parts = qualifiedName.split(".");
    if (parts.length === 2) {
      return { owner: parts[0], property: parts[1] };
    }
  }

  // Regular property - use local name
  return { owner: null, property: attr.name.local };
}

/**
 * Check if an attribute is a namespace declaration
 * @param {import("./ast.js").AttributeNode} attr - Attribute to check
 * @returns {boolean} True if this is an xmlns declaration
 * @private
 */
function isNamespaceDeclaration(attr) {
  const name = attr.name.qualifiedName || attr.name.local;
  return name === "xmlns" || name.startsWith("xmlns:");
}

/**
 * Check if an element is a property element (e.g., Grid.RowDefinitions)
 * @param {string} typeName - Element type name
 * @returns {{ isPropertyElement: boolean, ownerType: string|null, propertyName: string|null }}
 * @private
 */
function parsePropertyElement(typeName) {
  if (typeName && typeName.includes(".")) {
    const parts = typeName.split(".");
    if (parts.length === 2) {
      return { isPropertyElement: true, ownerType: parts[0], propertyName: parts[1] };
    }
  }
  return { isPropertyElement: false, ownerType: null, propertyName: null };
}

/**
 * Generate IR from a parsed AST Document.
 *
 * This is the main entry point for IR generation. It walks the AST tree
 * and produces an IR tree ready for code generation.
 *
 * @param {import("./ast.js").DocumentNode} document - Parsed AST document
 * @returns {import("./ir.js").DocumentIR} Generated IR document
 *
 * @example
 * import { parseXaml } from "./parser.js";
 * import { generateIR } from "./ir-generator.js";
 *
 * const ast = parseXaml('<Button Content="{Binding Title}"/>');
 * const ir = generateIR(ast);
 * // ir.children[0].attributes[0].binding contains the binding metadata
 */
export function generateIR(document) {
  /**
   * Recursively transform AST nodes to IR nodes.
   * @param {Object} node - AST node
   * @param {Object|null} parentElement - Parent element for property element handling
   * @returns {Object|null} IR node or null for skipped nodes
   */
  function walk(node, parentElement = null) {
    switch (node.type) {
      case "Document":
        return createDocumentIR(node.children.map(c => walk(c, null)).filter(Boolean));

      case "Element": {
        const typeName = node.name.local;
        
        // Check for property element syntax (e.g., Grid.RowDefinitions)
        const { isPropertyElement, ownerType, propertyName } = parsePropertyElement(typeName);
        
        if (isPropertyElement && parentElement) {
          // This is a property element - process children and add to parent as attribute
          const childValues = node.children
            .map(c => walk(c, null))
            .filter(Boolean);
          
          // Add as attribute to parent (will be processed later)
          parentElement._propertyElements = parentElement._propertyElements || [];
          parentElement._propertyElements.push({
            property: propertyName,
            owner: ownerType,
            children: childValues,
            location: node.location,
          });
          
          return null; // Don't add property elements as children
        }
        
        // Transform attributes (filter out xmlns declarations)
        const attributes = node.attributes
          .filter(attr => !isNamespaceDeclaration(attr))
          .map((attr) => {
            // Check if value is a markup extension
            const markupExt =
              typeof attr.value === "string" && isMarkupExtension(attr.value)
                ? parseMarkupExtension(attr.value)
                : null;

            const { owner, property } = resolveProperty(attr);

            // Handle binding specifically
            const binding = markupExt?.kind === "Binding" ? markupExt : null;
            if (binding) {
              binding.targetProperty = property;
            }

            // For non-binding markup extensions, store in value
            const value = binding ? null : markupExt ?? attr.value;

            return createAttributeIR({
              property,
              owner,
              binding,
              value,
              location: attr.location,
            });
          });

        // Create element IR with temporary storage for property elements
        const elementIR = createElementIR({
          typeName,
          namespaceUri: node.name.uri,
          attributes,
          children: [],
          location: node.location,
        });

        // Transform children (pass this element for property element handling)
        const children = node.children
          .map(c => walk(c, elementIR))
          .filter(Boolean);
        
        elementIR.children = children;

        // Process any property elements that were collected
        if (elementIR._propertyElements) {
          for (const propEl of elementIR._propertyElements) {
            // Convert property element children to attribute value
            let value;
            if (propEl.children.length === 1) {
              value = propEl.children[0];
            } else if (propEl.children.length > 1) {
              value = propEl.children;
            } else {
              value = null;
            }
            
            elementIR.attributes.push(createAttributeIR({
              property: propEl.property,
              owner: propEl.owner === typeName ? null : propEl.owner,
              binding: null,
              value,
              location: propEl.location,
            }));
          }
          delete elementIR._propertyElements;
        }

        return elementIR;
      }

      case "Text":
        // Return text IR for content properties
        return createTextIR({
          value: node.value,
          location: node.location,
        });

      case "Comment":
        // Comments are stripped from IR
        return null;

      default:
        return null;
    }
  }

  return walk(document);
}

/**
 * Transform IR to remove text nodes and place them as Content properties.
 * This is a post-processing step for handling content properties.
 *
 * @param {import("./ir.js").ElementIR} element - Element to process
 * @param {string} [contentProperty="Content"] - Name of the content property
 * @returns {import("./ir.js").ElementIR} Processed element
 */
export function resolveContentProperties(element, contentProperty = "Content") {
  // Find text children
  const textChildren = element.children.filter((c) => c.kind === "Text");
  const elementChildren = element.children.filter((c) => c.kind === "Element");

  // If there's a single text child and no Content attribute, add it
  if (textChildren.length === 1) {
    const hasContentAttr = element.attributes.some((a) => a.property === contentProperty);
    if (!hasContentAttr) {
      element.attributes.push(
        createAttributeIR({
          property: contentProperty,
          owner: null,
          binding: null,
          value: textChildren[0].value,
          location: textChildren[0].location,
        })
      );
    }
  }

  // Recursively process children
  element.children = elementChildren.map((child) => resolveContentProperties(child, contentProperty));

  return element;
}
