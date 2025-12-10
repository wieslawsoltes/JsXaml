
/**
 * @fileoverview XAML parser that transforms XML source into an AST.
 *
 * This module provides the core parsing functionality for XAML documents.
 * It handles namespace resolution, line/column tracking for diagnostics,
 * and produces a structured AST suitable for further processing.
 *
 * @module parser
 */

import { SaxesParser } from "saxes";
import {
  createAttribute,
  createComment,
  createDocument,
  createElement,
  createNamespaceDeclaration,
  createText,
} from "./ast.js";

/**
 * Build an index of line start offsets for fast line number lookup.
 * @param {string} source - Source text
 * @returns {number[]} Array of character offsets where each line starts
 * @private
 */
function buildLineIndex(source) {
  const indices = [0];
  for (let i = 0; i < source.length; i += 1) {
    if (source[i] === "\n") {
      indices.push(i + 1);
    }
  }
  return indices;
}

/**
 * Convert a character offset to line/column location using binary search.
 * @param {number} offset - Character offset from start of source
 * @param {number[]} lineIndex - Array of line start offsets
 * @returns {import("./ast.js").SourceLocation} Location with line, column, and offset
 * @private
 */
function offsetToLocation(offset, lineIndex) {
  if (offset < 0) {
    return { line: 1, column: 1, offset: 0 };
  }

  let low = 0;
  let high = lineIndex.length - 1;

  // Binary search for the line containing this offset
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (lineIndex[mid] <= offset) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  const line = Math.max(0, high);
  const column = offset - lineIndex[line] + 1;
  return { line: line + 1, column, offset };
}

/**
 * Find the start of an XML tag by searching backwards for '<'.
 * @param {number} position - Current parser position
 * @param {string} source - Source text
 * @returns {number} Offset of the opening '<' character
 * @private
 */
function findTagStart(position, source) {
  let i = Math.max(0, position - 1);
  while (i > 0 && source[i] !== "<") {
    i -= 1;
  }
  return source[i] === "<" ? i : 0;
}

/**
 * Convert a saxes node to a QualifiedName structure.
 * @param {Object} node - Saxes tag or attribute node
 * @returns {import("./ast.js").QualifiedName} Qualified name with local, prefix, uri, and qualifiedName
 * @private
 */
function toName(node) {
  const prefix = node.prefix === "" ? null : node.prefix ?? null;
  const uri = node.uri === "" ? null : node.uri ?? null;
  return {
    local: node.local ?? node.name,
    prefix,
    uri,
    qualifiedName: node.name,
  };
}

/**
 * Convert a saxes attribute to an AttributeNode.
 * Handles attached property syntax (Owner.Property) by parsing as prefix.local.
 * @param {Object} attr - Saxes attribute object
 * @param {import("./ast.js").SourceLocation} location - Attribute location
 * @returns {import("./ast.js").AttributeNode} Attribute AST node
 * @private
 */
function toAttribute(attr, location) {
  let name = toName(attr);

  // Handle attached property syntax Owner.Property when no namespace prefix was parsed.
  // For example: Grid.Row="1" becomes prefix="Grid", local="Row"
  if (!name.prefix && !attr.prefix && name.qualifiedName.includes(".")) {
    const [owner, prop] = name.qualifiedName.split(".");
    name = { ...name, prefix: owner, local: prop };
  }

  return createAttribute({ name, value: attr.value, location });
}

/**
 * Locate an attribute in the source text and calculate its position.
 * @param {string} source - Source text
 * @param {Object} ctx - Open tag context with search state
 * @param {Object} attr - Saxes attribute object
 * @param {number[]} lineIndex - Line index for location calculation
 * @returns {{ location: import("./ast.js").SourceLocation, nextIndex: number }}
 * @private
 */
function locateAttribute(source, ctx, attr, lineIndex) {
  const start = source.indexOf(attr.name, ctx.attrSearchIndex);

  if (start === -1) {
    return {
      location: ctx.location,
      nextIndex: ctx.attrSearchIndex,
    };
  }

  let nextIndex = start + attr.name.length;
  const length = source.length;

  // Skip whitespace after attribute name
  while (nextIndex < length && /\s/u.test(source[nextIndex])) {
    nextIndex += 1;
  }

  // Skip past the attribute value
  if (source[nextIndex] === "=") {
    nextIndex += 1;
    // Skip whitespace after equals sign
    while (nextIndex < length && /\s/u.test(source[nextIndex])) {
      nextIndex += 1;
    }

    const quote = source[nextIndex];
    if (quote === '"' || quote === "'") {
      const closing = source.indexOf(quote, nextIndex + 1);
      if (closing !== -1) {
        nextIndex = closing + 1;
      }
    } else {
      // Unquoted attribute value (rare in XAML)
      while (nextIndex < length && !/\s|>/u.test(source[nextIndex])) {
        nextIndex += 1;
      }
    }
  }

  return {
    location: offsetToLocation(start, lineIndex),
    nextIndex,
  };
}

/**
 * Build the list of AttributeNodes for an element, preserving source order.
 * @param {Object} tag - Saxes tag object
 * @param {Object} ctx - Open tag context with attribute order
 * @param {number[]} lineIndex - Line index for location calculation
 * @returns {import("./ast.js").AttributeNode[]} Array of attribute nodes
 * @private
 */
function buildAttributes(tag, ctx, lineIndex) {
  const attributes = [];
  const seen = new Set();

  // First, add attributes in their source order (recorded during parsing)
  for (const [name, location] of ctx.attributeOrder) {
    const attr = tag.attributes[name];
    if (attr) {
      attributes.push(toAttribute(attr, location));
      seen.add(name);
    }
  }

  // Then add any remaining attributes (shouldn't normally happen)
  for (const [name, attr] of Object.entries(tag.attributes)) {
    if (!seen.has(name)) {
      attributes.push(toAttribute(attr, ctx.location));
    }
  }

  return attributes;
}

/**
 * Create an ElementNode from a saxes tag.
 * @param {Object} tag - Saxes tag object
 * @param {Object} ctx - Open tag context
 * @param {number[]} lineIndex - Line index for location calculation
 * @returns {import("./ast.js").ElementNode} Element AST node
 * @private
 */
function createElementNode(tag, ctx, lineIndex) {
  // Collect namespace declarations from this element
  const namespaceDecls = [];
  for (const [prefix, uri] of Object.entries(tag.ns ?? {})) {
    const decl = createNamespaceDeclaration({
      prefix,
      uri,
      location: ctx.location,
    });
    namespaceDecls.push(decl);
  }

  const attributes = buildAttributes(tag, ctx, lineIndex);

  return createElement({
    name: toName(tag),
    namespaces: namespaceDecls,
    attributes,
    children: [],
    selfClosing: tag.isSelfClosing,
    location: ctx.location,
  });
}

/**
 * Parse XAML source into an AST Document.
 *
 * The parser uses saxes for XML parsing with namespace support. It tracks
 * line/column positions for all nodes to enable good error messages and
 * source map generation.
 *
 * @param {string} source - XAML source code
 * @returns {import("./ast.js").DocumentNode} Parsed document AST
 * @throws {TypeError} If source is not a string
 * @throws {Error} On XML syntax errors
 *
 * @example
 * const doc = parseXaml('<Button xmlns="urn:controls" Content="Hello"/>');
 * console.log(doc.children[0].name.local); // "Button"
 *
 * @example
 * // With namespaces
 * const doc = parseXaml(`
 *   <Grid xmlns="urn:controls" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml">
 *     <Button x:Name="MyButton" Content="Click"/>
 *   </Grid>
 * `);
 */
export function parseXaml(source) {
  if (typeof source !== "string") {
    throw new TypeError("parseXaml expects a string input");
  }

  const lineIndex = buildLineIndex(source);
  const document = createDocument();
  const elementStack = [];

  // Configure saxes with namespace support and position tracking
  const parser = new SaxesParser({ xmlns: true, position: true });

  // Context for tracking the current open tag being parsed
  let openTagContext = null;

  // Called when we start parsing an opening tag (before attributes)
  parser.on("opentagstart", (tag) => {
    const startOffset = findTagStart(parser.position, source);
    openTagContext = {
      startOffset,
      location: offsetToLocation(startOffset, lineIndex),
      attrSearchIndex: startOffset + 1 + tag.name.length,
      attributeOrder: [],
    };
  });

  // Called for each attribute (allows us to track source order)
  parser.on("attribute", (attr) => {
    if (!openTagContext) return;
    const { location, nextIndex } = locateAttribute(source, openTagContext, attr, lineIndex);
    openTagContext.attrSearchIndex = nextIndex;
    openTagContext.attributeOrder.push([attr.name, location]);
  });

  // Called when an opening tag is complete (all attributes parsed)
  parser.on("opentag", (tag) => {
    const startOffset = findTagStart(parser.position, source);
    const ctx =
      openTagContext ?? {
        startOffset,
        location: offsetToLocation(startOffset, lineIndex),
        attrSearchIndex: startOffset + 1 + tag.name.length,
        attributeOrder: [],
      };

    const node = createElementNode(tag, ctx, lineIndex);

    // Add to parent or document root
    if (elementStack.length === 0) {
      document.children.push(node);
    } else {
      elementStack[elementStack.length - 1].children.push(node);
    }

    // Push onto stack unless self-closing
    if (!tag.isSelfClosing) {
      elementStack.push(node);
    }

    openTagContext = null;
  });

  // Called when a closing tag is encountered
  // Note: saxes calls this for BOTH explicit closing tags (</Foo>) and self-closing tags (<Foo />)
  // We only pop for explicit closing tags since self-closing tags were never pushed
  parser.on("closetag", (tag) => {
    // Only pop from stack if this was NOT a self-closing tag
    // Self-closing tags are not pushed onto the stack in opentag handler
    if (!tag.isSelfClosing) {
      elementStack.pop();
    }
  });

  // Called for text content between elements
  parser.on("text", (text) => {
    // Skip whitespace-only text nodes (but preserve meaningful whitespace in actual content)
    if (text.trim() === "") return;

    const startOffset = parser.position - text.length;
    const location = offsetToLocation(startOffset, lineIndex);
    const textNode = createText({ value: text, location });

    const parent = elementStack[elementStack.length - 1];
    if (parent) {
      parent.children.push(textNode);
    } else {
      document.children.push(textNode);
    }
  });

  // Called for XML comments
  parser.on("comment", (comment) => {
    // Calculate comment start position (accounting for "<!--" and "-->")
    const startOffset = parser.position - comment.length - 7;
    const location = offsetToLocation(startOffset, lineIndex);
    const commentNode = createComment({ value: comment, location });

    const parent = elementStack[elementStack.length - 1];
    if (parent) {
      parent.children.push(commentNode);
    } else {
      document.children.push(commentNode);
    }
  });

  // Re-throw parser errors with location information
  parser.on("error", (err) => {
    throw err;
  });

  // Parse the source
  parser.write(source).close();

  return document;
}

/**
 * Parse XAML and return result with any errors (non-throwing variant).
 * @param {string} source - XAML source code
 * @returns {{ document: import("./ast.js").DocumentNode | null, error: Error | null }}
 */
export function tryParseXaml(source) {
  try {
    const document = parseXaml(source);
    return { document, error: null };
  } catch (error) {
    return { document: null, error };
  }
}
