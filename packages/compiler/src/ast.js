
/**
 * @fileoverview AST (Abstract Syntax Tree) node definitions for XAML parsing.
 *
 * This module defines the schema for representing parsed XAML documents as a tree
 * structure. Each node type corresponds to a XAML construct (elements, attributes,
 * text, comments, namespaces, and markup extensions).
 *
 * @module ast
 */

/**
 * Enumeration of all AST node types
 * @readonly
 * @enum {string}
 */
export const NODE_TYPES = Object.freeze({
  /** Root document node containing all top-level elements */
  Document: "Document",
  /** XML element node (e.g., <Button>, <Grid>) */
  Element: "Element",
  /** Attribute on an element (e.g., Content="Hello") */
  Attribute: "Attribute",
  /** Text content within an element */
  Text: "Text",
  /** XML comment (<!-- comment -->) */
  Comment: "Comment",
  /** Namespace declaration (xmlns:prefix="uri") */
  NamespaceDeclaration: "NamespaceDeclaration",
  /** Parsed markup extension (e.g., {Binding Path=Name}) */
  MarkupExtension: "MarkupExtension",
});

/**
 * Source location information for error reporting and source maps
 * @typedef {Object} SourceLocation
 * @property {number} line - 1-based line number
 * @property {number} column - 1-based column number
 * @property {number} offset - 0-based character offset from start of source
 */

/**
 * Qualified name with namespace information
 * @typedef {Object} QualifiedName
 * @property {string} local - Local name without prefix
 * @property {string|null} prefix - Namespace prefix (e.g., "x" in "x:Name")
 * @property {string|null} uri - Resolved namespace URI
 * @property {string} qualifiedName - Full name as written (e.g., "x:Name" or "Grid.Row")
 */

/**
 * Document AST node - root of the parsed tree
 * @typedef {Object} DocumentNode
 * @property {"Document"} type - Node type identifier
 * @property {Array<ElementNode|TextNode|CommentNode>} children - Top-level children
 */

/**
 * Element AST node - represents an XML element
 * @typedef {Object} ElementNode
 * @property {"Element"} type - Node type identifier
 * @property {QualifiedName} name - Element's qualified name
 * @property {NamespaceDeclarationNode[]} namespaces - Namespace declarations on this element
 * @property {AttributeNode[]} attributes - Element attributes
 * @property {Array<ElementNode|TextNode|CommentNode>} children - Child nodes
 * @property {boolean} selfClosing - Whether element uses self-closing syntax
 * @property {SourceLocation} location - Source location
 */

/**
 * Attribute AST node - represents an XML attribute
 * @typedef {Object} AttributeNode
 * @property {"Attribute"} type - Node type identifier
 * @property {QualifiedName} name - Attribute's qualified name
 * @property {string} value - Attribute value (may contain markup extension syntax)
 * @property {SourceLocation} location - Source location
 */

/**
 * Text AST node - represents text content
 * @typedef {Object} TextNode
 * @property {"Text"} type - Node type identifier
 * @property {string} value - Text content
 * @property {SourceLocation} location - Source location
 */

/**
 * Comment AST node - represents an XML comment
 * @typedef {Object} CommentNode
 * @property {"Comment"} type - Node type identifier
 * @property {string} value - Comment text (without delimiters)
 * @property {SourceLocation} location - Source location
 */

/**
 * Namespace declaration AST node
 * @typedef {Object} NamespaceDeclarationNode
 * @property {"NamespaceDeclaration"} type - Node type identifier
 * @property {string} prefix - Namespace prefix (empty string for default namespace)
 * @property {string} uri - Namespace URI
 * @property {SourceLocation} location - Source location
 */

/**
 * Markup extension AST node - represents a parsed markup extension
 * @typedef {Object} MarkupExtensionNode
 * @property {"MarkupExtension"} type - Node type identifier
 * @property {string} raw - Original markup extension string
 * @property {MarkupExtensionPart[]} parts - Parsed parts of the extension
 * @property {SourceLocation} location - Source location
 */

/**
 * A single part of a markup extension
 * @typedef {Object} MarkupExtensionPart
 * @property {string} name - Part name (e.g., "Path", "Mode")
 * @property {string|MarkupExtensionNode} value - Part value (string or nested extension)
 */

/**
 * Normalize location data to ensure consistent structure
 * @param {Object} loc - Raw location object
 * @param {number} loc.line - Line number
 * @param {number} loc.column - Column number
 * @param {number} loc.offset - Character offset
 * @returns {SourceLocation} Normalized location
 * @private
 */
function locationFrom({ line, column, offset }) {
  return {
    line: line ?? 1,
    column: column ?? 1,
    offset: offset ?? 0,
  };
}

/**
 * Create a Document AST node
 * @param {Array<ElementNode|TextNode|CommentNode>} [children=[]] - Top-level children
 * @returns {DocumentNode} Document node
 * @example
 * const doc = createDocument();
 * doc.children.push(createElement({ ... }));
 */
export function createDocument(children = []) {
  return {
    type: NODE_TYPES.Document,
    children,
  };
}

/**
 * Create an Element AST node
 * @param {Object} options - Element options
 * @param {QualifiedName} options.name - Element's qualified name
 * @param {NamespaceDeclarationNode[]} [options.namespaces=[]] - Namespace declarations
 * @param {AttributeNode[]} [options.attributes=[]] - Element attributes
 * @param {Array<ElementNode|TextNode|CommentNode>} [options.children=[]] - Child nodes
 * @param {boolean} [options.selfClosing=false] - Whether element is self-closing
 * @param {SourceLocation} options.location - Source location
 * @returns {ElementNode} Element node
 * @example
 * const button = createElement({
 *   name: { local: "Button", prefix: null, uri: "urn:controls", qualifiedName: "Button" },
 *   attributes: [createAttribute({ ... })],
 *   children: [],
 *   selfClosing: true,
 *   location: { line: 1, column: 1, offset: 0 }
 * });
 */
export function createElement({
  name,
  namespaces = [],
  attributes = [],
  children = [],
  selfClosing = false,
  location,
}) {
  return {
    type: NODE_TYPES.Element,
    name,
    namespaces,
    attributes,
    children,
    selfClosing,
    location: locationFrom(location),
  };
}

/**
 * Create an Attribute AST node
 * @param {Object} options - Attribute options
 * @param {QualifiedName} options.name - Attribute's qualified name
 * @param {string} options.value - Attribute value
 * @param {SourceLocation} options.location - Source location
 * @returns {AttributeNode} Attribute node
 * @example
 * const attr = createAttribute({
 *   name: { local: "Content", prefix: null, uri: null, qualifiedName: "Content" },
 *   value: "Click Me",
 *   location: { line: 1, column: 10, offset: 9 }
 * });
 */
export function createAttribute({ name, value, location }) {
  return {
    type: NODE_TYPES.Attribute,
    name,
    value,
    location: locationFrom(location),
  };
}

/**
 * Create a Text AST node
 * @param {Object} options - Text options
 * @param {string} options.value - Text content
 * @param {SourceLocation} options.location - Source location
 * @returns {TextNode} Text node
 * @example
 * const text = createText({
 *   value: "Hello World",
 *   location: { line: 2, column: 3, offset: 25 }
 * });
 */
export function createText({ value, location }) {
  return {
    type: NODE_TYPES.Text,
    value,
    location: locationFrom(location),
  };
}

/**
 * Create a Comment AST node
 * @param {Object} options - Comment options
 * @param {string} options.value - Comment text
 * @param {SourceLocation} options.location - Source location
 * @returns {CommentNode} Comment node
 * @example
 * const comment = createComment({
 *   value: " This is a comment ",
 *   location: { line: 1, column: 1, offset: 0 }
 * });
 */
export function createComment({ value, location }) {
  return {
    type: NODE_TYPES.Comment,
    value,
    location: locationFrom(location),
  };
}

/**
 * Create a NamespaceDeclaration AST node
 * @param {Object} options - Namespace declaration options
 * @param {string} options.prefix - Namespace prefix (empty string for default)
 * @param {string} options.uri - Namespace URI
 * @param {SourceLocation} options.location - Source location
 * @returns {NamespaceDeclarationNode} Namespace declaration node
 * @example
 * const ns = createNamespaceDeclaration({
 *   prefix: "x",
 *   uri: "http://schemas.microsoft.com/winfx/2006/xaml",
 *   location: { line: 1, column: 5, offset: 4 }
 * });
 */
export function createNamespaceDeclaration({ prefix, uri, location }) {
  return {
    type: NODE_TYPES.NamespaceDeclaration,
    prefix: prefix ?? "",
    uri,
    location: locationFrom(location),
  };
}

/**
 * Create a MarkupExtension AST node
 * @param {Object} options - Markup extension options
 * @param {string} options.raw - Original markup extension string
 * @param {MarkupExtensionPart[]} [options.parts=[]] - Parsed parts
 * @param {SourceLocation} options.location - Source location
 * @returns {MarkupExtensionNode} Markup extension node
 * @example
 * const binding = createMarkupExtension({
 *   raw: "{Binding Path=Name, Mode=TwoWay}",
 *   parts: [
 *     { name: "Path", value: "Name" },
 *     { name: "Mode", value: "TwoWay" }
 *   ],
 *   location: { line: 1, column: 10, offset: 9 }
 * });
 */
export function createMarkupExtension({ raw, parts = [], location }) {
  return {
    type: NODE_TYPES.MarkupExtension,
    raw,
    parts,
    location: locationFrom(location),
  };
}

/**
 * Check if a node is of a specific type
 * @param {Object} node - AST node to check
 * @param {string} type - Expected node type
 * @returns {boolean} True if node matches the type
 */
export function isNodeType(node, type) {
  return node?.type === type;
}

/**
 * Check if a node is an Element
 * @param {Object} node - AST node to check
 * @returns {node is ElementNode} True if node is an Element
 */
export function isElement(node) {
  return isNodeType(node, NODE_TYPES.Element);
}

/**
 * Check if a node is a Text node
 * @param {Object} node - AST node to check
 * @returns {node is TextNode} True if node is a Text node
 */
export function isText(node) {
  return isNodeType(node, NODE_TYPES.Text);
}

/**
 * Check if a node is a Comment
 * @param {Object} node - AST node to check
 * @returns {node is CommentNode} True if node is a Comment
 */
export function isComment(node) {
  return isNodeType(node, NODE_TYPES.Comment);
}

/**
 * Walk an AST tree depth-first, calling visitor for each node
 * @param {Object} node - Root node to start walking from
 * @param {function(Object, Object|null): boolean|void} visitor - Callback (node, parent) => shouldStop
 * @param {Object|null} [parent=null] - Parent node (internal use)
 * @returns {boolean} True if walking was stopped early
 * @example
 * walkAST(document, (node, parent) => {
 *   if (node.type === "Element") {
 *     console.log(node.name.local);
 *   }
 * });
 */
export function walkAST(node, visitor, parent = null) {
  if (visitor(node, parent) === true) {
    return true;
  }

  const children = node.children ?? node.attributes ?? [];
  for (const child of children) {
    if (walkAST(child, visitor, node)) {
      return true;
    }
  }

  return false;
}

/**
 * Find all nodes matching a predicate
 * @param {Object} root - Root node to search from
 * @param {function(Object): boolean} predicate - Function to test each node
 * @returns {Object[]} Array of matching nodes
 * @example
 * const buttons = findNodes(doc, n => n.type === "Element" && n.name.local === "Button");
 */
export function findNodes(root, predicate) {
  const results = [];
  walkAST(root, (node) => {
    if (predicate(node)) {
      results.push(node);
    }
  });
  return results;
}

/**
 * Find the first node matching a predicate
 * @param {Object} root - Root node to search from
 * @param {function(Object): boolean} predicate - Function to test each node
 * @returns {Object|null} First matching node or null
 */
export function findNode(root, predicate) {
  let result = null;
  walkAST(root, (node) => {
    if (predicate(node)) {
      result = node;
      return true; // Stop walking
    }
  });
  return result;
}

/**
 * Get all elements with a specific local name
 * @param {Object} root - Root node to search from
 * @param {string} localName - Local name to match
 * @returns {ElementNode[]} Matching elements
 */
export function getElementsByName(root, localName) {
  return findNodes(root, (node) => isElement(node) && node.name.local === localName);
}
