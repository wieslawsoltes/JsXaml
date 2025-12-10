
/**
 * @typedef {Object} DependencyPropertyMetadata
 * @property {*} [defaultValue] - Default value for the property
 * @property {boolean} [inherits] - Whether value inherits down the tree
 * @property {boolean} [affectsMeasure] - Whether changes trigger measure
 * @property {boolean} [affectsArrange] - Whether changes trigger arrange
 * @property {boolean} [affectsRender] - Whether changes trigger render
 * @property {function(*): boolean} [validate] - Validation callback
 * @property {function(*, DependencyObject): *} [coerce] - Coercion callback
 * @property {function(DependencyObject, DependencyPropertyChangedEventArgs): void} [propertyChanged] - Change callback
 */

/**
 * @typedef {Object} DependencyPropertyChangedEventArgs
 * @property {DependencyProperty} property
 * @property {*} oldValue
 * @property {*} newValue
 */

let propertyIdCounter = 0;

/**
 * Value precedence levels (higher number = higher priority)
 */
export const ValuePrecedence = {
  Default: 0,
  Inherited: 1,
  Theme: 2,
  Template: 3,
  StyleSetter: 4,
  StyleTrigger: 5,
  Local: 6,
  Animation: 7,
};

/**
 * Represents a dependency property definition
 */
export class DependencyProperty {
  /** @type {number} */
  #id;
  /** @type {string} */
  #name;
  /** @type {Function} */
  #ownerType;
  /** @type {DependencyPropertyMetadata} */
  #metadata;
  /** @type {boolean} */
  #isReadOnly;
  /** @type {boolean} */
  #isAttached;

  /**
   * @param {string} name
   * @param {Function} ownerType
   * @param {DependencyPropertyMetadata} metadata
   * @param {boolean} isReadOnly
   * @param {boolean} isAttached
   */
  constructor(name, ownerType, metadata, isReadOnly = false, isAttached = false) {
    this.#id = ++propertyIdCounter;
    this.#name = name;
    this.#ownerType = ownerType;
    this.#metadata = { ...metadata };
    this.#isReadOnly = isReadOnly;
    this.#isAttached = isAttached;
  }

  get id() {
    return this.#id;
  }
  get name() {
    return this.#name;
  }
  get ownerType() {
    return this.#ownerType;
  }
  get metadata() {
    return this.#metadata;
  }
  get isReadOnly() {
    return this.#isReadOnly;
  }
  get isAttached() {
    return this.#isAttached;
  }

  /**
   * Register a new dependency property
   * @param {string} name
   * @param {Function} ownerType
   * @param {DependencyPropertyMetadata} [metadata]
   * @returns {DependencyProperty}
   */
  static register(name, ownerType, metadata = {}) {
    const dp = new DependencyProperty(name, ownerType, metadata, false, false);
    DependencyPropertyRegistry.register(dp);
    return dp;
  }

  /**
   * Register a read-only dependency property
   * @param {string} name
   * @param {Function} ownerType
   * @param {DependencyPropertyMetadata} [metadata]
   * @returns {{ property: DependencyProperty, key: DependencyPropertyKey }}
   */
  static registerReadOnly(name, ownerType, metadata = {}) {
    const dp = new DependencyProperty(name, ownerType, metadata, true, false);
    const key = new DependencyPropertyKey(dp);
    DependencyPropertyRegistry.register(dp);
    return { property: dp, key };
  }

  /**
   * Register an attached dependency property
   * @param {string} name
   * @param {Function} ownerType
   * @param {DependencyPropertyMetadata} [metadata]
   * @returns {DependencyProperty}
   */
  static registerAttached(name, ownerType, metadata = {}) {
    const dp = new DependencyProperty(name, ownerType, metadata, false, true);
    DependencyPropertyRegistry.register(dp);
    return dp;
  }

  /**
   * Register an attached read-only dependency property
   * @param {string} name
   * @param {Function} ownerType
   * @param {DependencyPropertyMetadata} [metadata]
   * @returns {{ property: DependencyProperty, key: DependencyPropertyKey }}
   */
  static registerAttachedReadOnly(name, ownerType, metadata = {}) {
    const dp = new DependencyProperty(name, ownerType, metadata, true, true);
    const key = new DependencyPropertyKey(dp);
    DependencyPropertyRegistry.register(dp);
    return { property: dp, key };
  }

  /**
   * Find a dependency property by name on a type
   * @param {string} name - Property name
   * @param {Function} ownerType - Type to search on
   * @returns {DependencyProperty|null}
   */
  static findProperty(name, ownerType) {
    return DependencyPropertyRegistry.find(ownerType, name);
  }
}

/**
 * Key for setting read-only dependency properties
 */
export class DependencyPropertyKey {
  /** @type {DependencyProperty} */
  #property;

  constructor(property) {
    this.#property = property;
  }

  get property() {
    return this.#property;
  }
}

/**
 * Global registry for dependency properties
 */
class DependencyPropertyRegistryClass {
  /** @type {Map<string, DependencyProperty>} */
  #properties = new Map();

  /**
   * @param {DependencyProperty} property
   */
  register(property) {
    const key = this.#makeKey(property.ownerType, property.name);
    if (this.#properties.has(key)) {
      throw new Error(`Property '${property.name}' already registered on '${property.ownerType?.name}'`);
    }
    this.#properties.set(key, property);
  }

  /**
   * @param {Function} ownerType
   * @param {string} name
   * @returns {DependencyProperty|null}
   */
  find(ownerType, name) {
    // Walk up the prototype chain to find inherited properties
    let type = ownerType;
    while (type) {
      const key = this.#makeKey(type, name);
      const dp = this.#properties.get(key);
      if (dp) return dp;
      type = Object.getPrototypeOf(type);
      if (type === Function.prototype) break;
    }
    return null;
  }

  /**
   * @param {Function} ownerType
   * @param {string} name
   * @returns {string}
   */
  #makeKey(ownerType, name) {
    const typeName = ownerType?.name ?? "unknown";
    return `${typeName}::${name}`;
  }

  clear() {
    this.#properties.clear();
  }
}

export const DependencyPropertyRegistry = new DependencyPropertyRegistryClass();

/**
 * Stores property values with precedence tracking
 */
class PropertyValueStore {
  /** @type {Map<number, Map<number, *>>} property id -> (precedence -> value) */
  #values = new Map();

  /**
   * Set a value at a specific precedence level
   * @param {DependencyProperty} property
   * @param {*} value
   * @param {number} precedence
   */
  setValue(property, value, precedence) {
    let propValues = this.#values.get(property.id);
    if (!propValues) {
      propValues = new Map();
      this.#values.set(property.id, propValues);
    }
    propValues.set(precedence, value);
  }

  /**
   * Clear a value at a specific precedence level
   * @param {DependencyProperty} property
   * @param {number} precedence
   * @returns {boolean}
   */
  clearValue(property, precedence) {
    const propValues = this.#values.get(property.id);
    if (!propValues) return false;
    return propValues.delete(precedence);
  }

  /**
   * Get the effective value (highest precedence wins)
   * @param {DependencyProperty} property
   * @returns {{ value: *, precedence: number } | null}
   */
  getEffectiveValue(property) {
    const propValues = this.#values.get(property.id);
    if (!propValues || propValues.size === 0) return null;

    let highestPrecedence = -1;
    let effectiveValue = undefined;

    for (const [precedence, value] of propValues) {
      if (precedence > highestPrecedence) {
        highestPrecedence = precedence;
        effectiveValue = value;
      }
    }

    return highestPrecedence >= 0 ? { value: effectiveValue, precedence: highestPrecedence } : null;
  }

  /**
   * Check if a value exists at a specific precedence
   * @param {DependencyProperty} property
   * @param {number} precedence
   * @returns {boolean}
   */
  hasValueAt(property, precedence) {
    const propValues = this.#values.get(property.id);
    return propValues?.has(precedence) ?? false;
  }

  /**
   * Get value at a specific precedence level
   * @param {DependencyProperty} property
   * @param {number} precedence
   * @returns {*}
   */
  getValueAt(property, precedence) {
    const propValues = this.#values.get(property.id);
    return propValues?.get(precedence);
  }

  clear() {
    this.#values.clear();
  }
}

/**
 * Base class for objects with dependency properties
 */
export class DependencyObject {
  /** @type {PropertyValueStore} */
  #valueStore = new PropertyValueStore();

  /** @type {Map<number, *>} cached coerced values */
  #coercedValues = new Map();

  /** @type {Set<function(DependencyPropertyChangedEventArgs): void>} */
  #propertyChangedHandlers = new Set();

  /** @type {DependencyObject|null} */
  #inheritanceParent = null;

  /**
   * Get the value of a dependency property
   * @param {DependencyProperty} property
   * @returns {*}
   */
  getValue(property) {
    // Check for cached coerced value
    if (this.#coercedValues.has(property.id)) {
      return this.#coercedValues.get(property.id);
    }

    // Get from local store
    const stored = this.#valueStore.getEffectiveValue(property);
    if (stored !== null) {
      return this.#applyCoercion(property, stored.value);
    }

    // Check inheritance
    if (property.metadata.inherits && this.#inheritanceParent) {
      return this.#inheritanceParent.getValue(property);
    }

    // Return default
    return property.metadata.defaultValue;
  }

  /**
   * Set the value of a dependency property (local value)
   * @param {DependencyProperty} property
   * @param {*} value
   */
  setValue(property, value) {
    this.setValueWithPrecedence(property, value, ValuePrecedence.Local);
  }

  /**
   * Set value with a specific precedence level
   * @param {DependencyProperty} property
   * @param {*} value
   * @param {number} precedence
   */
  setValueWithPrecedence(property, value, precedence) {
    if (property.isReadOnly && precedence !== ValuePrecedence.Local) {
      throw new Error(`Cannot set read-only property '${property.name}' without key`);
    }

    // Validate
    if (property.metadata.validate && !property.metadata.validate(value)) {
      throw new Error(`Invalid value '${value}' for property '${property.name}'`);
    }

    const oldValue = this.getValue(property);

    // Store the value
    this.#valueStore.setValue(property, value, precedence);

    // Clear cached coercion
    this.#coercedValues.delete(property.id);

    const newValue = this.getValue(property);

    // Notify if changed
    if (!Object.is(oldValue, newValue)) {
      this.#notifyPropertyChanged(property, oldValue, newValue);
    }
  }

  /**
   * Set a read-only property value using its key
   * @param {DependencyPropertyKey} key
   * @param {*} value
   */
  setValueWithKey(key, value) {
    this.setValueWithPrecedence(key.property, value, ValuePrecedence.Local);
  }

  /**
   * Clear the local value of a property
   * @param {DependencyProperty} property
   */
  clearValue(property) {
    const oldValue = this.getValue(property);
    this.#valueStore.clearValue(property, ValuePrecedence.Local);
    this.#coercedValues.delete(property.id);
    const newValue = this.getValue(property);

    if (!Object.is(oldValue, newValue)) {
      this.#notifyPropertyChanged(property, oldValue, newValue);
    }
  }

  /**
   * Check if a local value is set
   * @param {DependencyProperty} property
   * @returns {boolean}
   */
  hasLocalValue(property) {
    return this.#valueStore.hasValueAt(property, ValuePrecedence.Local);
  }

  /**
   * Get the local value only (not inherited or default)
   * @param {DependencyProperty} property
   * @returns {*}
   */
  getLocalValue(property) {
    return this.#valueStore.getValueAt(property, ValuePrecedence.Local);
  }

  /**
   * Add a property changed handler
   * @param {function(DependencyPropertyChangedEventArgs): void} handler
   */
  addPropertyChangedHandler(handler) {
    this.#propertyChangedHandlers.add(handler);
  }

  /**
   * Remove a property changed handler
   * @param {function(DependencyPropertyChangedEventArgs): void} handler
   */
  removePropertyChangedHandler(handler) {
    this.#propertyChangedHandlers.delete(handler);
  }

  /**
   * Set the inheritance parent for this object
   * @param {DependencyObject|null} parent
   */
  setInheritanceParent(parent) {
    this.#inheritanceParent = parent;
  }

  /**
   * Get the inheritance parent
   * @returns {DependencyObject|null}
   */
  getInheritanceParent() {
    return this.#inheritanceParent;
  }

  /**
   * @param {DependencyProperty} property
   * @param {*} value
   * @returns {*}
   */
  #applyCoercion(property, value) {
    if (!property.metadata.coerce) {
      return value;
    }

    const coerced = property.metadata.coerce(value, this);
    this.#coercedValues.set(property.id, coerced);
    return coerced;
  }

  /**
   * @param {DependencyProperty} property
   * @param {*} oldValue
   * @param {*} newValue
   */
  #notifyPropertyChanged(property, oldValue, newValue) {
    const args = { property, oldValue, newValue };

    // Call the metadata callback
    if (property.metadata.propertyChanged) {
      property.metadata.propertyChanged(this, args);
    }

    // Notify all handlers
    for (const handler of this.#propertyChangedHandlers) {
      handler(args);
    }
  }
}
