
import { UIElement } from "./visual-tree.js";
import { DependencyProperty } from "./dependency-property.js";

/**
 * Base class for framework elements with logical tree support
 */
export class FrameworkElement extends UIElement {
  /** @type {FrameworkElement|null} */
  #logicalParent = null;

  /** @type {FrameworkElement[]} */
  #logicalChildren = [];

  /** @type {*} */
  #dataContext = null;

  /** @type {boolean} */
  #isDataContextInherited = true;

  /** @type {Map<string, *>} */
  #resources = new Map();

  /** @type {string|null} */
  #classes = null;

  // Dependency Properties
  static DataContextProperty = DependencyProperty.register("DataContext", FrameworkElement, {
    defaultValue: null,
    inherits: true,
    propertyChanged: (obj, args) => {
      if (obj instanceof FrameworkElement) {
        obj.#onDataContextChanged(args.oldValue, args.newValue);
      }
    },
  });

  static NameProperty = DependencyProperty.register("Name", FrameworkElement, {
    defaultValue: null,
    propertyChanged: (obj, args) => {
      if (obj instanceof FrameworkElement) {
        obj.name = args.newValue;
      }
    },
  });

  static TagProperty = DependencyProperty.register("Tag", FrameworkElement, {
    defaultValue: null,
  });

  static HorizontalAlignmentProperty = DependencyProperty.register("HorizontalAlignment", FrameworkElement, {
    defaultValue: "Stretch",
    affectsArrange: true,
  });

  static VerticalAlignmentProperty = DependencyProperty.register("VerticalAlignment", FrameworkElement, {
    defaultValue: "Stretch",
    affectsArrange: true,
  });

  // Getters/setters
  get dataContext() {
    if (this.#isDataContextInherited && this.#logicalParent) {
      return this.#logicalParent.dataContext;
    }
    return this.#dataContext;
  }

  set dataContext(value) {
    this.#dataContext = value;
    this.#isDataContextInherited = false;
    this.setValue(FrameworkElement.DataContextProperty, value);
  }

  get tag() {
    return this.getValue(FrameworkElement.TagProperty);
  }
  set tag(v) {
    this.setValue(FrameworkElement.TagProperty, v);
  }

  get horizontalAlignment() {
    return this.getValue(FrameworkElement.HorizontalAlignmentProperty);
  }
  set horizontalAlignment(v) {
    this.setValue(FrameworkElement.HorizontalAlignmentProperty, v);
  }

  get verticalAlignment() {
    return this.getValue(FrameworkElement.VerticalAlignmentProperty);
  }
  set verticalAlignment(v) {
    this.setValue(FrameworkElement.VerticalAlignmentProperty, v);
  }

  get classes() {
    return this.#classes;
  }
  set classes(v) {
    this.#classes = v;
  }

  /**
   * Get the logical parent
   * @returns {FrameworkElement|null}
   */
  get logicalParent() {
    return this.#logicalParent;
  }

  /**
   * Get logical children
   * @returns {FrameworkElement[]}
   */
  get logicalChildren() {
    return [...this.#logicalChildren];
  }

  /**
   * Get the resource dictionary for this element
   * @returns {Map<string, *>}
   */
  get resources() {
    return this.#resources;
  }

  /**
   * Add a logical child
   * @param {FrameworkElement} child
   */
  addLogicalChild(child) {
    if (child.#logicalParent) {
      child.#logicalParent.removeLogicalChild(child);
    }
    this.#logicalChildren.push(child);
    child.#logicalParent = this;
    this.onLogicalChildrenChanged(child, "add");
  }

  /**
   * Remove a logical child
   * @param {FrameworkElement} child
   * @returns {boolean}
   */
  removeLogicalChild(child) {
    const index = this.#logicalChildren.indexOf(child);
    if (index === -1) return false;
    this.#logicalChildren.splice(index, 1);
    child.#logicalParent = null;
    this.onLogicalChildrenChanged(child, "remove");
    return true;
  }

  /**
   * Clear all logical children
   */
  clearLogicalChildren() {
    for (const child of [...this.#logicalChildren]) {
      this.removeLogicalChild(child);
    }
  }

  /**
   * Called when logical children change
   * @param {FrameworkElement} child
   * @param {"add"|"remove"} action
   */
  onLogicalChildrenChanged(child, action) {
    // Override in subclasses
    void child;
    void action;
  }

  /**
   * Find a resource by key, searching up the tree
   * @param {string} key
   * @returns {*}
   */
  findResource(key) {
    if (this.#resources.has(key)) {
      return this.#resources.get(key);
    }
    if (this.#logicalParent) {
      return this.#logicalParent.findResource(key);
    }
    return undefined;
  }

  /**
   * Try to find a resource
   * @param {string} key
   * @returns {{ found: boolean, value: * }}
   */
  tryFindResource(key) {
    const value = this.findResource(key);
    return { found: value !== undefined, value };
  }

  /**
   * Set a resource
   * @param {string} key
   * @param {*} value
   */
  setResource(key, value) {
    this.#resources.set(key, value);
  }

  /**
   * Walk the logical tree depth-first
   * @param {function(FrameworkElement): boolean|void} callback
   */
  walkLogicalTree(callback) {
    if (callback(this) === false) return false;
    for (const child of this.#logicalChildren) {
      if (child.walkLogicalTree(callback) === false) return false;
    }
    return true;
  }

  /**
   * Find a logical child by name
   * @param {string} targetName
   * @returns {FrameworkElement|null}
   */
  findLogicalChild(targetName) {
    for (const child of this.#logicalChildren) {
      if (child.name === targetName) return child;
      const found = child.findLogicalChild(targetName);
      if (found) return found;
    }
    return null;
  }

  /**
   * Called when DataContext changes
   * @param {*} oldValue
   * @param {*} newValue
   */
  #onDataContextChanged(oldValue, newValue) {
    this.onDataContextChanged(oldValue, newValue);
  }

  /**
   * Override to handle DataContext changes
   * @param {*} oldValue
   * @param {*} newValue
   */
  onDataContextChanged(oldValue, newValue) {
    void oldValue;
    void newValue;
  }

  /**
   * Get the templated parent (for elements inside templates)
   * @returns {FrameworkElement|null}
   */
  get templatedParent() {
    // Will be set when instantiated from a template
    return null;
  }
}

/**
 * Control base class with template support
 */
export class Control extends FrameworkElement {
  /** @type {*} */
  #template = null;

  /** @type {FrameworkElement|null} */
  #templateRoot = null;

  /** @type {Map<string, FrameworkElement>} */
  #templateParts = new Map();

  // Dependency Properties
  static BackgroundProperty = DependencyProperty.register("Background", Control, {
    defaultValue: null,
    affectsRender: true,
  });

  static ForegroundProperty = DependencyProperty.register("Foreground", Control, {
    defaultValue: null,
    inherits: true,
    affectsRender: true,
  });

  static BorderBrushProperty = DependencyProperty.register("BorderBrush", Control, {
    defaultValue: null,
    affectsRender: true,
  });

  static BorderThicknessProperty = DependencyProperty.register("BorderThickness", Control, {
    defaultValue: { top: 0, right: 0, bottom: 0, left: 0 },
    affectsMeasure: true,
  });

  static PaddingProperty = DependencyProperty.register("Padding", Control, {
    defaultValue: { top: 0, right: 0, bottom: 0, left: 0 },
    affectsMeasure: true,
  });

  static FontFamilyProperty = DependencyProperty.register("FontFamily", Control, {
    defaultValue: null,
    inherits: true,
    affectsMeasure: true,
  });

  static FontSizeProperty = DependencyProperty.register("FontSize", Control, {
    defaultValue: 14,
    inherits: true,
    affectsMeasure: true,
  });

  static FontWeightProperty = DependencyProperty.register("FontWeight", Control, {
    defaultValue: "Normal",
    inherits: true,
    affectsRender: true,
  });

  get background() {
    return this.getValue(Control.BackgroundProperty);
  }
  set background(v) {
    this.setValue(Control.BackgroundProperty, v);
  }

  get foreground() {
    return this.getValue(Control.ForegroundProperty);
  }
  set foreground(v) {
    this.setValue(Control.ForegroundProperty, v);
  }

  get borderBrush() {
    return this.getValue(Control.BorderBrushProperty);
  }
  set borderBrush(v) {
    this.setValue(Control.BorderBrushProperty, v);
  }

  get borderThickness() {
    return this.getValue(Control.BorderThicknessProperty);
  }
  set borderThickness(v) {
    this.setValue(Control.BorderThicknessProperty, v);
  }

  get padding() {
    return this.getValue(Control.PaddingProperty);
  }
  set padding(v) {
    this.setValue(Control.PaddingProperty, v);
  }

  get fontFamily() {
    return this.getValue(Control.FontFamilyProperty);
  }
  set fontFamily(v) {
    this.setValue(Control.FontFamilyProperty, v);
  }

  get fontSize() {
    return this.getValue(Control.FontSizeProperty);
  }
  set fontSize(v) {
    this.setValue(Control.FontSizeProperty, v);
  }

  get fontWeight() {
    return this.getValue(Control.FontWeightProperty);
  }
  set fontWeight(v) {
    this.setValue(Control.FontWeightProperty, v);
  }

  /**
   * Get or set the control template
   */
  get template() {
    return this.#template;
  }
  set template(v) {
    this.#template = v;
    this.invalidateMeasure();
  }

  /**
   * Get the root of the applied template
   * @returns {FrameworkElement|null}
   */
  get templateRoot() {
    return this.#templateRoot;
  }

  /**
   * Get a template part by name
   * @param {string} name
   * @returns {FrameworkElement|null}
   */
  getTemplatePart(name) {
    return this.#templateParts.get(name) ?? null;
  }

  /**
   * Apply the template
   */
  applyTemplate() {
    if (!this.#template) return;

    // Clear existing
    this.#templateParts.clear();
    this.#templateRoot = null;

    // Instantiate template (to be implemented with reconciler)
    // For now, just mark as needing implementation
  }

  /**
   * Register a template part
   * @param {string} name
   * @param {FrameworkElement} element
   */
  registerTemplatePart(name, element) {
    this.#templateParts.set(name, element);
  }

  /**
   * Called when template is applied
   */
  onApplyTemplate() {
    // Override in subclasses
  }
}

/**
 * ContentControl - control with a single Content property
 */
export class ContentControl extends Control {
  static ContentProperty = DependencyProperty.register("Content", ContentControl, {
    defaultValue: null,
    propertyChanged: (obj, args) => {
      if (obj instanceof ContentControl) {
        obj.onContentChanged(args.oldValue, args.newValue);
      }
    },
  });

  static ContentTemplateProperty = DependencyProperty.register("ContentTemplate", ContentControl, {
    defaultValue: null,
    affectsMeasure: true,
  });

  get content() {
    return this.getValue(ContentControl.ContentProperty);
  }
  set content(v) {
    this.setValue(ContentControl.ContentProperty, v);
  }

  get contentTemplate() {
    return this.getValue(ContentControl.ContentTemplateProperty);
  }
  set contentTemplate(v) {
    this.setValue(ContentControl.ContentTemplateProperty, v);
  }

  /**
   * Called when content changes
   * @param {*} oldContent
   * @param {*} newContent
   */
  onContentChanged(oldContent, newContent) {
    void oldContent;
    void newContent;
    this.invalidateMeasure();
  }
}

/**
 * UserControl - simple container for user-defined content
 */
export class UserControl extends ContentControl {
  // UserControl is a simple wrapper
}
