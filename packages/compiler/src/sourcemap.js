
/**
 * @fileoverview Source Map Generator - maps generated JS back to XAML source.
 *
 * This module generates source maps that allow debuggers and error reporters
 * to show the original XAML line/column when errors occur in generated code.
 *
 * Implements the Source Map v3 specification:
 * https://sourcemaps.info/spec.html
 *
 * @module sourcemap
 */

/**
 * Base64 VLQ encoding characters.
 * @type {string}
 */
const BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/**
 * Encode a number as a Base64 VLQ (Variable Length Quantity).
 *
 * VLQ encoding is used in source maps to compactly represent position deltas.
 * Each character represents 5 bits of data plus a continuation bit.
 *
 * @param {number} value - Number to encode (can be negative)
 * @returns {string} Base64 VLQ encoded string
 */
export function encodeVLQ(value) {
  let encoded = "";

  // Convert to unsigned with sign in LSB
  let vlq = value < 0 ? ((-value) << 1) | 1 : value << 1;

  do {
    // Take 5 bits
    let digit = vlq & 0x1f;
    vlq >>>= 5;

    // Set continuation bit if more digits follow
    if (vlq > 0) {
      digit |= 0x20;
    }

    encoded += BASE64_CHARS[digit];
  } while (vlq > 0);

  return encoded;
}

/**
 * Decode a Base64 VLQ string back to a number.
 *
 * @param {string} encoded - Base64 VLQ encoded string
 * @returns {{ value: number, rest: string }} Decoded value and remaining string
 */
export function decodeVLQ(encoded) {
  let value = 0;
  let shift = 0;
  let i = 0;

  do {
    const char = encoded[i];
    const digit = BASE64_CHARS.indexOf(char);
    if (digit === -1) {
      throw new Error(`Invalid Base64 VLQ character: ${char}`);
    }

    value |= (digit & 0x1f) << shift;
    shift += 5;
    i++;
  } while (i < encoded.length && (BASE64_CHARS.indexOf(encoded[i - 1]) & 0x20));

  // Convert from unsigned with sign in LSB
  const isNegative = value & 1;
  value >>>= 1;
  if (isNegative) {
    value = -value;
  }

  return { value, rest: encoded.slice(i) };
}

/**
 * @typedef {Object} SourceMapping
 * @property {number} generatedLine - 1-based line in generated code
 * @property {number} generatedColumn - 0-based column in generated code
 * @property {number} [sourceLine] - 1-based line in source file
 * @property {number} [sourceColumn] - 0-based column in source file
 * @property {number} [sourceIndex] - Index into sources array
 * @property {number} [nameIndex] - Index into names array
 */

/**
 * @typedef {Object} SourceMapData
 * @property {number} version - Source map version (always 3)
 * @property {string} file - Generated file name
 * @property {string} sourceRoot - Root path for source files
 * @property {string[]} sources - Array of source file names
 * @property {string[]} sourcesContent - Array of source file contents
 * @property {string[]} names - Array of symbol names
 * @property {string} mappings - VLQ-encoded mappings string
 */

/**
 * Source map generator for XAML to JavaScript compilation.
 *
 * Tracks mappings between generated JS positions and original XAML positions,
 * then serializes to the standard source map v3 format.
 *
 * @example
 * const generator = new SourceMapGenerator("output.js", "input.xaml");
 * generator.setSourceContent("input.xaml", xamlSource);
 * generator.addMapping({
 *   generatedLine: 5,
 *   generatedColumn: 0,
 *   sourceLine: 2,
 *   sourceColumn: 4
 * });
 * const map = generator.toJSON();
 */
export class SourceMapGenerator {
  /**
   * Create a new source map generator.
   *
   * @param {string} [file=""] - Name of the generated file
   * @param {string} [sourceRoot=""] - Root path for source files
   */
  constructor(file = "", sourceRoot = "") {
    /** @type {string} */
    this.file = file;

    /** @type {string} */
    this.sourceRoot = sourceRoot;

    /** @type {string[]} */
    this.sources = [];

    /** @type {Map<string, string>} */
    this.sourcesContent = new Map();

    /** @type {string[]} */
    this.names = [];

    /** @type {SourceMapping[]} */
    this.mappings = [];

    /** @type {Map<string, number>} */
    this._sourceIndices = new Map();

    /** @type {Map<string, number>} */
    this._nameIndices = new Map();
  }

  /**
   * Add a source file to the source map.
   *
   * @param {string} source - Source file path
   * @returns {number} Index of the source in the sources array
   */
  addSource(source) {
    if (this._sourceIndices.has(source)) {
      return this._sourceIndices.get(source);
    }

    const index = this.sources.length;
    this.sources.push(source);
    this._sourceIndices.set(source, index);
    return index;
  }

  /**
   * Set the content of a source file.
   *
   * @param {string} source - Source file path
   * @param {string} content - Source file content
   */
  setSourceContent(source, content) {
    this.addSource(source);
    this.sourcesContent.set(source, content);
  }

  /**
   * Add a name to the source map.
   *
   * @param {string} name - Symbol name
   * @returns {number} Index of the name in the names array
   */
  addName(name) {
    if (this._nameIndices.has(name)) {
      return this._nameIndices.get(name);
    }

    const index = this.names.length;
    this.names.push(name);
    this._nameIndices.set(name, index);
    return index;
  }

  /**
   * Add a mapping between generated and source positions.
   *
   * @param {Object} mapping - Mapping information
   * @param {number} mapping.generatedLine - 1-based line in generated code
   * @param {number} mapping.generatedColumn - 0-based column in generated code
   * @param {string} [mapping.source] - Source file path
   * @param {number} [mapping.sourceLine] - 1-based line in source
   * @param {number} [mapping.sourceColumn] - 0-based column in source
   * @param {string} [mapping.name] - Symbol name
   */
  addMapping(mapping) {
    const entry = {
      generatedLine: mapping.generatedLine,
      generatedColumn: mapping.generatedColumn,
    };

    if (mapping.source != null) {
      entry.sourceIndex = this.addSource(mapping.source);
      entry.sourceLine = mapping.sourceLine;
      entry.sourceColumn = mapping.sourceColumn;
    }

    if (mapping.name != null) {
      entry.nameIndex = this.addName(mapping.name);
    }

    this.mappings.push(entry);
  }

  /**
   * Encode all mappings to VLQ string.
   *
   * @returns {string} VLQ-encoded mappings
   * @private
   */
  _encodeMappings() {
    // Sort mappings by generated position
    const sorted = [...this.mappings].sort((a, b) => {
      if (a.generatedLine !== b.generatedLine) {
        return a.generatedLine - b.generatedLine;
      }
      return a.generatedColumn - b.generatedColumn;
    });

    if (sorted.length === 0) {
      return "";
    }

    const lines = [];
    let currentLine = 1;
    let previousGeneratedColumn = 0;
    let previousSourceIndex = 0;
    let previousSourceLine = 0;
    let previousSourceColumn = 0;
    let previousNameIndex = 0;

    let currentSegments = [];

    for (const mapping of sorted) {
      // Handle line changes
      while (currentLine < mapping.generatedLine) {
        lines.push(currentSegments.join(","));
        currentSegments = [];
        currentLine++;
        previousGeneratedColumn = 0;
      }

      let segment = "";

      // Generated column (relative to previous in same line)
      segment += encodeVLQ(mapping.generatedColumn - previousGeneratedColumn);
      previousGeneratedColumn = mapping.generatedColumn;

      // Source mapping fields (optional)
      if (mapping.sourceIndex != null) {
        // Source index
        segment += encodeVLQ(mapping.sourceIndex - previousSourceIndex);
        previousSourceIndex = mapping.sourceIndex;

        // Source line (relative, 0-based in VLQ)
        const sourceLine = (mapping.sourceLine ?? 1) - 1;
        segment += encodeVLQ(sourceLine - previousSourceLine);
        previousSourceLine = sourceLine;

        // Source column
        const sourceColumn = mapping.sourceColumn ?? 0;
        segment += encodeVLQ(sourceColumn - previousSourceColumn);
        previousSourceColumn = sourceColumn;

        // Name index (optional)
        if (mapping.nameIndex != null) {
          segment += encodeVLQ(mapping.nameIndex - previousNameIndex);
          previousNameIndex = mapping.nameIndex;
        }
      }

      currentSegments.push(segment);
    }

    // Push final line
    lines.push(currentSegments.join(","));

    return lines.join(";");
  }

  /**
   * Generate the source map as a JSON object.
   *
   * @returns {SourceMapData} Source map data
   */
  toJSON() {
    const sourcesContent = this.sources.map((source) => this.sourcesContent.get(source) ?? null);

    return {
      version: 3,
      file: this.file,
      sourceRoot: this.sourceRoot,
      sources: this.sources,
      sourcesContent,
      names: this.names,
      mappings: this._encodeMappings(),
    };
  }

  /**
   * Generate the source map as a JSON string.
   *
   * @returns {string} JSON-encoded source map
   */
  toString() {
    return JSON.stringify(this.toJSON());
  }

  /**
   * Generate an inline source map data URL.
   *
   * @returns {string} Data URL containing base64-encoded source map
   */
  toDataUrl() {
    const json = this.toString();
    const base64 = typeof btoa === "function" ? btoa(json) : Buffer.from(json).toString("base64");
    return `data:application/json;charset=utf-8;base64,${base64}`;
  }

  /**
   * Generate the source map comment to append to generated code.
   *
   * @param {boolean} [inline=false] - Use inline data URL instead of file reference
   * @param {string} [mapFile] - Source map file name (for external reference)
   * @returns {string} Source map comment
   */
  toComment(inline = false, mapFile) {
    if (inline) {
      return `//# sourceMappingURL=${this.toDataUrl()}`;
    }
    return `//# sourceMappingURL=${mapFile || this.file + ".map"}`;
  }
}

/**
 * Create source mappings from IR with location information.
 *
 * Walks the IR tree and extracts location data to build a source map
 * that maps generated JS positions to XAML source positions.
 *
 * @param {Object} ir - IR document node
 * @param {string} generatedCode - Generated JavaScript code
 * @param {string} sourceFile - XAML source file name
 * @param {string} sourceContent - XAML source content
 * @returns {SourceMapGenerator} Source map generator with mappings
 */
export function createSourceMapFromIR(ir, generatedCode, sourceFile, sourceContent) {
  const generator = new SourceMapGenerator(
    sourceFile.replace(/\.xaml$/i, ".js"),
    ""
  );

  generator.setSourceContent(sourceFile, sourceContent);

  // Parse generated code to find element positions
  const generatedLines = generatedCode.split("\n");

  // Build a map of type names to their source locations from IR
  const locationMap = new Map();

  /**
   * Walk IR and collect location info
   * @param {Object} node - IR node
   */
  function collectLocations(node) {
    if (!node) return;

    if (node.kind === "Element" && node.location) {
      // Store location keyed by type name and a unique counter
      const key = `${node.typeName}:${locationMap.size}`;
      locationMap.set(key, {
        typeName: node.typeName,
        location: node.location,
      });
    }

    // Process attributes
    if (node.attributes) {
      for (const attr of node.attributes) {
        if (attr.location) {
          const key = `attr:${attr.property}:${locationMap.size}`;
          locationMap.set(key, {
            property: attr.property,
            location: attr.location,
          });
        }
      }
    }

    // Recurse into children
    if (node.children) {
      for (const child of node.children) {
        collectLocations(child);
      }
    }
  }

  collectLocations(ir);

  // Scan generated code for type names and map them back
  const typeNamePattern = /typeName:\s*"([^"]+)"/g;
  const propertyPattern = /property:\s*"([^"]+)"/g;

  for (let lineIndex = 0; lineIndex < generatedLines.length; lineIndex++) {
    const line = generatedLines[lineIndex];
    const generatedLine = lineIndex + 1;

    // Find typeName references
    let match;
    typeNamePattern.lastIndex = 0;
    while ((match = typeNamePattern.exec(line)) !== null) {
      const typeName = match[1];

      // Find matching location in IR
      for (const [, data] of locationMap) {
        if (data.typeName === typeName && data.location) {
          generator.addMapping({
            generatedLine,
            generatedColumn: match.index,
            source: sourceFile,
            sourceLine: data.location.line || 1,
            sourceColumn: data.location.column ? data.location.column - 1 : 0,
            name: typeName,
          });
          break;
        }
      }
    }

    // Find property references
    propertyPattern.lastIndex = 0;
    while ((match = propertyPattern.exec(line)) !== null) {
      const property = match[1];

      // Find matching attribute location
      for (const [key, data] of locationMap) {
        if (key.startsWith("attr:") && data.property === property && data.location) {
          generator.addMapping({
            generatedLine,
            generatedColumn: match.index,
            source: sourceFile,
            sourceLine: data.location.line || 1,
            sourceColumn: data.location.column ? data.location.column - 1 : 0,
          });
          break;
        }
      }
    }
  }

  // Add mapping for the render function declaration
  generator.addMapping({
    generatedLine: 4, // Typically where render() starts
    generatedColumn: 0,
    source: sourceFile,
    sourceLine: 1,
    sourceColumn: 0,
    name: "render",
  });

  return generator;
}

/**
 * Append source map comment to generated code.
 *
 * @param {string} code - Generated code
 * @param {SourceMapGenerator} generator - Source map generator
 * @param {boolean} [inline=true] - Inline the source map
 * @returns {{ code: string, map: string }} Code with comment and map JSON
 */
export function appendSourceMap(code, generator, inline = true) {
  const comment = generator.toComment(inline);
  const map = generator.toString();

  return {
    code: code + "\n" + comment + "\n",
    map,
  };
}
