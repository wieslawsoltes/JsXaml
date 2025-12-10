
import { DependencyObject, DependencyProperty, ValuePrecedence } from "./dependency-property.js";

/**
 * Event routing strategies
 */
export const RoutingStrategy = {
  Direct: "Direct",
  Bubble: "Bubble",
  Tunnel: "Tunnel",
};

/**
 * @typedef {Object} RoutedEventArgs
 * @property {RoutedEvent} routedEvent
 * @property {Visual} source
 * @property {Visual} originalSource
 * @property {boolean} handled
 */

/**
 * Represents a routed event definition
 */
export class RoutedEvent {
  /** @type {string} */
  #name;
  /** @type {string} */
  #routingStrategy;
  /** @type {Function} */
  #ownerType;

  /**
   * @param {string} name
   * @param {string} routingStrategy
   * @param {Function} ownerType
   */
  constructor(name, routingStrategy, ownerType) {
    this.#name = name;
    this.#routingStrategy = routingStrategy;
    this.#ownerType = ownerType;
  }

  get name() {
    return this.#name;
  }
  get routingStrategy() {
    return this.#routingStrategy;
  }
  get ownerType() {
    return this.#ownerType;
  }

  /**
   * Register a routed event
   * @param {string} name
   * @param {string} routingStrategy
   * @param {Function} ownerType
   * @returns {RoutedEvent}
   */
  static register(name, routingStrategy, ownerType) {
    return new RoutedEvent(name, routingStrategy, ownerType);
  }
}

/**
 * Base class for visual elements in the visual tree
 */
export class Visual extends DependencyObject {
  /** @type {Visual|null} */
  #visualParent = null;

  /** @type {Visual[]} */
  #visualChildren = [];

  /** @type {Map<RoutedEvent, Set<function(RoutedEventArgs): void>>} */
  #eventHandlers = new Map();

  /** @type {HTMLElement|null} */
  #domElement = null;

  /** @type {string|null} */
  #name = null;

  /**
   * Get the visual parent
   * @returns {Visual|null}
   */
  get visualParent() {
    return this.#visualParent;
  }

  /**
   * Get a readonly copy of visual children
   * @returns {Visual[]}
   */
  get visualChildren() {
    return [...this.#visualChildren];
  }

  /**
   * Get the number of visual children
   * @returns {number}
   */
  get visualChildrenCount() {
    return this.#visualChildren.length;
  }

  /**
   * Get the DOM element associated with this visual
   * @returns {HTMLElement|null}
   */
  get domElement() {
    return this.#domElement;
  }

  /**
   * Set the DOM element
   * @param {HTMLElement|null} element
   */
  set domElement(element) {
    this.#domElement = element;
  }

  /**
   * Get or set the name
   * @returns {string|null}
   */
  get name() {
    return this.#name;
  }
  set name(value) {
    this.#name = value;
  }

  /**
   * Get a visual child at the specified index
   * @param {number} index
   * @returns {Visual}
   */
  getVisualChild(index) {
    if (index < 0 || index >= this.#visualChildren.length) {
      throw new RangeError(`Index ${index} out of range`);
    }
    return this.#visualChildren[index];
  }

  /**
   * Add a visual child
   * @param {Visual} child
   */
  addVisualChild(child) {
    if (child.#visualParent) {
      child.#visualParent.removeVisualChild(child);
    }
    this.#visualChildren.push(child);
    child.#visualParent = this;
    child.setInheritanceParent(this);
    this.onVisualChildrenChanged(child, "add");
  }

  /**
   * Insert a visual child at a specific index
   * @param {number} index
   * @param {Visual} child
   */
  insertVisualChild(index, child) {
    if (child.#visualParent) {
      child.#visualParent.removeVisualChild(child);
    }
    this.#visualChildren.splice(index, 0, child);
    child.#visualParent = this;
    child.setInheritanceParent(this);
    this.onVisualChildrenChanged(child, "add");
  }

  /**
   * Remove a visual child
   * @param {Visual} child
   * @returns {boolean}
   */
  removeVisualChild(child) {
    const index = this.#visualChildren.indexOf(child);
    if (index === -1) return false;
    this.#visualChildren.splice(index, 1);
    child.#visualParent = null;
    child.setInheritanceParent(null);
    this.onVisualChildrenChanged(child, "remove");
    return true;
  }

  /**
   * Clear all visual children
   */
  clearVisualChildren() {
    for (const child of [...this.#visualChildren]) {
      this.removeVisualChild(child);
    }
  }

  /**
   * Called when visual children change
   * @param {Visual} child
   * @param {"add"|"remove"} action
   */
  onVisualChildrenChanged(child, action) {
    // Override in subclasses
    void child;
    void action;
  }

  /**
   * Add a handler for a routed event
   * @param {RoutedEvent} routedEvent
   * @param {function(RoutedEventArgs): void} handler
   */
  addHandler(routedEvent, handler) {
    let handlers = this.#eventHandlers.get(routedEvent);
    if (!handlers) {
      handlers = new Set();
      this.#eventHandlers.set(routedEvent, handlers);
    }
    handlers.add(handler);
  }

  /**
   * Remove a handler for a routed event
   * @param {RoutedEvent} routedEvent
   * @param {function(RoutedEventArgs): void} handler
   */
  removeHandler(routedEvent, handler) {
    const handlers = this.#eventHandlers.get(routedEvent);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  /**
   * Raise a routed event
   * @param {RoutedEventArgs} args
   */
  raiseEvent(args) {
    const routedEvent = args.routedEvent;
    const strategy = routedEvent.routingStrategy;

    if (strategy === RoutingStrategy.Direct) {
      this.#invokeHandlers(args);
    } else if (strategy === RoutingStrategy.Bubble) {
      this.#bubbleEvent(args);
    } else if (strategy === RoutingStrategy.Tunnel) {
      this.#tunnelEvent(args);
    }
  }

  /**
   * Find an ancestor of a specific type
   * @template T
   * @param {new() => T} type
   * @returns {T|null}
   */
  findAncestor(type) {
    let current = this.#visualParent;
    while (current) {
      if (current instanceof type) {
        return current;
      }
      current = current.#visualParent;
    }
    return null;
  }

  /**
   * Find a descendant by name
   * @param {string} name
   * @returns {Visual|null}
   */
  findName(name) {
    if (this.#name === name) return this;
    for (const child of this.#visualChildren) {
      const found = child.findName(name);
      if (found) return found;
    }
    return null;
  }

  /**
   * Walk the visual tree depth-first
   * @param {function(Visual): boolean|void} callback - Return false to stop
   */
  walkVisualTree(callback) {
    if (callback(this) === false) return false;
    for (const child of this.#visualChildren) {
      if (child.walkVisualTree(callback) === false) return false;
    }
    return true;
  }

  /**
   * Get the path from root to this element
   * @returns {Visual[]}
   */
  getAncestorPath() {
    const path = [];
    let current = this;
    while (current) {
      path.unshift(current);
      current = current.#visualParent;
    }
    return path;
  }

  /**
   * @param {RoutedEventArgs} args
   */
  #invokeHandlers(args) {
    const handlers = this.#eventHandlers.get(args.routedEvent);
    if (handlers) {
      for (const handler of handlers) {
        handler(args);
        if (args.handled) break;
      }
    }
  }

  /**
   * @param {RoutedEventArgs} args
   */
  #bubbleEvent(args) {
    let current = this;
    while (current && !args.handled) {
      current.#invokeHandlers(args);
      current = current.#visualParent;
    }
  }

  /**
   * @param {RoutedEventArgs} args
   */
  #tunnelEvent(args) {
    const path = this.getAncestorPath();
    for (const visual of path) {
      if (args.handled) break;
      visual.#invokeHandlers(args);
    }
  }
}

/**
 * Base class for UI elements that participate in layout
 */
export class UIElement extends Visual {
  /** @type {{ width: number, height: number } | null} */
  #desiredSize = null;

  /** @type {{ x: number, y: number, width: number, height: number } | null} */
  #renderBounds = null;

  /** @type {boolean} */
  #isMeasureValid = false;

  /** @type {boolean} */
  #isArrangeValid = false;

  // Standard dependency properties
  static WidthProperty = DependencyProperty.register("Width", UIElement, {
    defaultValue: NaN,
    affectsMeasure: true,
  });

  static HeightProperty = DependencyProperty.register("Height", UIElement, {
    defaultValue: NaN,
    affectsMeasure: true,
  });

  static MinWidthProperty = DependencyProperty.register("MinWidth", UIElement, {
    defaultValue: 0,
    affectsMeasure: true,
  });

  static MinHeightProperty = DependencyProperty.register("MinHeight", UIElement, {
    defaultValue: 0,
    affectsMeasure: true,
  });

  static MaxWidthProperty = DependencyProperty.register("MaxWidth", UIElement, {
    defaultValue: Infinity,
    affectsMeasure: true,
  });

  static MaxHeightProperty = DependencyProperty.register("MaxHeight", UIElement, {
    defaultValue: Infinity,
    affectsMeasure: true,
  });

  static MarginProperty = DependencyProperty.register("Margin", UIElement, {
    defaultValue: { top: 0, right: 0, bottom: 0, left: 0 },
    affectsMeasure: true,
  });

  static VisibilityProperty = DependencyProperty.register("Visibility", UIElement, {
    defaultValue: "Visible",
    affectsArrange: true,
  });

  static IsEnabledProperty = DependencyProperty.register("IsEnabled", UIElement, {
    defaultValue: true,
    inherits: true,
  });

  static OpacityProperty = DependencyProperty.register("Opacity", UIElement, {
    defaultValue: 1,
    affectsRender: true,
    validate: (v) => typeof v === "number" && v >= 0 && v <= 1,
  });

  get width() {
    return this.getValue(UIElement.WidthProperty);
  }
  set width(v) {
    this.setValue(UIElement.WidthProperty, v);
  }

  get height() {
    return this.getValue(UIElement.HeightProperty);
  }
  set height(v) {
    this.setValue(UIElement.HeightProperty, v);
  }

  get minWidth() {
    return this.getValue(UIElement.MinWidthProperty);
  }
  set minWidth(v) {
    this.setValue(UIElement.MinWidthProperty, v);
  }

  get minHeight() {
    return this.getValue(UIElement.MinHeightProperty);
  }
  set minHeight(v) {
    this.setValue(UIElement.MinHeightProperty, v);
  }

  get maxWidth() {
    return this.getValue(UIElement.MaxWidthProperty);
  }
  set maxWidth(v) {
    this.setValue(UIElement.MaxWidthProperty, v);
  }

  get maxHeight() {
    return this.getValue(UIElement.MaxHeightProperty);
  }
  set maxHeight(v) {
    this.setValue(UIElement.MaxHeightProperty, v);
  }

  get margin() {
    return this.getValue(UIElement.MarginProperty);
  }
  set margin(v) {
    this.setValue(UIElement.MarginProperty, v);
  }

  get visibility() {
    return this.getValue(UIElement.VisibilityProperty);
  }
  set visibility(v) {
    this.setValue(UIElement.VisibilityProperty, v);
  }

  get isEnabled() {
    return this.getValue(UIElement.IsEnabledProperty);
  }
  set isEnabled(v) {
    this.setValue(UIElement.IsEnabledProperty, v);
  }

  get opacity() {
    return this.getValue(UIElement.OpacityProperty);
  }
  set opacity(v) {
    this.setValue(UIElement.OpacityProperty, v);
  }

  get desiredSize() {
    return this.#desiredSize;
  }

  get renderBounds() {
    return this.#renderBounds;
  }

  get isMeasureValid() {
    return this.#isMeasureValid;
  }

  get isArrangeValid() {
    return this.#isArrangeValid;
  }

  /**
   * Invalidate measure
   */
  invalidateMeasure() {
    this.#isMeasureValid = false;
    this.#isArrangeValid = false;
    // Propagate up
    const parent = this.visualParent;
    if (parent instanceof UIElement) {
      parent.invalidateMeasure();
    }
  }

  /**
   * Invalidate arrange
   */
  invalidateArrange() {
    this.#isArrangeValid = false;
  }

  /**
   * Measure the element
   * @param {{ width: number, height: number }} availableSize
   * @returns {{ width: number, height: number }}
   */
  measure(availableSize) {
    if (this.visibility === "Collapsed") {
      this.#desiredSize = { width: 0, height: 0 };
      this.#isMeasureValid = true;
      return this.#desiredSize;
    }

    const margin = this.margin;
    const marginWidth = margin.left + margin.right;
    const marginHeight = margin.top + margin.bottom;

    // Constrain available size
    let w = availableSize.width - marginWidth;
    let h = availableSize.height - marginHeight;

    // Apply explicit size
    if (!isNaN(this.width)) w = this.width;
    if (!isNaN(this.height)) h = this.height;

    // Clamp to min/max
    w = Math.max(this.minWidth, Math.min(this.maxWidth, w));
    h = Math.max(this.minHeight, Math.min(this.maxHeight, h));

    const measured = this.measureCore({ width: Math.max(0, w), height: Math.max(0, h) });

    // Apply constraints to result
    let dw = measured.width;
    let dh = measured.height;

    if (!isNaN(this.width)) dw = this.width;
    if (!isNaN(this.height)) dh = this.height;

    dw = Math.max(this.minWidth, Math.min(this.maxWidth, dw));
    dh = Math.max(this.minHeight, Math.min(this.maxHeight, dh));

    this.#desiredSize = { width: dw + marginWidth, height: dh + marginHeight };
    this.#isMeasureValid = true;
    return this.#desiredSize;
  }

  /**
   * Override to provide custom measure logic
   * @param {{ width: number, height: number }} availableSize
   * @returns {{ width: number, height: number }}
   */
  measureCore(availableSize) {
    // Default: return zero size
    void availableSize;
    return { width: 0, height: 0 };
  }

  /**
   * Arrange the element
   * @param {{ x: number, y: number, width: number, height: number }} finalRect
   */
  arrange(finalRect) {
    if (this.visibility === "Collapsed") {
      this.#renderBounds = { x: 0, y: 0, width: 0, height: 0 };
      this.#isArrangeValid = true;
      return;
    }

    const margin = this.margin;

    const x = finalRect.x + margin.left;
    const y = finalRect.y + margin.top;
    const w = Math.max(0, finalRect.width - margin.left - margin.right);
    const h = Math.max(0, finalRect.height - margin.top - margin.bottom);

    const arranged = this.arrangeCore({ x, y, width: w, height: h });

    this.#renderBounds = arranged;
    this.#isArrangeValid = true;
  }

  /**
   * Override to provide custom arrange logic
   * @param {{ x: number, y: number, width: number, height: number }} finalRect
   * @returns {{ x: number, y: number, width: number, height: number }}
   */
  arrangeCore(finalRect) {
    return finalRect;
  }
}
