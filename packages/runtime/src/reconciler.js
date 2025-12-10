
import { FrameworkElement, ContentControl } from "./logical-tree.js";

/**
 * @typedef {Object} VirtualNode
 * @property {string} kind
 * @property {string} typeName
 * @property {string} namespaceUri
 * @property {VirtualAttribute[]} attributes
 * @property {VirtualNode[]} children
 * @property {*} location
 */

/**
 * @typedef {Object} VirtualAttribute
 * @property {string} kind
 * @property {string} property
 * @property {string|null} owner
 * @property {VirtualBinding|null} binding
 * @property {*} value
 */

/**
 * @typedef {Object} VirtualBinding
 * @property {string} kind
 * @property {string} mode
 * @property {string|null} path
 * @property {string} raw
 * @property {string|null} targetProperty
 */

/**
 * Registry for element constructors
 */
class ElementRegistry {
  /** @type {Map<string, new() => FrameworkElement>} */
  #constructors = new Map();

  /**
   * Register an element constructor
   * @param {string} namespace
   * @param {string} typeName
   * @param {new() => FrameworkElement} constructor
   */
  register(namespace, typeName, constructor) {
    const key = `${namespace}:${typeName}`;
    this.#constructors.set(key, constructor);
  }

  /**
   * Get a constructor
   * @param {string} namespace
   * @param {string} typeName
   * @returns {(new() => FrameworkElement)|null}
   */
  get(namespace, typeName) {
    const key = `${namespace}:${typeName}`;
    return this.#constructors.get(key) ?? null;
  }

  /**
   * Check if a type is registered
   * @param {string} namespace
   * @param {string} typeName
   * @returns {boolean}
   */
  has(namespace, typeName) {
    return this.get(namespace, typeName) !== null;
  }

  clear() {
    this.#constructors.clear();
  }
}

export const elementRegistry = new ElementRegistry();

/**
 * Reconciles virtual nodes with actual framework elements
 */
export class Reconciler {
  /** @type {Map<FrameworkElement, VirtualNode>} */
  #previousTrees = new Map();

  /** @type {ElementRegistry} */
  #registry;

  /** @type {BindingEngine|null} */
  #bindingEngine = null;

  /**
   * @param {ElementRegistry} [registry]
   */
  constructor(registry = elementRegistry) {
    this.#registry = registry;
  }

  /**
   * Set the binding engine
   * @param {BindingEngine} engine
   */
  setBindingEngine(engine) {
    this.#bindingEngine = engine;
  }

  /**
   * Reconcile a virtual tree into a container element
   * @param {VirtualNode} vnode
   * @param {FrameworkElement} container
   * @returns {FrameworkElement|null}
   */
  reconcile(vnode, container) {
    const previousTree = this.#previousTrees.get(container);
    const element = this.#reconcileNode(vnode, previousTree, container);

    if (element) {
      this.#previousTrees.set(container, vnode);
    }

    return element;
  }

  /**
   * Mount a virtual tree into a DOM container
   * @param {VirtualNode} vnode
   * @param {HTMLElement} domContainer
   * @param {FrameworkElement} [logicalRoot]
   * @returns {FrameworkElement|null}
   */
  mount(vnode, domContainer, logicalRoot = null) {
    const element = this.#createElementFromVNode(vnode);
    if (!element) return null;

    // If there's a logical root, add as child
    if (logicalRoot) {
      logicalRoot.addLogicalChild(element);
      logicalRoot.addVisualChild(element);
    }

    // Create DOM
    this.#mountToDOM(element, domContainer);

    return element;
  }

  /**
   * Unmount an element
   * @param {FrameworkElement} element
   */
  unmount(element) {
    // Remove from DOM
    if (element.domElement && element.domElement.parentNode) {
      element.domElement.parentNode.removeChild(element.domElement);
    }

    // Clear bindings if engine is set
    if (this.#bindingEngine) {
      this.#bindingEngine.clearBindings(element);
    }

    // Clear children
    for (const child of element.logicalChildren) {
      this.unmount(child);
    }

    // Remove from parent
    const parent = element.logicalParent;
    if (parent) {
      parent.removeLogicalChild(element);
      parent.removeVisualChild(element);
    }
  }

  /**
   * @param {VirtualNode|null} vnode
   * @param {VirtualNode|null} previousVNode
   * @param {FrameworkElement} parent
   * @returns {FrameworkElement|null}
   */
  #reconcileNode(vnode, previousVNode, parent) {
    if (!vnode) {
      return null;
    }

    // If same type, update in place
    if (previousVNode && this.#isSameType(vnode, previousVNode)) {
      // Find existing element
      const existing = this.#findExistingElement(vnode, parent);
      if (existing) {
        this.#updateElement(existing, vnode, previousVNode);
        this.#reconcileChildren(vnode.children, previousVNode.children, existing);
        return existing;
      }
    }

    // Create new element
    const element = this.#createElementFromVNode(vnode);
    if (!element) return null;

    // Add to parent
    parent.addLogicalChild(element);
    parent.addVisualChild(element);

    // Process children
    for (const childVNode of vnode.children || []) {
      this.#reconcileNode(childVNode, null, element);
    }

    return element;
  }

  /**
   * @param {VirtualNode[]} newChildren
   * @param {VirtualNode[]} oldChildren
   * @param {FrameworkElement} parent
   */
  #reconcileChildren(newChildren = [], oldChildren = [], parent) {
    const maxLength = Math.max(newChildren.length, oldChildren.length);
    const currentChildren = [...parent.logicalChildren];

    for (let i = 0; i < maxLength; i++) {
      const newChild = newChildren[i];
      const oldChild = oldChildren[i];
      const existingElement = currentChildren[i];

      if (!newChild && existingElement) {
        // Remove extra element
        this.unmount(existingElement);
      } else if (newChild && !oldChild) {
        // Add new element
        this.#reconcileNode(newChild, null, parent);
      } else if (newChild && oldChild) {
        // Update existing
        if (existingElement) {
          if (this.#isSameType(newChild, oldChild)) {
            this.#updateElement(existingElement, newChild, oldChild);
            this.#reconcileChildren(newChild.children, oldChild.children, existingElement);
          } else {
            // Replace
            this.unmount(existingElement);
            this.#reconcileNode(newChild, null, parent);
          }
        }
      }
    }
  }

  /**
   * @param {VirtualNode} a
   * @param {VirtualNode} b
   * @returns {boolean}
   */
  #isSameType(a, b) {
    return a.typeName === b.typeName && a.namespaceUri === b.namespaceUri;
  }

  /**
   * @param {VirtualNode} vnode
   * @param {FrameworkElement} parent
   * @returns {FrameworkElement|null}
   */
  #findExistingElement(vnode, parent) {
    // Simple implementation: find by type match in children
    for (const child of parent.logicalChildren) {
      if (child.constructor.name === vnode.typeName) {
        return child;
      }
    }
    return null;
  }

  /**
   * @param {VirtualNode} vnode
   * @returns {FrameworkElement|null}
   */
  #createElementFromVNode(vnode) {
    const Constructor = this.#registry.get(vnode.namespaceUri, vnode.typeName);

    let element;
    if (Constructor) {
      element = new Constructor();
    } else {
      // Fallback: create a generic FrameworkElement
      element = new FrameworkElement();
    }

    // Apply attributes
    this.#applyAttributes(element, vnode.attributes || []);

    return element;
  }

  /**
   * @param {FrameworkElement} element
   * @param {VirtualNode} newVNode
   * @param {VirtualNode} oldVNode
   */
  #updateElement(element, newVNode, oldVNode) {
    // Find changed attributes
    const oldAttrs = new Map((oldVNode.attributes || []).map((a) => [a.property, a]));
    const newAttrs = newVNode.attributes || [];

    for (const attr of newAttrs) {
      const oldAttr = oldAttrs.get(attr.property);
      if (!oldAttr || !this.#attributesEqual(attr, oldAttr)) {
        this.#applyAttribute(element, attr);
      }
      oldAttrs.delete(attr.property);
    }

    // Clear removed attributes
    for (const [property] of oldAttrs) {
      this.#clearAttribute(element, property);
    }
  }

  /**
   * @param {VirtualAttribute} a
   * @param {VirtualAttribute} b
   * @returns {boolean}
   */
  #attributesEqual(a, b) {
    if (a.binding && b.binding) {
      return a.binding.path === b.binding.path && a.binding.mode === b.binding.mode;
    }
    return a.value === b.value && !a.binding && !b.binding;
  }

  /**
   * @param {FrameworkElement} element
   * @param {VirtualAttribute[]} attributes
   */
  #applyAttributes(element, attributes) {
    for (const attr of attributes) {
      this.#applyAttribute(element, attr);
    }
  }

  /**
   * @param {FrameworkElement} element
   * @param {VirtualAttribute} attr
   */
  #applyAttribute(element, attr) {
    const propertyName = attr.property;

    if (attr.binding && this.#bindingEngine) {
      // Set up binding
      this.#bindingEngine.createBinding(element, propertyName, attr.binding);
    } else if (attr.value !== null && attr.value !== undefined) {
      // Set direct value
      this.#setPropertyValue(element, propertyName, attr.value, attr.owner);
    }
  }

  /**
   * @param {FrameworkElement} element
   * @param {string} property
   */
  #clearAttribute(element, property) {
    // For now, set to null/undefined
    const propLower = property.charAt(0).toLowerCase() + property.slice(1);
    if (propLower in element) {
      element[propLower] = null;
    }
  }

  /**
   * @param {FrameworkElement} element
   * @param {string} property
   * @param {*} value
   * @param {string|null} owner
   */
  #setPropertyValue(element, property, value, owner) {
    // Handle attached properties
    if (owner) {
      // Attached property - store in element
      const key = `${owner}.${property}`;
      element.setResource(`__attached_${key}`, value);
      return;
    }

    // Regular property - try to set via setter
    const propLower = property.charAt(0).toLowerCase() + property.slice(1);
    if (propLower in element) {
      element[propLower] = this.#coerceValue(value);
    } else if (property in element) {
      element[property] = this.#coerceValue(value);
    }
  }

  /**
   * Coerce string values to appropriate types
   * @param {*} value
   * @returns {*}
   */
  #coerceValue(value) {
    if (typeof value !== "string") return value;

    // Try number
    if (/^-?\d+(\.\d+)?$/.test(value)) {
      return parseFloat(value);
    }

    // Try boolean
    if (value === "true") return true;
    if (value === "false") return false;

    return value;
  }

  /**
   * Mount a framework element to a DOM container
   * @param {FrameworkElement} element
   * @param {HTMLElement} container
   */
  #mountToDOM(element, container) {
    const domElement = this.#createDOMElement(element);
    element.domElement = domElement;
    container.appendChild(domElement);

    // Mount children
    for (const child of element.logicalChildren) {
      this.#mountToDOM(child, domElement);
    }
  }

  /**
   * Create a DOM element for a framework element
   * @param {FrameworkElement} element
   * @returns {HTMLElement}
   */
  #createDOMElement(element) {
    const tagName = this.#getTagName(element);
    const dom = document.createElement(tagName);

    // Apply basic styles and classes
    if (element.classes) {
      dom.className = element.classes;
    }

    if (element.name) {
      dom.setAttribute("data-name", element.name);
    }

    // Apply visual properties
    this.#syncDOMProperties(element, dom);

    return dom;
  }

  /**
   * @param {FrameworkElement} element
   * @returns {string}
   */
  #getTagName(element) {
    // Map framework types to HTML elements
    const typeName = element.constructor.name;
    switch (typeName) {
      case "TextBlock":
        return "span";
      case "Button":
        return "button";
      case "StackPanel":
      case "Grid":
      case "Border":
      case "Panel":
        return "div";
      case "TextBox":
        return "input";
      default:
        return "div";
    }
  }

  /**
   * Sync framework element properties to DOM
   * @param {FrameworkElement} element
   * @param {HTMLElement} dom
   */
  #syncDOMProperties(element, dom) {
    // Opacity
    if (element.opacity !== 1) {
      dom.style.opacity = String(element.opacity);
    }

    // Visibility
    if (element.visibility === "Hidden") {
      dom.style.visibility = "hidden";
    } else if (element.visibility === "Collapsed") {
      dom.style.display = "none";
    }

    // Enabled state
    if (!element.isEnabled) {
      dom.setAttribute("disabled", "");
    }

    // Size
    if (!isNaN(element.width)) {
      dom.style.width = `${element.width}px`;
    }
    if (!isNaN(element.height)) {
      dom.style.height = `${element.height}px`;
    }

    // Margin
    const margin = element.margin;
    if (margin.top || margin.right || margin.bottom || margin.left) {
      dom.style.margin = `${margin.top}px ${margin.right}px ${margin.bottom}px ${margin.left}px`;
    }
  }
}

/**
 * Simple binding engine
 */
export class BindingEngine {
  /** @type {Map<FrameworkElement, Map<string, BindingInfo>>} */
  #bindings = new Map();

  /** @type {Set<FrameworkElement>} */
  #pendingUpdates = new Set();

  /** @type {number|null} */
  #updateFrameId = null;

  /**
   * Create a binding
   * @param {FrameworkElement} element
   * @param {string} property
   * @param {VirtualBinding} bindingDef
   */
  createBinding(element, property, bindingDef) {
    if (!this.#bindings.has(element)) {
      this.#bindings.set(element, new Map());
    }

    const info = {
      property,
      path: bindingDef.path,
      mode: bindingDef.mode,
      converter: null,
    };

    this.#bindings.get(element).set(property, info);

    // Initial update
    this.#updateBinding(element, info);

    // Listen for DataContext changes
    element.addPropertyChangedHandler((args) => {
      if (args.property.name === "DataContext") {
        this.#scheduleUpdate(element);
      }
    });
  }

  /**
   * Clear all bindings for an element
   * @param {FrameworkElement} element
   */
  clearBindings(element) {
    this.#bindings.delete(element);
    this.#pendingUpdates.delete(element);
  }

  /**
   * Update all bindings
   */
  updateAll() {
    for (const element of this.#bindings.keys()) {
      this.#updateElementBindings(element);
    }
  }

  /**
   * @param {FrameworkElement} element
   */
  #scheduleUpdate(element) {
    this.#pendingUpdates.add(element);

    if (this.#updateFrameId === null) {
      this.#updateFrameId = requestAnimationFrame(() => {
        this.#processPendingUpdates();
      });
    }
  }

  #processPendingUpdates() {
    this.#updateFrameId = null;
    for (const element of this.#pendingUpdates) {
      this.#updateElementBindings(element);
    }
    this.#pendingUpdates.clear();
  }

  /**
   * @param {FrameworkElement} element
   */
  #updateElementBindings(element) {
    const bindings = this.#bindings.get(element);
    if (!bindings) return;

    for (const info of bindings.values()) {
      this.#updateBinding(element, info);
    }
  }

  /**
   * @param {FrameworkElement} element
   * @param {BindingInfo} info
   */
  #updateBinding(element, info) {
    const dataContext = element.dataContext;
    if (!dataContext || !info.path) return;

    // Get value from path
    const value = this.#getPathValue(dataContext, info.path);

    // Apply to property
    const propLower = info.property.charAt(0).toLowerCase() + info.property.slice(1);
    if (propLower in element) {
      element[propLower] = value;
    }
  }

  /**
   * @param {*} obj
   * @param {string} path
   * @returns {*}
   */
  #getPathValue(obj, path) {
    const parts = path.split(".");
    let current = obj;

    for (const part of parts) {
      if (current == null) return undefined;
      current = current[part];
    }

    return current;
  }
}

/**
 * @typedef {Object} BindingInfo
 * @property {string} property
 * @property {string|null} path
 * @property {string} mode
 * @property {*} converter
 */

// Create default instances
export const reconciler = new Reconciler();
export const bindingEngine = new BindingEngine();
reconciler.setBindingEngine(bindingEngine);
