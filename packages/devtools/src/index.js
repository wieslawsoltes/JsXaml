/**
 * Phase 12 - Devtools and Diagnostics
 * 
 * Provides:
 * - Devtools overlay showing logical/visual tree, DP values, bindings, and layout passes
 * - Profiler hooks to measure render and layout time; export to JSON for offline analysis
 * - Integration with browser devtools
 */

// ============================================================================
// Profiler
// ============================================================================

/**
 * Performance measurement entry
 * @typedef {Object} ProfileEntry
 * @property {string} type - Entry type (render, layout, binding, etc.)
 * @property {string} name - Name of the operation
 * @property {number} startTime - Start timestamp (performance.now())
 * @property {number} duration - Duration in milliseconds
 * @property {Object} [metadata] - Additional metadata
 */

/**
 * Profiler configuration
 * @typedef {Object} ProfilerConfig
 * @property {boolean} [enabled=false] - Whether profiling is enabled
 * @property {number} [maxEntries=1000] - Maximum entries to keep
 * @property {boolean} [includeStackTraces=false] - Include stack traces
 * @property {string[]} [filter] - Filter by entry types
 */

/**
 * Performance profiler for measuring render, layout, and binding times
 */
export class Profiler {
  /** @type {ProfileEntry[]} */
  #entries = [];

  /** @type {ProfilerConfig} */
  #config = {
    enabled: false,
    maxEntries: 1000,
    includeStackTraces: false,
    filter: null,
  };

  /** @type {Map<string, number>} */
  #activeMarks = new Map();

  /** @type {Set<function(ProfileEntry): void>} */
  #listeners = new Set();

  /**
   * Configure the profiler
   * @param {ProfilerConfig} config
   */
  configure(config) {
    this.#config = { ...this.#config, ...config };
  }

  /**
   * Enable profiling
   */
  enable() {
    this.#config.enabled = true;
  }

  /**
   * Disable profiling
   */
  disable() {
    this.#config.enabled = false;
  }

  /**
   * Check if profiling is enabled
   * @returns {boolean}
   */
  get isEnabled() {
    return this.#config.enabled;
  }

  /**
   * Start a performance mark
   * @param {string} name - Mark name
   * @param {string} [type="custom"] - Entry type
   * @returns {string} Mark ID
   */
  mark(name, type = "custom") {
    if (!this.#config.enabled) return null;
    
    const id = `${type}:${name}:${Date.now()}`;
    this.#activeMarks.set(id, performance.now());
    return id;
  }

  /**
   * End a performance mark and record the entry
   * @param {string} markId - Mark ID from mark()
   * @param {Object} [metadata] - Additional metadata
   * @returns {ProfileEntry|null}
   */
  measure(markId, metadata = {}) {
    if (!this.#config.enabled || !markId) return null;
    
    const startTime = this.#activeMarks.get(markId);
    if (startTime === undefined) return null;
    
    this.#activeMarks.delete(markId);
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    const [type, name] = markId.split(":");
    
    const entry = {
      type,
      name,
      startTime,
      duration,
      metadata,
    };

    if (this.#config.includeStackTraces) {
      entry.stack = new Error().stack;
    }

    this.#addEntry(entry);
    return entry;
  }

  /**
   * Record a complete entry
   * @param {string} type
   * @param {string} name
   * @param {number} duration
   * @param {Object} [metadata]
   */
  record(type, name, duration, metadata = {}) {
    if (!this.#config.enabled) return;
    
    const entry = {
      type,
      name,
      startTime: performance.now() - duration,
      duration,
      metadata,
    };

    this.#addEntry(entry);
  }

  /**
   * Time an async function
   * @template T
   * @param {string} name
   * @param {string} type
   * @param {function(): Promise<T>} fn
   * @returns {Promise<T>}
   */
  async timeAsync(name, type, fn) {
    const markId = this.mark(name, type);
    try {
      return await fn();
    } finally {
      this.measure(markId);
    }
  }

  /**
   * Time a sync function
   * @template T
   * @param {string} name
   * @param {string} type
   * @param {function(): T} fn
   * @returns {T}
   */
  time(name, type, fn) {
    const markId = this.mark(name, type);
    try {
      return fn();
    } finally {
      this.measure(markId);
    }
  }

  /**
   * Add an entry to the log
   * @param {ProfileEntry} entry
   */
  #addEntry(entry) {
    // Check filter
    if (this.#config.filter && !this.#config.filter.includes(entry.type)) {
      return;
    }

    this.#entries.push(entry);

    // Trim if over max
    if (this.#entries.length > this.#config.maxEntries) {
      this.#entries.shift();
    }

    // Notify listeners
    for (const listener of this.#listeners) {
      try {
        listener(entry);
      } catch (e) {
        console.error("Profiler listener error:", e);
      }
    }
  }

  /**
   * Get all entries
   * @param {string} [type] - Filter by type
   * @returns {ProfileEntry[]}
   */
  getEntries(type) {
    if (type) {
      return this.#entries.filter(e => e.type === type);
    }
    return [...this.#entries];
  }

  /**
   * Get statistics for entries
   * @param {string} [type] - Filter by type
   * @returns {{ count: number, total: number, avg: number, min: number, max: number }}
   */
  getStats(type) {
    const entries = type ? this.#entries.filter(e => e.type === type) : this.#entries;
    
    if (entries.length === 0) {
      return { count: 0, total: 0, avg: 0, min: 0, max: 0 };
    }

    const durations = entries.map(e => e.duration);
    const total = durations.reduce((a, b) => a + b, 0);

    return {
      count: entries.length,
      total,
      avg: total / entries.length,
      min: Math.min(...durations),
      max: Math.max(...durations),
    };
  }

  /**
   * Clear all entries
   */
  clear() {
    this.#entries = [];
    this.#activeMarks.clear();
  }

  /**
   * Subscribe to new entries
   * @param {function(ProfileEntry): void} listener
   * @returns {function(): void} Unsubscribe function
   */
  subscribe(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /**
   * Export entries to JSON
   * @returns {string}
   */
  exportJSON() {
    return JSON.stringify({
      timestamp: new Date().toISOString(),
      config: this.#config,
      stats: {
        render: this.getStats("render"),
        layout: this.getStats("layout"),
        binding: this.getStats("binding"),
        all: this.getStats(),
      },
      entries: this.#entries,
    }, null, 2);
  }

  /**
   * Import entries from JSON
   * @param {string} json
   */
  importJSON(json) {
    const data = JSON.parse(json);
    if (data.entries) {
      this.#entries = data.entries;
    }
  }
}

/**
 * Global profiler instance
 */
export const profiler = new Profiler();

// ============================================================================
// Tree Inspector
// ============================================================================

/**
 * Tree node representation for devtools
 * @typedef {Object} TreeNode
 * @property {string} id - Unique identifier
 * @property {string} type - Node type (element type name)
 * @property {string} [name] - Element name if set
 * @property {Object} properties - Dependency property values
 * @property {Object} bindings - Active bindings
 * @property {TreeNode[]} children - Child nodes
 * @property {Object} [layout] - Layout information
 */

/**
 * Inspector for examining visual and logical trees
 */
export class TreeInspector {
  /**
   * Convert a framework element to a tree node
   * @param {Object} element - FrameworkElement
   * @param {Object} [options]
   * @param {boolean} [options.includeLayout=true]
   * @param {boolean} [options.includeBindings=true]
   * @param {number} [options.maxDepth=Infinity]
   * @returns {TreeNode}
   */
  inspectElement(element, options = {}) {
    const {
      includeLayout = true,
      includeBindings = true,
      maxDepth = Infinity,
    } = options;

    return this.#buildNode(element, 0, maxDepth, includeLayout, includeBindings);
  }

  /**
   * Build a tree node recursively
   * @param {Object} element
   * @param {number} depth
   * @param {number} maxDepth
   * @param {boolean} includeLayout
   * @param {boolean} includeBindings
   * @returns {TreeNode}
   */
  #buildNode(element, depth, maxDepth, includeLayout, includeBindings) {
    const node = {
      id: element.id || `element-${Math.random().toString(36).slice(2)}`,
      type: element.constructor?.name || "Unknown",
      name: element.name || null,
      properties: this.#getProperties(element),
      bindings: includeBindings ? this.#getBindings(element) : {},
      children: [],
    };

    if (includeLayout) {
      node.layout = this.#getLayoutInfo(element);
    }

    // Add children if under max depth
    if (depth < maxDepth) {
      const children = element.logicalChildren || element.visualChildren || [];
      for (const child of children) {
        node.children.push(
          this.#buildNode(child, depth + 1, maxDepth, includeLayout, includeBindings)
        );
      }
    }

    return node;
  }

  /**
   * Get dependency property values
   * @param {Object} element
   * @returns {Object}
   */
  #getProperties(element) {
    const props = {};
    
    // Try to get DP values if available
    if (typeof element.getValue === "function") {
      // Common properties to inspect
      const commonProps = [
        "Width", "Height", "MinWidth", "MinHeight", "MaxWidth", "MaxHeight",
        "Margin", "Padding", "HorizontalAlignment", "VerticalAlignment",
        "Background", "Foreground", "BorderBrush", "BorderThickness",
        "FontSize", "FontFamily", "FontWeight",
        "Content", "Text", "ItemsSource",
        "IsEnabled", "IsVisible", "Opacity",
        "DataContext", "Tag", "Name",
      ];

      for (const propName of commonProps) {
        try {
          // Try to find the property on the element's constructor
          const dp = element.constructor?.[`${propName}Property`];
          if (dp) {
            const value = element.getValue(dp);
            if (value !== undefined && value !== null) {
              props[propName] = this.#serializeValue(value);
            }
          }
        } catch {
          // Skip if property doesn't exist
        }
      }
    }

    // Also include direct properties
    const directProps = ["name", "classes", "tag"];
    for (const prop of directProps) {
      if (element[prop] !== undefined && element[prop] !== null) {
        props[prop] = this.#serializeValue(element[prop]);
      }
    }

    return props;
  }

  /**
   * Get binding information
   * @param {Object} element
   * @returns {Object}
   */
  #getBindings(element) {
    const bindings = {};
    
    // Check if element has binding expressions
    if (element._bindings) {
      for (const [propName, binding] of Object.entries(element._bindings)) {
        bindings[propName] = {
          path: binding.path?.toString() || "unknown",
          mode: binding.mode || "OneWay",
          source: binding.source ? "custom" : "DataContext",
          hasError: !!binding.error,
          error: binding.error?.message,
        };
      }
    }

    return bindings;
  }

  /**
   * Get layout information
   * @param {Object} element
   * @returns {Object}
   */
  #getLayoutInfo(element) {
    return {
      desiredSize: element.desiredSize || null,
      renderSize: element.renderSize || null,
      actualWidth: element.actualWidth ?? null,
      actualHeight: element.actualHeight ?? null,
      margin: element.margin || null,
      padding: element.padding || null,
    };
  }

  /**
   * Serialize a value for display
   * @param {*} value
   * @returns {*}
   */
  #serializeValue(value) {
    if (value === null || value === undefined) {
      return value;
    }
    
    if (typeof value === "function") {
      return "[Function]";
    }
    
    if (value instanceof Array) {
      return `[Array(${value.length})]`;
    }
    
    if (typeof value === "object") {
      if (value.constructor?.name && value.constructor.name !== "Object") {
        return `[${value.constructor.name}]`;
      }
      return value;
    }
    
    return value;
  }

  /**
   * Find element by ID in tree
   * @param {Object} root - Root element
   * @param {string} id - Element ID to find
   * @returns {Object|null}
   */
  findById(root, id) {
    if (root.id === id) return root;
    
    const children = root.logicalChildren || root.visualChildren || [];
    for (const child of children) {
      const found = this.findById(child, id);
      if (found) return found;
    }
    
    return null;
  }

  /**
   * Find elements by type
   * @param {Object} root - Root element
   * @param {string} typeName - Type name to find
   * @returns {Object[]}
   */
  findByType(root, typeName) {
    const results = [];
    
    const search = (element) => {
      if (element.constructor?.name === typeName) {
        results.push(element);
      }
      
      const children = element.logicalChildren || element.visualChildren || [];
      for (const child of children) {
        search(child);
      }
    };
    
    search(root);
    return results;
  }

  /**
   * Find element by name
   * @param {Object} root - Root element
   * @param {string} name - Element name
   * @returns {Object|null}
   */
  findByName(root, name) {
    if (root.name === name) return root;
    
    const children = root.logicalChildren || root.visualChildren || [];
    for (const child of children) {
      const found = this.findByName(child, name);
      if (found) return found;
    }
    
    return null;
  }
}

export const treeInspector = new TreeInspector();

// ============================================================================
// Binding Diagnostics
// ============================================================================

/**
 * Binding diagnostic entry
 * @typedef {Object} BindingDiagnostic
 * @property {string} severity - "error" | "warning" | "info"
 * @property {string} message - Diagnostic message
 * @property {string} path - Binding path
 * @property {string} elementType - Element type
 * @property {string} [elementName] - Element name if set
 * @property {string} propertyName - Target property
 * @property {number} timestamp - When the issue occurred
 */

/**
 * Diagnostics collector for binding errors
 */
export class BindingDiagnostics {
  /** @type {BindingDiagnostic[]} */
  #diagnostics = [];

  /** @type {number} */
  #maxDiagnostics = 100;

  /** @type {Set<function(BindingDiagnostic): void>} */
  #listeners = new Set();

  /** @type {boolean} */
  #enabled = false;

  /**
   * Enable diagnostics collection
   */
  enable() {
    this.#enabled = true;
  }

  /**
   * Disable diagnostics collection
   */
  disable() {
    this.#enabled = false;
  }

  /**
   * Check if enabled
   * @returns {boolean}
   */
  get isEnabled() {
    return this.#enabled;
  }

  /**
   * Report a binding error
   * @param {Object} options
   * @param {string} options.path
   * @param {string} options.message
   * @param {Object} [options.element]
   * @param {string} [options.propertyName]
   */
  reportError(options) {
    this.#addDiagnostic("error", options);
  }

  /**
   * Report a binding warning
   * @param {Object} options
   */
  reportWarning(options) {
    this.#addDiagnostic("warning", options);
  }

  /**
   * Report binding info
   * @param {Object} options
   */
  reportInfo(options) {
    this.#addDiagnostic("info", options);
  }

  /**
   * Add a diagnostic entry
   * @param {string} severity
   * @param {Object} options
   */
  #addDiagnostic(severity, options) {
    if (!this.#enabled) return;

    const diagnostic = {
      severity,
      message: options.message,
      path: options.path || "unknown",
      elementType: options.element?.constructor?.name || "Unknown",
      elementName: options.element?.name || null,
      propertyName: options.propertyName || "unknown",
      timestamp: Date.now(),
    };

    this.#diagnostics.push(diagnostic);

    // Trim if over max
    if (this.#diagnostics.length > this.#maxDiagnostics) {
      this.#diagnostics.shift();
    }

    // Notify listeners
    for (const listener of this.#listeners) {
      try {
        listener(diagnostic);
      } catch (e) {
        console.error("BindingDiagnostics listener error:", e);
      }
    }
  }

  /**
   * Get all diagnostics
   * @param {string} [severity] - Filter by severity
   * @returns {BindingDiagnostic[]}
   */
  getDiagnostics(severity) {
    if (severity) {
      return this.#diagnostics.filter(d => d.severity === severity);
    }
    return [...this.#diagnostics];
  }

  /**
   * Get error count
   * @returns {number}
   */
  get errorCount() {
    return this.#diagnostics.filter(d => d.severity === "error").length;
  }

  /**
   * Get warning count
   * @returns {number}
   */
  get warningCount() {
    return this.#diagnostics.filter(d => d.severity === "warning").length;
  }

  /**
   * Clear all diagnostics
   */
  clear() {
    this.#diagnostics = [];
  }

  /**
   * Subscribe to new diagnostics
   * @param {function(BindingDiagnostic): void} listener
   * @returns {function(): void}
   */
  subscribe(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
}

export const bindingDiagnostics = new BindingDiagnostics();

// ============================================================================
// Layout Pass Tracker
// ============================================================================

/**
 * Layout pass information
 * @typedef {Object} LayoutPassInfo
 * @property {number} passNumber - Sequential pass number
 * @property {string} type - "measure" | "arrange"
 * @property {number} elementCount - Number of elements processed
 * @property {number} duration - Duration in ms
 * @property {number} timestamp - When the pass occurred
 * @property {string[]} invalidatedElements - Elements that triggered the pass
 */

/**
 * Tracks layout passes for debugging
 */
export class LayoutPassTracker {
  /** @type {LayoutPassInfo[]} */
  #passes = [];

  /** @type {number} */
  #passCounter = 0;

  /** @type {number} */
  #maxPasses = 100;

  /** @type {boolean} */
  #enabled = false;

  /** @type {Set<function(LayoutPassInfo): void>} */
  #listeners = new Set();

  /**
   * Enable tracking
   */
  enable() {
    this.#enabled = true;
  }

  /**
   * Disable tracking
   */
  disable() {
    this.#enabled = false;
  }

  /**
   * Check if enabled
   * @returns {boolean}
   */
  get isEnabled() {
    return this.#enabled;
  }

  /**
   * Record a measure pass
   * @param {Object} options
   * @param {number} options.elementCount
   * @param {number} options.duration
   * @param {string[]} [options.invalidatedElements]
   */
  recordMeasure(options) {
    this.#recordPass("measure", options);
  }

  /**
   * Record an arrange pass
   * @param {Object} options
   */
  recordArrange(options) {
    this.#recordPass("arrange", options);
  }

  /**
   * Record a layout pass
   * @param {string} type
   * @param {Object} options
   */
  #recordPass(type, options) {
    if (!this.#enabled) return;

    const pass = {
      passNumber: ++this.#passCounter,
      type,
      elementCount: options.elementCount || 0,
      duration: options.duration || 0,
      timestamp: Date.now(),
      invalidatedElements: options.invalidatedElements || [],
    };

    this.#passes.push(pass);

    // Trim if over max
    if (this.#passes.length > this.#maxPasses) {
      this.#passes.shift();
    }

    // Notify listeners
    for (const listener of this.#listeners) {
      try {
        listener(pass);
      } catch (e) {
        console.error("LayoutPassTracker listener error:", e);
      }
    }
  }

  /**
   * Get all passes
   * @param {string} [type] - Filter by type
   * @returns {LayoutPassInfo[]}
   */
  getPasses(type) {
    if (type) {
      return this.#passes.filter(p => p.type === type);
    }
    return [...this.#passes];
  }

  /**
   * Get statistics
   * @returns {Object}
   */
  getStats() {
    const measurePasses = this.#passes.filter(p => p.type === "measure");
    const arrangePasses = this.#passes.filter(p => p.type === "arrange");

    const calcStats = (passes) => {
      if (passes.length === 0) {
        return { count: 0, totalDuration: 0, avgDuration: 0, totalElements: 0 };
      }
      const totalDuration = passes.reduce((a, p) => a + p.duration, 0);
      const totalElements = passes.reduce((a, p) => a + p.elementCount, 0);
      return {
        count: passes.length,
        totalDuration,
        avgDuration: totalDuration / passes.length,
        totalElements,
      };
    };

    return {
      measure: calcStats(measurePasses),
      arrange: calcStats(arrangePasses),
      total: calcStats(this.#passes),
    };
  }

  /**
   * Clear all passes
   */
  clear() {
    this.#passes = [];
  }

  /**
   * Subscribe to new passes
   * @param {function(LayoutPassInfo): void} listener
   * @returns {function(): void}
   */
  subscribe(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
}

export const layoutPassTracker = new LayoutPassTracker();

// ============================================================================
// Devtools Overlay
// ============================================================================

/**
 * Overlay panel types
 * @typedef {"tree" | "properties" | "bindings" | "profiler" | "layout"} OverlayPanel
 */

/**
 * Devtools overlay configuration
 * @typedef {Object} OverlayConfig
 * @property {string} [position="right"] - "left" | "right" | "bottom"
 * @property {number} [width=350] - Overlay width
 * @property {number} [height=400] - Overlay height (for bottom position)
 * @property {boolean} [startCollapsed=false] - Start in collapsed state
 * @property {string} [theme="dark"] - "dark" | "light"
 */

/**
 * Devtools overlay UI
 */
export class DevtoolsOverlay {
  /** @type {HTMLElement|null} */
  #container = null;

  /** @type {HTMLElement|null} */
  #contentArea = null;

  /** @type {OverlayConfig} */
  #config = {
    position: "right",
    width: 350,
    height: 400,
    startCollapsed: false,
    theme: "dark",
  };

  /** @type {OverlayPanel} */
  #activePanel = "tree";

  /** @type {Object|null} */
  #selectedElement = null;

  /** @type {Object|null} */
  #rootElement = null;

  /** @type {boolean} */
  #isVisible = false;

  /** @type {Map<string, HTMLElement>} */
  #panels = new Map();

  /** @type {function[]} */
  #cleanupFunctions = [];

  /**
   * Initialize the overlay
   * @param {OverlayConfig} [config]
   */
  initialize(config = {}) {
    this.#config = { ...this.#config, ...config };
    this.#createOverlay();
    this.#setupKeyboardShortcuts();
  }

  /**
   * Create the overlay DOM structure
   */
  #createOverlay() {
    // Skip if no document (Node.js environment)
    if (typeof document === "undefined") return;

    // Create container
    this.#container = document.createElement("div");
    this.#container.id = "jsxaml-devtools";
    this.#container.innerHTML = this.#getOverlayHTML();
    
    // Apply styles
    this.#applyStyles();
    
    // Add to document
    document.body.appendChild(this.#container);
    
    // Get content area reference
    this.#contentArea = this.#container.querySelector(".devtools-content");
    
    // Setup panel buttons
    this.#setupPanelButtons();
    
    // Setup close button
    const closeBtn = this.#container.querySelector(".devtools-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => this.hide());
    }

    // Initial visibility
    if (this.#config.startCollapsed) {
      this.#container.style.display = "none";
    } else {
      this.#isVisible = true;
    }
  }

  /**
   * Get overlay HTML template
   * @returns {string}
   */
  #getOverlayHTML() {
    return `
      <div class="devtools-header">
        <span class="devtools-title">JsXaml DevTools</span>
        <div class="devtools-tabs">
          <button class="devtools-tab active" data-panel="tree">Tree</button>
          <button class="devtools-tab" data-panel="properties">Props</button>
          <button class="devtools-tab" data-panel="bindings">Bindings</button>
          <button class="devtools-tab" data-panel="profiler">Profiler</button>
          <button class="devtools-tab" data-panel="layout">Layout</button>
        </div>
        <button class="devtools-close">×</button>
      </div>
      <div class="devtools-content">
        <div class="devtools-panel" data-panel="tree"></div>
        <div class="devtools-panel" data-panel="properties" style="display:none"></div>
        <div class="devtools-panel" data-panel="bindings" style="display:none"></div>
        <div class="devtools-panel" data-panel="profiler" style="display:none"></div>
        <div class="devtools-panel" data-panel="layout" style="display:none"></div>
      </div>
      <div class="devtools-status">
        <span class="devtools-errors">0 errors</span>
        <span class="devtools-warnings">0 warnings</span>
      </div>
    `;
  }

  /**
   * Apply CSS styles
   */
  #applyStyles() {
    if (!this.#container) return;

    const isDark = this.#config.theme === "dark";
    const bgColor = isDark ? "#1e1e1e" : "#ffffff";
    const textColor = isDark ? "#d4d4d4" : "#333333";
    const borderColor = isDark ? "#3c3c3c" : "#e0e0e0";
    const headerBg = isDark ? "#2d2d2d" : "#f5f5f5";

    const positionStyles = this.#getPositionStyles();

    this.#container.style.cssText = `
      position: fixed;
      ${positionStyles}
      background: ${bgColor};
      color: ${textColor};
      border: 1px solid ${borderColor};
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 12px;
      z-index: 999999;
      display: flex;
      flex-direction: column;
      box-shadow: 0 2px 10px rgba(0,0,0,0.3);
    `;

    // Header styles
    const header = this.#container.querySelector(".devtools-header");
    if (header) {
      header.style.cssText = `
        display: flex;
        align-items: center;
        padding: 8px;
        background: ${headerBg};
        border-bottom: 1px solid ${borderColor};
        gap: 8px;
      `;
    }

    // Title styles
    const title = this.#container.querySelector(".devtools-title");
    if (title) {
      title.style.cssText = `
        font-weight: bold;
        margin-right: auto;
      `;
    }

    // Tabs styles
    const tabs = this.#container.querySelector(".devtools-tabs");
    if (tabs) {
      tabs.style.cssText = `
        display: flex;
        gap: 4px;
      `;
    }

    // Tab button styles
    const tabButtons = this.#container.querySelectorAll(".devtools-tab");
    tabButtons.forEach(btn => {
      btn.style.cssText = `
        padding: 4px 8px;
        border: none;
        background: transparent;
        color: ${textColor};
        cursor: pointer;
        border-radius: 3px;
        font-size: 11px;
      `;
    });

    // Close button styles
    const closeBtn = this.#container.querySelector(".devtools-close");
    if (closeBtn) {
      closeBtn.style.cssText = `
        padding: 4px 8px;
        border: none;
        background: transparent;
        color: ${textColor};
        cursor: pointer;
        font-size: 16px;
        line-height: 1;
      `;
    }

    // Content area styles
    if (this.#contentArea) {
      this.#contentArea.style.cssText = `
        flex: 1;
        overflow: auto;
        padding: 8px;
      `;
    }

    // Status bar styles
    const status = this.#container.querySelector(".devtools-status");
    if (status) {
      status.style.cssText = `
        display: flex;
        gap: 16px;
        padding: 4px 8px;
        background: ${headerBg};
        border-top: 1px solid ${borderColor};
        font-size: 11px;
      `;
    }

    // Panel styles
    const panels = this.#container.querySelectorAll(".devtools-panel");
    panels.forEach(panel => {
      panel.style.cssText = `
        height: 100%;
        overflow: auto;
      `;
      this.#panels.set(panel.dataset.panel, panel);
    });
  }

  /**
   * Get position-specific styles
   * @returns {string}
   */
  #getPositionStyles() {
    switch (this.#config.position) {
      case "left":
        return `top: 0; left: 0; bottom: 0; width: ${this.#config.width}px;`;
      case "bottom":
        return `bottom: 0; left: 0; right: 0; height: ${this.#config.height}px;`;
      case "right":
      default:
        return `top: 0; right: 0; bottom: 0; width: ${this.#config.width}px;`;
    }
  }

  /**
   * Setup panel button handlers
   */
  #setupPanelButtons() {
    if (!this.#container) return;

    const tabButtons = this.#container.querySelectorAll(".devtools-tab");
    tabButtons.forEach(btn => {
      btn.addEventListener("click", () => {
        this.showPanel(btn.dataset.panel);
        
        // Update active state
        tabButtons.forEach(b => {
          b.style.background = "transparent";
          b.style.fontWeight = "normal";
        });
        btn.style.background = "rgba(255,255,255,0.1)";
        btn.style.fontWeight = "bold";
      });
    });
  }

  /**
   * Setup keyboard shortcuts
   */
  #setupKeyboardShortcuts() {
    if (typeof document === "undefined") return;

    const handler = (e) => {
      // Ctrl+Shift+D to toggle devtools
      if (e.ctrlKey && e.shiftKey && e.key === "D") {
        e.preventDefault();
        this.toggle();
      }
    };
    
    document.addEventListener("keydown", handler);
    this.#cleanupFunctions.push(() => {
      document.removeEventListener("keydown", handler);
    });
  }

  /**
   * Show a specific panel
   * @param {OverlayPanel} panel
   */
  showPanel(panel) {
    this.#activePanel = panel;
    
    // Hide all panels
    this.#panels.forEach((el, name) => {
      el.style.display = name === panel ? "block" : "none";
    });
    
    // Render the panel content
    this.#renderPanel(panel);
  }

  /**
   * Render panel content
   * @param {OverlayPanel} panel
   */
  #renderPanel(panel) {
    const panelEl = this.#panels.get(panel);
    if (!panelEl) return;

    switch (panel) {
      case "tree":
        this.#renderTreePanel(panelEl);
        break;
      case "properties":
        this.#renderPropertiesPanel(panelEl);
        break;
      case "bindings":
        this.#renderBindingsPanel(panelEl);
        break;
      case "profiler":
        this.#renderProfilerPanel(panelEl);
        break;
      case "layout":
        this.#renderLayoutPanel(panelEl);
        break;
    }
  }

  /**
   * Render tree panel
   * @param {HTMLElement} panel
   */
  #renderTreePanel(panel) {
    if (!this.#rootElement) {
      panel.innerHTML = '<div style="color: #888; padding: 16px;">No root element attached</div>';
      return;
    }

    const tree = treeInspector.inspectElement(this.#rootElement, { maxDepth: 10 });
    panel.innerHTML = this.#renderTreeNode(tree, 0);
    
    // Add click handlers for tree nodes
    panel.querySelectorAll(".tree-node").forEach(node => {
      node.addEventListener("click", (e) => {
        e.stopPropagation();
        const elementId = node.dataset.elementId;
        const element = treeInspector.findById(this.#rootElement, elementId);
        if (element) {
          this.selectElement(element);
        }
      });
    });
  }

  /**
   * Render a tree node
   * @param {TreeNode} node
   * @param {number} depth
   * @returns {string}
   */
  #renderTreeNode(node, depth) {
    const indent = depth * 16;
    const hasChildren = node.children && node.children.length > 0;
    const selected = this.#selectedElement?.id === node.id;
    
    const childrenHTML = hasChildren
      ? node.children.map(c => this.#renderTreeNode(c, depth + 1)).join("")
      : "";

    return `
      <div class="tree-node" data-element-id="${node.id}" style="
        padding: 2px 4px;
        padding-left: ${indent + 4}px;
        cursor: pointer;
        background: ${selected ? "rgba(0,120,215,0.3)" : "transparent"};
        border-radius: 2px;
      ">
        ${hasChildren ? "▼ " : "  "}
        <span style="color: #569cd6;">&lt;${node.type}</span>
        ${node.name ? `<span style="color: #9cdcfe;"> Name="${node.name}"</span>` : ""}
        <span style="color: #569cd6;">&gt;</span>
      </div>
      ${childrenHTML}
    `;
  }

  /**
   * Render properties panel
   * @param {HTMLElement} panel
   */
  #renderPropertiesPanel(panel) {
    if (!this.#selectedElement) {
      panel.innerHTML = '<div style="color: #888; padding: 16px;">Select an element to view properties</div>';
      return;
    }

    const node = treeInspector.inspectElement(this.#selectedElement, { maxDepth: 0 });
    
    let html = `<div style="padding: 8px;">
      <div style="font-weight: bold; margin-bottom: 8px;">${node.type}</div>
      <table style="width: 100%; border-collapse: collapse;">
    `;

    for (const [name, value] of Object.entries(node.properties)) {
      html += `
        <tr style="border-bottom: 1px solid #3c3c3c;">
          <td style="padding: 4px; color: #9cdcfe;">${name}</td>
          <td style="padding: 4px;">${this.#formatValue(value)}</td>
        </tr>
      `;
    }

    html += "</table></div>";
    panel.innerHTML = html;
  }

  /**
   * Render bindings panel
   * @param {HTMLElement} panel
   */
  #renderBindingsPanel(panel) {
    const diagnostics = bindingDiagnostics.getDiagnostics();
    
    if (diagnostics.length === 0) {
      panel.innerHTML = '<div style="color: #888; padding: 16px;">No binding diagnostics</div>';
      return;
    }

    let html = '<div style="padding: 8px;">';
    
    for (const diag of diagnostics.slice(-20).reverse()) {
      const color = diag.severity === "error" ? "#f44747" : 
                    diag.severity === "warning" ? "#cca700" : "#888";
      
      html += `
        <div style="margin-bottom: 8px; padding: 8px; background: rgba(255,255,255,0.05); border-radius: 4px; border-left: 3px solid ${color};">
          <div style="color: ${color}; font-weight: bold;">${diag.severity.toUpperCase()}</div>
          <div>${diag.message}</div>
          <div style="color: #888; font-size: 10px;">
            ${diag.elementType}${diag.elementName ? ` (${diag.elementName})` : ""} · ${diag.propertyName} · ${diag.path}
          </div>
        </div>
      `;
    }
    
    html += "</div>";
    panel.innerHTML = html;
  }

  /**
   * Render profiler panel
   * @param {HTMLElement} panel
   */
  #renderProfilerPanel(panel) {
    const stats = profiler.getStats();
    const entries = profiler.getEntries().slice(-20).reverse();

    let html = `
      <div style="padding: 8px;">
        <div style="display: flex; gap: 16px; margin-bottom: 16px;">
          <button id="profiler-toggle" style="padding: 4px 8px;">
            ${profiler.isEnabled ? "Stop" : "Start"}
          </button>
          <button id="profiler-clear" style="padding: 4px 8px;">Clear</button>
          <button id="profiler-export" style="padding: 4px 8px;">Export</button>
        </div>
        
        <div style="margin-bottom: 16px;">
          <div style="font-weight: bold; margin-bottom: 8px;">Statistics</div>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td>Total entries:</td>
              <td>${stats.count}</td>
            </tr>
            <tr>
              <td>Total time:</td>
              <td>${stats.total.toFixed(2)}ms</td>
            </tr>
            <tr>
              <td>Avg time:</td>
              <td>${stats.avg.toFixed(2)}ms</td>
            </tr>
          </table>
        </div>
        
        <div style="font-weight: bold; margin-bottom: 8px;">Recent Entries</div>
    `;

    for (const entry of entries) {
      const color = entry.type === "render" ? "#4ec9b0" :
                    entry.type === "layout" ? "#dcdcaa" : "#ce9178";
      
      html += `
        <div style="margin-bottom: 4px; padding: 4px; background: rgba(255,255,255,0.03); border-radius: 2px;">
          <span style="color: ${color};">[${entry.type}]</span>
          <span>${entry.name}</span>
          <span style="color: #888; float: right;">${entry.duration.toFixed(2)}ms</span>
        </div>
      `;
    }

    html += "</div>";
    panel.innerHTML = html;

    // Add button handlers
    panel.querySelector("#profiler-toggle")?.addEventListener("click", () => {
      if (profiler.isEnabled) {
        profiler.disable();
      } else {
        profiler.enable();
      }
      this.#renderProfilerPanel(panel);
    });

    panel.querySelector("#profiler-clear")?.addEventListener("click", () => {
      profiler.clear();
      this.#renderProfilerPanel(panel);
    });

    panel.querySelector("#profiler-export")?.addEventListener("click", () => {
      const json = profiler.exportJSON();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `jsxaml-profile-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  /**
   * Render layout panel
   * @param {HTMLElement} panel
   */
  #renderLayoutPanel(panel) {
    const stats = layoutPassTracker.getStats();
    const passes = layoutPassTracker.getPasses().slice(-20).reverse();

    let html = `
      <div style="padding: 8px;">
        <div style="display: flex; gap: 16px; margin-bottom: 16px;">
          <button id="layout-toggle" style="padding: 4px 8px;">
            ${layoutPassTracker.isEnabled ? "Stop" : "Start"}
          </button>
          <button id="layout-clear" style="padding: 4px 8px;">Clear</button>
        </div>
        
        <div style="margin-bottom: 16px;">
          <div style="font-weight: bold; margin-bottom: 8px;">Statistics</div>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td>Measure passes:</td>
              <td>${stats.measure.count}</td>
            </tr>
            <tr>
              <td>Arrange passes:</td>
              <td>${stats.arrange.count}</td>
            </tr>
            <tr>
              <td>Total time:</td>
              <td>${stats.total.totalDuration.toFixed(2)}ms</td>
            </tr>
          </table>
        </div>
        
        <div style="font-weight: bold; margin-bottom: 8px;">Recent Passes</div>
    `;

    for (const pass of passes) {
      const color = pass.type === "measure" ? "#4ec9b0" : "#dcdcaa";
      
      html += `
        <div style="margin-bottom: 4px; padding: 4px; background: rgba(255,255,255,0.03); border-radius: 2px;">
          <span style="color: ${color};">[${pass.type}]</span>
          <span>${pass.elementCount} elements</span>
          <span style="color: #888; float: right;">${pass.duration.toFixed(2)}ms</span>
        </div>
      `;
    }

    html += "</div>";
    panel.innerHTML = html;

    // Add button handlers
    panel.querySelector("#layout-toggle")?.addEventListener("click", () => {
      if (layoutPassTracker.isEnabled) {
        layoutPassTracker.disable();
      } else {
        layoutPassTracker.enable();
      }
      this.#renderLayoutPanel(panel);
    });

    panel.querySelector("#layout-clear")?.addEventListener("click", () => {
      layoutPassTracker.clear();
      this.#renderLayoutPanel(panel);
    });
  }

  /**
   * Format a value for display
   * @param {*} value
   * @returns {string}
   */
  #formatValue(value) {
    if (value === null) return '<span style="color: #569cd6;">null</span>';
    if (value === undefined) return '<span style="color: #569cd6;">undefined</span>';
    if (typeof value === "string") return `<span style="color: #ce9178;">"${value}"</span>`;
    if (typeof value === "number") return `<span style="color: #b5cea8;">${value}</span>`;
    if (typeof value === "boolean") return `<span style="color: #569cd6;">${value}</span>`;
    if (typeof value === "object") return `<span style="color: #888;">${JSON.stringify(value)}</span>`;
    return String(value);
  }

  /**
   * Select an element for inspection
   * @param {Object} element
   */
  selectElement(element) {
    this.#selectedElement = element;
    this.#renderPanel(this.#activePanel);
  }

  /**
   * Attach to a root element
   * @param {Object} root
   */
  attachToRoot(root) {
    this.#rootElement = root;
    this.#renderPanel(this.#activePanel);
  }

  /**
   * Update status bar
   */
  updateStatus() {
    const errorsEl = this.#container?.querySelector(".devtools-errors");
    const warningsEl = this.#container?.querySelector(".devtools-warnings");
    
    if (errorsEl) {
      const count = bindingDiagnostics.errorCount;
      errorsEl.textContent = `${count} error${count !== 1 ? "s" : ""}`;
      errorsEl.style.color = count > 0 ? "#f44747" : "#888";
    }
    
    if (warningsEl) {
      const count = bindingDiagnostics.warningCount;
      warningsEl.textContent = `${count} warning${count !== 1 ? "s" : ""}`;
      warningsEl.style.color = count > 0 ? "#cca700" : "#888";
    }
  }

  /**
   * Show the overlay
   */
  show() {
    if (this.#container) {
      this.#container.style.display = "flex";
      this.#isVisible = true;
      this.#renderPanel(this.#activePanel);
    }
  }

  /**
   * Hide the overlay
   */
  hide() {
    if (this.#container) {
      this.#container.style.display = "none";
      this.#isVisible = false;
    }
  }

  /**
   * Toggle visibility
   */
  toggle() {
    if (this.#isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  /**
   * Check if visible
   * @returns {boolean}
   */
  get isVisible() {
    return this.#isVisible;
  }

  /**
   * Destroy the overlay
   */
  destroy() {
    for (const cleanup of this.#cleanupFunctions) {
      cleanup();
    }
    this.#cleanupFunctions = [];
    
    if (this.#container) {
      this.#container.remove();
      this.#container = null;
    }
  }
}

export const devtoolsOverlay = new DevtoolsOverlay();

// ============================================================================
// Main Devtools API
// ============================================================================

/**
 * Devtools configuration
 * @typedef {Object} DevtoolsConfig
 * @property {boolean} [enableOverlay=true]
 * @property {boolean} [enableProfiler=false]
 * @property {boolean} [enableBindingDiagnostics=true]
 * @property {boolean} [enableLayoutTracking=false]
 * @property {OverlayConfig} [overlay]
 */

/**
 * Main devtools entry point
 */
export class Devtools {
  /** @type {boolean} */
  #initialized = false;

  /** @type {DevtoolsConfig} */
  #config = {
    enableOverlay: true,
    enableProfiler: false,
    enableBindingDiagnostics: true,
    enableLayoutTracking: false,
    overlay: {},
  };

  /**
   * Initialize devtools
   * @param {DevtoolsConfig} [config]
   */
  initialize(config = {}) {
    if (this.#initialized) return;
    
    this.#config = { ...this.#config, ...config };
    
    // Initialize overlay
    if (this.#config.enableOverlay) {
      devtoolsOverlay.initialize(this.#config.overlay);
    }
    
    // Enable profiler
    if (this.#config.enableProfiler) {
      profiler.enable();
    }
    
    // Enable binding diagnostics
    if (this.#config.enableBindingDiagnostics) {
      bindingDiagnostics.enable();
      
      // Update status on new diagnostics
      bindingDiagnostics.subscribe(() => {
        devtoolsOverlay.updateStatus();
      });
    }
    
    // Enable layout tracking
    if (this.#config.enableLayoutTracking) {
      layoutPassTracker.enable();
    }
    
    this.#initialized = true;
    
    // Expose to window for console access
    if (typeof window !== "undefined") {
      window.__JSXAML_DEVTOOLS__ = this;
    }
  }

  /**
   * Attach devtools to a root element
   * @param {Object} root - Root FrameworkElement
   */
  attach(root) {
    devtoolsOverlay.attachToRoot(root);
  }

  /**
   * Get the profiler instance
   * @returns {Profiler}
   */
  get profiler() {
    return profiler;
  }

  /**
   * Get the tree inspector
   * @returns {TreeInspector}
   */
  get treeInspector() {
    return treeInspector;
  }

  /**
   * Get binding diagnostics
   * @returns {BindingDiagnostics}
   */
  get bindingDiagnostics() {
    return bindingDiagnostics;
  }

  /**
   * Get layout pass tracker
   * @returns {LayoutPassTracker}
   */
  get layoutPassTracker() {
    return layoutPassTracker;
  }

  /**
   * Get the overlay
   * @returns {DevtoolsOverlay}
   */
  get overlay() {
    return devtoolsOverlay;
  }

  /**
   * Show the devtools overlay
   */
  show() {
    devtoolsOverlay.show();
  }

  /**
   * Hide the devtools overlay
   */
  hide() {
    devtoolsOverlay.hide();
  }

  /**
   * Toggle devtools overlay
   */
  toggle() {
    devtoolsOverlay.toggle();
  }

  /**
   * Export profiler data
   * @returns {string}
   */
  exportProfileData() {
    return profiler.exportJSON();
  }

  /**
   * Get diagnostics summary
   * @returns {Object}
   */
  getDiagnosticsSummary() {
    return {
      binding: {
        errors: bindingDiagnostics.errorCount,
        warnings: bindingDiagnostics.warningCount,
        diagnostics: bindingDiagnostics.getDiagnostics(),
      },
      layout: layoutPassTracker.getStats(),
      profiler: profiler.getStats(),
    };
  }

  /**
   * Destroy devtools
   */
  destroy() {
    devtoolsOverlay.destroy();
    profiler.clear();
    bindingDiagnostics.clear();
    layoutPassTracker.clear();
    this.#initialized = false;
    
    if (typeof window !== "undefined") {
      delete window.__JSXAML_DEVTOOLS__;
    }
  }
}

/**
 * Global devtools instance
 */
export const devtools = new Devtools();

/**
 * Attach devtools to a target (legacy API)
 * @param {Object} target - Root element
 * @param {DevtoolsConfig} [config]
 */
export function attachDevtools(target, config = {}) {
  devtools.initialize(config);
  devtools.attach(target);
  return devtools;
}
