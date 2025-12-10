/**
 * @fileoverview JsXaml Styling and Selectors System
 * Implements style system with selectors, triggers, and CSS integration
 */

import { DependencyProperty, DependencyObject } from './dependency-property.js';

// ============================================================================
// Selector Types
// ============================================================================

/**
 * Base class for all selectors
 */
export class Selector {
  /**
   * Check if an element matches this selector
   * @param {DependencyObject} element - Element to test
   * @returns {boolean} True if element matches
   */
  matches(element) {
    return false;
  }

  /**
   * Get the specificity of this selector (higher = more specific)
   * @returns {number}
   */
  get specificity() {
    return 0;
  }

  /**
   * Convert selector to CSS selector string
   * @returns {string|null} CSS selector or null if not expressible in CSS
   */
  toCss() {
    return null;
  }
}

/**
 * Matches elements by type name
 */
export class TypeSelector extends Selector {
  /**
   * @param {string} typeName - Type name to match (e.g., 'Button', 'TextBlock')
   */
  constructor(typeName) {
    super();
    this.typeName = typeName;
  }

  matches(element) {
    if (!element) return false;
    // Match by constructor name or registered type name
    const elementType = element.constructor.name;
    return elementType === this.typeName;
  }

  get specificity() {
    return 1;
  }

  toCss() {
    // Map XAML types to custom element names
    return `jsxaml-${this.typeName.toLowerCase()}`;
  }

  toString() {
    return this.typeName;
  }
}

/**
 * Matches elements by style class (similar to CSS class)
 */
export class ClassSelector extends Selector {
  /**
   * @param {string} className - Class name to match
   */
  constructor(className) {
    super();
    this.className = className;
  }

  matches(element) {
    if (!element) return false;
    const classes = element.getValue?.(StyleClassesProperty) || [];
    return classes.includes(this.className);
  }

  get specificity() {
    return 10;
  }

  toCss() {
    return `.${this.className}`;
  }

  toString() {
    return `.${this.className}`;
  }
}

/**
 * Matches elements by x:Name
 */
export class NameSelector extends Selector {
  /**
   * @param {string} name - Element name to match
   */
  constructor(name) {
    super();
    this.name = name;
  }

  matches(element) {
    if (!element) return false;
    const elementName = element.getValue?.(NameProperty) || element.name;
    return elementName === this.name;
  }

  get specificity() {
    return 100;
  }

  toCss() {
    return `#${this.name}`;
  }

  toString() {
    return `#${this.name}`;
  }
}

/**
 * Matches elements by pseudo state (e.g., :hover, :pressed, :disabled)
 */
export class PseudoStateSelector extends Selector {
  /**
   * @param {Selector} baseSelector - Base selector to combine with
   * @param {string} state - Pseudo state name
   */
  constructor(baseSelector, state) {
    super();
    this.baseSelector = baseSelector;
    this.state = state;
  }

  matches(element) {
    if (!this.baseSelector.matches(element)) return false;
    const states = element.getValue?.(VisualStatesProperty) || [];
    return states.includes(this.state);
  }

  get specificity() {
    return this.baseSelector.specificity + 10;
  }

  toCss() {
    let baseCss = this.baseSelector.toCss();
    // If base selector is generic (universal), use empty string for base
    if (baseCss === null && this.baseSelector.constructor === Selector) {
      baseCss = '';
    }
    if (baseCss === null) return null;
    // Map XAML states to CSS pseudo-classes where possible
    const cssState = this.state.toLowerCase();
    return `${baseCss}:${cssState}`;
  }

  toString() {
    return `${this.baseSelector}:${this.state}`;
  }
}

/**
 * Matches elements that are descendants of another selector
 */
export class DescendantSelector extends Selector {
  /**
   * @param {Selector} ancestorSelector - Selector for ancestor
   * @param {Selector} descendantSelector - Selector for descendant
   */
  constructor(ancestorSelector, descendantSelector) {
    super();
    this.ancestorSelector = ancestorSelector;
    this.descendantSelector = descendantSelector;
  }

  matches(element) {
    if (!this.descendantSelector.matches(element)) return false;
    // Walk up the logical tree
    let parent = element._logicalParent || element.parent;
    while (parent) {
      if (this.ancestorSelector.matches(parent)) return true;
      parent = parent._logicalParent || parent.parent;
    }
    return false;
  }

  get specificity() {
    return this.ancestorSelector.specificity + this.descendantSelector.specificity;
  }

  toCss() {
    const ancestorCss = this.ancestorSelector.toCss();
    const descendantCss = this.descendantSelector.toCss();
    if (!ancestorCss || !descendantCss) return null;
    return `${ancestorCss} ${descendantCss}`;
  }

  toString() {
    return `${this.ancestorSelector} ${this.descendantSelector}`;
  }
}

/**
 * Matches elements that are direct children of another selector
 */
export class ChildSelector extends Selector {
  /**
   * @param {Selector} parentSelector - Selector for parent
   * @param {Selector} childSelector - Selector for child
   */
  constructor(parentSelector, childSelector) {
    super();
    this.parentSelector = parentSelector;
    this.childSelector = childSelector;
  }

  matches(element) {
    if (!this.childSelector.matches(element)) return false;
    const parent = element._logicalParent || element.parent;
    return parent && this.parentSelector.matches(parent);
  }

  get specificity() {
    return this.parentSelector.specificity + this.childSelector.specificity;
  }

  toCss() {
    const parentCss = this.parentSelector.toCss();
    const childCss = this.childSelector.toCss();
    if (!parentCss || !childCss) return null;
    return `${parentCss} > ${childCss}`;
  }

  toString() {
    return `${this.parentSelector} > ${this.childSelector}`;
  }
}

/**
 * Combines multiple selectors with AND logic
 */
export class AndSelector extends Selector {
  /**
   * @param {...Selector} selectors - Selectors to combine
   */
  constructor(...selectors) {
    super();
    this.selectors = selectors;
  }

  matches(element) {
    return this.selectors.every(s => s.matches(element));
  }

  get specificity() {
    return this.selectors.reduce((sum, s) => sum + s.specificity, 0);
  }

  toCss() {
    const parts = this.selectors.map(s => s.toCss());
    if (parts.some(p => p === null)) return null;
    return parts.join('');
  }

  toString() {
    return this.selectors.map(s => s.toString()).join('');
  }
}

/**
 * Combines multiple selectors with OR logic
 */
export class OrSelector extends Selector {
  /**
   * @param {...Selector} selectors - Selectors to combine
   */
  constructor(...selectors) {
    super();
    this.selectors = selectors;
  }

  matches(element) {
    return this.selectors.some(s => s.matches(element));
  }

  get specificity() {
    return Math.max(...this.selectors.map(s => s.specificity));
  }

  toCss() {
    const parts = this.selectors.map(s => s.toCss());
    if (parts.some(p => p === null)) return null;
    return parts.join(', ');
  }

  toString() {
    return this.selectors.map(s => s.toString()).join(', ');
  }
}

/**
 * Matches elements by property value
 */
export class PropertySelector extends Selector {
  /**
   * @param {DependencyProperty} property - Property to check
   * @param {*} value - Value to match
   */
  constructor(property, value) {
    super();
    this.property = property;
    this.value = value;
  }

  matches(element) {
    if (!element) return false;
    const actualValue = element.getValue?.(this.property);
    return actualValue === this.value;
  }

  get specificity() {
    return 10;
  }

  toCss() {
    // Property selectors generally can't be expressed in CSS
    return null;
  }

  toString() {
    return `[${this.property.name}=${this.value}]`;
  }
}

// ============================================================================
// Selector Parser
// ============================================================================

/**
 * Parse a selector string into a Selector object
 * @param {string} selectorString - Selector string (e.g., "Button.primary:hover")
 * @returns {Selector}
 */
export function parseSelector(selectorString) {
  const str = selectorString.trim();
  
  // Handle OR selectors (comma-separated)
  if (str.includes(',')) {
    const parts = str.split(',').map(p => parseSelector(p.trim()));
    return new OrSelector(...parts);
  }
  
  // Handle descendant selectors (space-separated, but not within pseudo-states)
  const descendantParts = str.split(/\s+(?![^:]*\))/);
  if (descendantParts.length > 1) {
    let result = parseSimpleSelector(descendantParts[0]);
    for (let i = 1; i < descendantParts.length; i++) {
      const part = descendantParts[i];
      if (part.startsWith('>')) {
        // Child selector
        const childStr = part.slice(1).trim() || descendantParts[++i];
        result = new ChildSelector(result, parseSimpleSelector(childStr));
      } else {
        result = new DescendantSelector(result, parseSimpleSelector(part));
      }
    }
    return result;
  }
  
  return parseSimpleSelector(str);
}

/**
 * Parse a simple selector (no combinators)
 * @param {string} str - Simple selector string
 * @returns {Selector}
 */
function parseSimpleSelector(str) {
  // Match patterns: TypeName, .className, #name, :state
  const parts = [];
  let remaining = str;
  
  // Extract type name (starts with capital letter or is at beginning without prefix)
  const typeMatch = remaining.match(/^([A-Z][a-zA-Z0-9]*)/);
  if (typeMatch) {
    parts.push(new TypeSelector(typeMatch[1]));
    remaining = remaining.slice(typeMatch[0].length);
  }
  
  // Extract class names
  const classMatches = remaining.matchAll(/\.([a-zA-Z][a-zA-Z0-9_-]*)/g);
  for (const match of classMatches) {
    parts.push(new ClassSelector(match[1]));
  }
  remaining = remaining.replace(/\.[a-zA-Z][a-zA-Z0-9_-]*/g, '');
  
  // Extract name selector
  const nameMatch = remaining.match(/#([a-zA-Z][a-zA-Z0-9_-]*)/);
  if (nameMatch) {
    parts.push(new NameSelector(nameMatch[1]));
    remaining = remaining.replace(/#[a-zA-Z][a-zA-Z0-9_-]*/, '');
  }
  
  // Extract pseudo states
  const stateMatches = remaining.matchAll(/:([a-zA-Z][a-zA-Z0-9_-]*)/g);
  const states = [];
  for (const match of stateMatches) {
    states.push(match[1]);
  }
  
  // Combine parts
  let result;
  if (parts.length === 0) {
    // Universal selector
    result = new Selector();
  } else if (parts.length === 1) {
    result = parts[0];
  } else {
    result = new AndSelector(...parts);
  }
  
  // Apply pseudo states
  for (const state of states) {
    result = new PseudoStateSelector(result, state);
  }
  
  return result;
}

// ============================================================================
// Setter and Trigger
// ============================================================================

/**
 * Sets a property value when a style is applied
 */
export class Setter {
  /**
   * @param {DependencyProperty|string} property - Property to set
   * @param {*} value - Value to set
   * @param {string} [targetName] - Optional target element name within template
   */
  constructor(property, value, targetName = null) {
    this.property = property;
    this.value = value;
    this.targetName = targetName;
  }

  /**
   * Apply this setter to an element
   * @param {DependencyObject} element
   */
  apply(element) {
    if (!element) return;
    
    let target = element;
    if (this.targetName) {
      // Find named element within template
      target = element.findName?.(this.targetName) || element;
    }
    
    if (this.property instanceof DependencyProperty) {
      target.setValue?.(this.property, this.value);
    } else if (typeof this.property === 'string') {
      // String property name - find DP by searching registered properties
      const dp = DependencyProperty.findProperty(this.property, target.constructor);
      if (dp) {
        target.setValue(dp, this.value);
      } else {
        target[this.property] = this.value;
      }
    }
  }

  /**
   * Remove this setter's value from an element
   * @param {DependencyObject} element
   */
  unapply(element) {
    if (!element) return;
    
    let target = element;
    if (this.targetName) {
      target = element.findName?.(this.targetName) || element;
    }
    
    let dp = this.property;
    if (typeof this.property === 'string') {
      dp = DependencyProperty.findProperty(this.property, target.constructor);
    }
    
    if (dp instanceof DependencyProperty) {
      target.clearValue?.(dp);
    }
  }
}

/**
 * Base class for triggers
 */
export class TriggerBase {
  constructor() {
    /** @type {Setter[]} */
    this.setters = [];
    /** @type {TriggerAction[]} */
    this.enterActions = [];
    /** @type {TriggerAction[]} */
    this.exitActions = [];
  }

  /**
   * Check if trigger condition is met
   * @param {DependencyObject} element
   * @returns {boolean}
   */
  isActive(element) {
    return false;
  }

  /**
   * Apply trigger setters to element
   * @param {DependencyObject} element
   */
  apply(element) {
    for (const setter of this.setters) {
      setter.apply(element);
    }
    for (const action of this.enterActions) {
      action.execute(element);
    }
  }

  /**
   * Remove trigger setters from element
   * @param {DependencyObject} element
   */
  unapply(element) {
    for (const setter of this.setters) {
      setter.unapply(element);
    }
    for (const action of this.exitActions) {
      action.execute(element);
    }
  }
}

/**
 * Trigger that activates when a property has a specific value
 */
export class Trigger extends TriggerBase {
  /**
   * @param {DependencyProperty|string} property - Property to watch
   * @param {*} value - Value that activates the trigger
   */
  constructor(property, value) {
    super();
    this.property = property;
    this.value = value;
  }

  isActive(element) {
    if (!element) return false;
    
    let actualValue;
    if (this.property instanceof DependencyProperty) {
      actualValue = element.getValue?.(this.property);
    } else {
      const dp = DependencyProperty.findProperty(this.property, element.constructor);
      if (dp) {
        actualValue = element.getValue(dp);
      } else {
        actualValue = element[this.property];
      }
    }
    
    return actualValue === this.value;
  }
}

/**
 * Trigger that activates based on data binding value
 */
export class DataTrigger extends TriggerBase {
  /**
   * @param {string} binding - Binding path
   * @param {*} value - Value that activates the trigger
   */
  constructor(binding, value) {
    super();
    this.binding = binding;
    this.value = value;
  }

  isActive(element) {
    if (!element) return false;
    
    // Get value from data context using binding path
    const dataContext = element.getValue?.(DataContextProperty) || element.dataContext;
    if (!dataContext) return false;
    
    const actualValue = getValueByPath(dataContext, this.binding);
    return actualValue === this.value;
  }
}

/**
 * Trigger that combines multiple triggers with AND logic
 */
export class MultiTrigger extends TriggerBase {
  constructor() {
    super();
    /** @type {Array<{property: DependencyProperty|string, value: *}>} */
    this.conditions = [];
  }

  isActive(element) {
    return this.conditions.every(condition => {
      let actualValue;
      if (condition.property instanceof DependencyProperty) {
        actualValue = element.getValue?.(condition.property);
      } else {
        const dp = DependencyProperty.findProperty(condition.property, element.constructor);
        if (dp) {
          actualValue = element.getValue(dp);
        } else {
          actualValue = element[condition.property];
        }
      }
      return actualValue === condition.value;
    });
  }
}

/**
 * Trigger that activates when an event fires
 */
export class EventTrigger extends TriggerBase {
  /**
   * @param {string} eventName - Name of the event
   */
  constructor(eventName) {
    super();
    this.eventName = eventName;
  }
}

/**
 * Base class for trigger actions
 */
export class TriggerAction {
  /**
   * Execute the action
   * @param {DependencyObject} element
   */
  execute(element) {}
}

// ============================================================================
// Style
// ============================================================================

/**
 * Represents a style that can be applied to elements
 */
export class Style {
  /**
   * @param {Selector|string} [selector] - Selector for implicit style targeting
   * @param {Style} [basedOn] - Base style to inherit from
   */
  constructor(selector = null, basedOn = null) {
    /** @type {Selector|null} */
    this.selector = typeof selector === 'string' ? parseSelector(selector) : selector;
    /** @type {Style|null} */
    this.basedOn = basedOn;
    /** @type {Setter[]} */
    this.setters = [];
    /** @type {TriggerBase[]} */
    this.triggers = [];
    /** @type {string|null} */
    this.targetType = null;
    /** @type {Map<DependencyObject, TriggerBase[]>} */
    this._activeTriggers = new Map();
  }

  /**
   * Add a setter to the style
   * @param {DependencyProperty|string} property
   * @param {*} value
   * @param {string} [targetName]
   * @returns {Style} this for chaining
   */
  addSetter(property, value, targetName = null) {
    this.setters.push(new Setter(property, value, targetName));
    return this;
  }

  /**
   * Add a trigger to the style
   * @param {TriggerBase} trigger
   * @returns {Style} this for chaining
   */
  addTrigger(trigger) {
    this.triggers.push(trigger);
    return this;
  }

  /**
   * Check if this style matches an element
   * @param {DependencyObject} element
   * @returns {boolean}
   */
  matches(element) {
    if (this.selector) {
      return this.selector.matches(element);
    }
    if (this.targetType) {
      return element.constructor.name === this.targetType;
    }
    return true;
  }

  /**
   * Apply this style to an element
   * @param {DependencyObject} element
   */
  apply(element) {
    // Apply base style first
    if (this.basedOn) {
      this.basedOn.apply(element);
    }
    
    // Apply setters
    for (const setter of this.setters) {
      setter.apply(element);
    }
    
    // Evaluate and apply triggers
    const activeTriggers = [];
    for (const trigger of this.triggers) {
      if (trigger.isActive(element)) {
        trigger.apply(element);
        activeTriggers.push(trigger);
      }
    }
    this._activeTriggers.set(element, activeTriggers);
  }

  /**
   * Remove this style from an element
   * @param {DependencyObject} element
   */
  unapply(element) {
    // Unapply active triggers
    const activeTriggers = this._activeTriggers.get(element) || [];
    for (const trigger of activeTriggers) {
      trigger.unapply(element);
    }
    this._activeTriggers.delete(element);
    
    // Unapply setters (in reverse order)
    for (let i = this.setters.length - 1; i >= 0; i--) {
      this.setters[i].unapply(element);
    }
    
    // Unapply base style
    if (this.basedOn) {
      this.basedOn.unapply(element);
    }
  }

  /**
   * Update triggers for an element (call when properties change)
   * @param {DependencyObject} element
   */
  updateTriggers(element) {
    const previousActive = this._activeTriggers.get(element) || [];
    const nowActive = [];
    
    for (const trigger of this.triggers) {
      const wasActive = previousActive.includes(trigger);
      const isActive = trigger.isActive(element);
      
      if (isActive && !wasActive) {
        trigger.apply(element);
        nowActive.push(trigger);
      } else if (!isActive && wasActive) {
        trigger.unapply(element);
      } else if (isActive) {
        nowActive.push(trigger);
      }
    }
    
    this._activeTriggers.set(element, nowActive);
  }

  /**
   * Convert to CSS rules if possible
   * @returns {string|null}
   */
  toCss() {
    if (!this.selector) return null;
    
    const cssSelector = this.selector.toCss();
    if (!cssSelector) return null;
    
    const declarations = [];
    for (const setter of this.setters) {
      const cssProperty = propertyToCss(setter.property);
      if (cssProperty) {
        declarations.push(`${cssProperty}: ${valueToCss(setter.value)};`);
      }
    }
    
    if (declarations.length === 0) return null;
    
    return `${cssSelector} {\n  ${declarations.join('\n  ')}\n}`;
  }
}

// ============================================================================
// Style Dictionary and Theme
// ============================================================================

/**
 * Collection of styles and resources
 */
export class ResourceDictionary {
  constructor() {
    /** @type {Map<string, *>} */
    this._resources = new Map();
    /** @type {ResourceDictionary[]} */
    this._mergedDictionaries = [];
    /** @type {Style[]} */
    this._implicitStyles = [];
  }

  /**
   * Get a resource by key
   * @param {string} key
   * @returns {*}
   */
  get(key) {
    // Check local resources first
    if (this._resources.has(key)) {
      return this._resources.get(key);
    }
    
    // Check merged dictionaries (in reverse order - last wins)
    for (let i = this._mergedDictionaries.length - 1; i >= 0; i--) {
      const value = this._mergedDictionaries[i].get(key);
      if (value !== undefined) {
        return value;
      }
    }
    
    return undefined;
  }

  /**
   * Set a resource
   * @param {string} key
   * @param {*} value
   */
  set(key, value) {
    this._resources.set(key, value);
    
    // Track implicit styles
    if (value instanceof Style && !key.startsWith('_')) {
      this._implicitStyles.push(value);
    }
  }

  /**
   * Check if resource exists
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    if (this._resources.has(key)) return true;
    return this._mergedDictionaries.some(d => d.has(key));
  }

  /**
   * Add a merged dictionary
   * @param {ResourceDictionary} dictionary
   */
  addMergedDictionary(dictionary) {
    this._mergedDictionaries.push(dictionary);
  }

  /**
   * Get all keys
   * @returns {string[]}
   */
  keys() {
    const keys = new Set(this._resources.keys());
    for (const dict of this._mergedDictionaries) {
      for (const key of dict.keys()) {
        keys.add(key);
      }
    }
    return Array.from(keys);
  }

  /**
   * Get all implicit styles that match an element
   * @param {DependencyObject} element
   * @returns {Style[]}
   */
  getImplicitStyles(element) {
    const styles = [];
    
    // Check merged dictionaries first
    for (const dict of this._mergedDictionaries) {
      styles.push(...dict.getImplicitStyles(element));
    }
    
    // Then check local styles
    for (const style of this._implicitStyles) {
      if (style.matches(element)) {
        styles.push(style);
      }
    }
    
    return styles;
  }

  /**
   * Clear all resources
   */
  clear() {
    this._resources.clear();
    this._mergedDictionaries = [];
    this._implicitStyles = [];
  }
}

/**
 * Theme dictionary with theme-specific resources
 */
export class ThemeDictionary extends ResourceDictionary {
  /**
   * @param {string} themeName - Name of the theme (e.g., 'Light', 'Dark')
   */
  constructor(themeName) {
    super();
    this.themeName = themeName;
  }
}

/**
 * Theme manager that handles theme switching
 */
export class ThemeManager {
  constructor() {
    /** @type {Map<string, ThemeDictionary>} */
    this._themes = new Map();
    /** @type {string|null} */
    this._currentTheme = null;
    /** @type {Set<Function>} */
    this._listeners = new Set();
    /** @type {CSSStyleSheet|null} */
    this._styleSheet = null;
  }

  /**
   * Register a theme
   * @param {ThemeDictionary} theme
   */
  registerTheme(theme) {
    this._themes.set(theme.themeName, theme);
  }

  /**
   * Get the current theme dictionary
   * @returns {ThemeDictionary|null}
   */
  get currentTheme() {
    return this._currentTheme ? this._themes.get(this._currentTheme) : null;
  }

  /**
   * Get current theme name
   * @returns {string|null}
   */
  get currentThemeName() {
    return this._currentTheme;
  }

  /**
   * Switch to a different theme
   * @param {string} themeName
   */
  setTheme(themeName) {
    if (!this._themes.has(themeName)) {
      throw new Error(`Theme '${themeName}' is not registered`);
    }
    
    const oldTheme = this._currentTheme;
    this._currentTheme = themeName;
    
    // Update CSS stylesheet
    this._updateStyleSheet();
    
    // Notify listeners
    for (const listener of this._listeners) {
      listener(themeName, oldTheme);
    }
  }

  /**
   * Add a theme change listener
   * @param {Function} listener - Callback(newTheme, oldTheme)
   * @returns {Function} Unsubscribe function
   */
  addListener(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  /**
   * Get a resource from current theme
   * @param {string} key
   * @returns {*}
   */
  getResource(key) {
    return this.currentTheme?.get(key);
  }

  /**
   * Update the adopted CSS stylesheet
   */
  _updateStyleSheet() {
    const theme = this.currentTheme;
    if (!theme) return;
    
    const cssRules = [];
    
    // Generate CSS from theme styles
    for (const key of theme.keys()) {
      const value = theme.get(key);
      if (value instanceof Style) {
        const css = value.toCss();
        if (css) {
          cssRules.push(css);
        }
      }
    }
    
    // Generate CSS variables for resources
    const variables = [];
    for (const key of theme.keys()) {
      const value = theme.get(key);
      if (!(value instanceof Style) && isCssCompatible(value)) {
        variables.push(`--${key}: ${valueToCss(value)};`);
      }
    }
    
    if (variables.length > 0) {
      cssRules.unshift(`:root {\n  ${variables.join('\n  ')}\n}`);
    }
    
    // Apply to stylesheet
    if (typeof CSSStyleSheet !== 'undefined' && 'replaceSync' in CSSStyleSheet.prototype) {
      if (!this._styleSheet) {
        this._styleSheet = new CSSStyleSheet();
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, this._styleSheet];
      }
      this._styleSheet.replaceSync(cssRules.join('\n\n'));
    }
  }
}

// ============================================================================
// Style Engine
// ============================================================================

/**
 * Main styling engine that manages style application
 */
export class StyleEngine {
  constructor() {
    /** @type {ResourceDictionary} */
    this.applicationResources = new ResourceDictionary();
    /** @type {ThemeManager} */
    this.themeManager = new ThemeManager();
    /** @type {Map<DependencyObject, Style[]>} */
    this._appliedStyles = new Map();
    /** @type {CSSStyleSheet|null} */
    this._styleSheet = null;
  }

  /**
   * Apply styles to an element
   * @param {DependencyObject} element
   */
  applyStyles(element) {
    // Get all applicable styles
    const styles = this._collectStyles(element);
    
    // Sort by specificity
    styles.sort((a, b) => {
      const specA = a.selector?.specificity || 0;
      const specB = b.selector?.specificity || 0;
      return specA - specB;
    });
    
    // Apply styles
    for (const style of styles) {
      style.apply(element);
    }
    
    this._appliedStyles.set(element, styles);
  }

  /**
   * Remove all styles from an element
   * @param {DependencyObject} element
   */
  removeStyles(element) {
    const styles = this._appliedStyles.get(element) || [];
    
    // Unapply in reverse order
    for (let i = styles.length - 1; i >= 0; i--) {
      styles[i].unapply(element);
    }
    
    this._appliedStyles.delete(element);
  }

  /**
   * Update styles for an element (call when element properties change)
   * @param {DependencyObject} element
   */
  updateStyles(element) {
    const styles = this._appliedStyles.get(element) || [];
    for (const style of styles) {
      style.updateTriggers(element);
    }
  }

  /**
   * Collect all styles that apply to an element
   * @param {DependencyObject} element
   * @returns {Style[]}
   */
  _collectStyles(element) {
    const styles = [];
    
    // Get explicit style
    const explicitStyle = element.getValue?.(StyleProperty) || element.style;
    if (explicitStyle instanceof Style) {
      styles.push(explicitStyle);
    }
    
    // Get implicit styles from theme
    const themeStyles = this.themeManager.currentTheme?.getImplicitStyles(element) || [];
    styles.push(...themeStyles);
    
    // Get implicit styles from application resources
    styles.push(...this.applicationResources.getImplicitStyles(element));
    
    // Get implicit styles from element's resource chain
    let current = element;
    while (current) {
      const resources = current.getValue?.(ResourcesProperty) || current.resources;
      if (resources instanceof ResourceDictionary) {
        styles.push(...resources.getImplicitStyles(element));
      }
      current = current._logicalParent || current.parent;
    }
    
    return styles;
  }

  /**
   * Compile styles to CSS stylesheet
   * @param {Style[]} styles
   * @returns {string}
   */
  compileToCss(styles) {
    const cssRules = [];
    
    for (const style of styles) {
      const css = style.toCss();
      if (css) {
        cssRules.push(css);
      }
    }
    
    return cssRules.join('\n\n');
  }

  /**
   * Create and adopt a CSS stylesheet from styles
   * @param {Style[]} styles
   */
  adoptStyles(styles) {
    const css = this.compileToCss(styles);
    
    if (typeof CSSStyleSheet !== 'undefined' && 'replaceSync' in CSSStyleSheet.prototype) {
      if (!this._styleSheet) {
        this._styleSheet = new CSSStyleSheet();
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, this._styleSheet];
      }
      this._styleSheet.replaceSync(css);
    }
  }
}

// ============================================================================
// Dynamic Resource Support
// ============================================================================

/**
 * Represents a dynamic resource reference that updates when resource changes
 */
export class DynamicResource {
  /**
   * @param {string} resourceKey - Key of the resource
   */
  constructor(resourceKey) {
    this.resourceKey = resourceKey;
    /** @type {Set<{element: DependencyObject, property: DependencyProperty}>} */
    this._bindings = new Set();
  }

  /**
   * Bind this resource to an element property
   * @param {DependencyObject} element
   * @param {DependencyProperty} property
   * @param {StyleEngine} engine
   */
  bind(element, property, engine) {
    this._bindings.add({ element, property });
    
    // Set initial value
    const value = this._resolve(element, engine);
    if (value !== undefined) {
      element.setValue(property, value);
    }
  }

  /**
   * Update all bound elements
   * @param {StyleEngine} engine
   */
  update(engine) {
    for (const { element, property } of this._bindings) {
      const value = this._resolve(element, engine);
      if (value !== undefined) {
        element.setValue(property, value);
      }
    }
  }

  /**
   * Resolve the resource value
   * @param {DependencyObject} element
   * @param {StyleEngine} engine
   * @returns {*}
   */
  _resolve(element, engine) {
    // Check theme first
    let value = engine.themeManager.getResource(this.resourceKey);
    if (value !== undefined) return value;
    
    // Check application resources
    value = engine.applicationResources.get(this.resourceKey);
    if (value !== undefined) return value;
    
    // Walk up resource chain
    let current = element;
    while (current) {
      const resources = current.getValue?.(ResourcesProperty) || current.resources;
      if (resources instanceof ResourceDictionary) {
        value = resources.get(this.resourceKey);
        if (value !== undefined) return value;
      }
      current = current._logicalParent || current.parent;
    }
    
    return undefined;
  }
}

/**
 * Represents a static resource reference (resolved once at load time)
 */
export class StaticResource {
  /**
   * @param {string} resourceKey
   */
  constructor(resourceKey) {
    this.resourceKey = resourceKey;
  }

  /**
   * Resolve the resource value
   * @param {DependencyObject} element
   * @param {StyleEngine} engine
   * @returns {*}
   */
  resolve(element, engine) {
    // Check theme first
    let value = engine.themeManager.getResource(this.resourceKey);
    if (value !== undefined) return value;
    
    // Check application resources
    value = engine.applicationResources.get(this.resourceKey);
    if (value !== undefined) return value;
    
    // Walk up resource chain
    let current = element;
    while (current) {
      const resources = current.getValue?.(ResourcesProperty) || current.resources;
      if (resources instanceof ResourceDictionary) {
        value = resources.get(this.resourceKey);
        if (value !== undefined) return value;
      }
      current = current._logicalParent || current.parent;
    }
    
    return undefined;
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get a value from an object by property path
 * @param {object} obj
 * @param {string} path
 * @returns {*}
 */
function getValueByPath(obj, path) {
  const parts = path.split('.');
  let current = obj;
  for (const part of parts) {
    if (current == null) return undefined;
    current = current[part];
  }
  return current;
}

/**
 * Convert a property to CSS property name
 * @param {DependencyProperty|string} property
 * @returns {string|null}
 */
function propertyToCss(property) {
  const name = property instanceof DependencyProperty ? property.name : property;
  
  // Map common XAML properties to CSS
  const mapping = {
    'Width': 'width',
    'Height': 'height',
    'MinWidth': 'min-width',
    'MaxWidth': 'max-width',
    'MinHeight': 'min-height',
    'MaxHeight': 'max-height',
    'Margin': 'margin',
    'Padding': 'padding',
    'Background': 'background',
    'Foreground': 'color',
    'FontSize': 'font-size',
    'FontFamily': 'font-family',
    'FontWeight': 'font-weight',
    'FontStyle': 'font-style',
    'Opacity': 'opacity',
    'Visibility': 'visibility',
    'BorderBrush': 'border-color',
    'BorderThickness': 'border-width',
    'CornerRadius': 'border-radius',
    'HorizontalAlignment': 'justify-self',
    'VerticalAlignment': 'align-self',
  };
  
  return mapping[name] || null;
}

/**
 * Convert a value to CSS value
 * @param {*} value
 * @returns {string}
 */
function valueToCss(value) {
  if (value == null) return 'initial';
  if (typeof value === 'number') return `${value}px`;
  if (typeof value === 'string') return value;
  if (value.toCss) return value.toCss();
  if (value.toString) return value.toString();
  return String(value);
}

/**
 * Check if a value can be represented in CSS
 * @param {*} value
 * @returns {boolean}
 */
function isCssCompatible(value) {
  return typeof value === 'string' || 
         typeof value === 'number' ||
         (value && typeof value.toCss === 'function');
}

// ============================================================================
// Dependency Properties for Styling
// ============================================================================

/** Style classes attached property */
export const StyleClassesProperty = DependencyProperty.register(
  'StyleClasses',
  DependencyObject,
  { defaultValue: [] }
);

/** Element name property */
export const NameProperty = DependencyProperty.register(
  'Name',
  DependencyObject,
  { defaultValue: null }
);

/** Visual states property */
export const VisualStatesProperty = DependencyProperty.register(
  'VisualStates',
  DependencyObject,
  { defaultValue: [] }
);

/** Style property */
export const StyleProperty = DependencyProperty.register(
  'Style',
  DependencyObject,
  { defaultValue: null }
);

/** Resources property */
export const ResourcesProperty = DependencyProperty.register(
  'Resources',
  DependencyObject,
  { defaultValue: null }
);

/** DataContext property (referenced for DataTrigger) */
export const DataContextProperty = DependencyProperty.register(
  'DataContext',
  DependencyObject,
  { defaultValue: null, inherits: true }
);

// ============================================================================
// Global Style Engine Instance
// ============================================================================

/** Global style engine singleton */
export const styleEngine = new StyleEngine();
