/**
 * @fileoverview JsXaml Data Binding and Commands System
 * Implements binding engine with property paths, converters, and commands
 */

import { DependencyProperty, DependencyObject } from './dependency-property.js';

// ============================================================================
// Binding Enums
// ============================================================================

/**
 * Specifies the direction of data flow in a binding
 */
export const BindingMode = {
  /** Updates target when source changes */
  OneWay: 'OneWay',
  /** Updates both target and source when either changes */
  TwoWay: 'TwoWay',
  /** Updates target once when binding is created */
  OneTime: 'OneTime',
  /** Updates source when target changes */
  OneWayToSource: 'OneWayToSource',
  /** Uses default mode for the property */
  Default: 'Default',
};

/**
 * Specifies when to update the binding source
 */
export const UpdateSourceTrigger = {
  /** Update source when target property changes */
  PropertyChanged: 'PropertyChanged',
  /** Update source when target loses focus */
  LostFocus: 'LostFocus',
  /** Update source only when explicitly called */
  Explicit: 'Explicit',
  /** Use default trigger for the property */
  Default: 'Default',
};

/**
 * Specifies the type of relative source
 */
export const RelativeSourceMode = {
  /** Find ancestor of specified type */
  FindAncestor: 'FindAncestor',
  /** Self reference */
  Self: 'Self',
  /** Templated parent */
  TemplatedParent: 'TemplatedParent',
  /** Previous data in data-bound collection */
  PreviousData: 'PreviousData',
};

// ============================================================================
// Property Path Parser
// ============================================================================

/**
 * Represents a segment in a property path
 */
class PathSegment {
  /**
   * @param {string} name - Property name
   * @param {number|string|null} index - Array/indexer index if applicable
   */
  constructor(name, index = null) {
    this.name = name;
    this.index = index;
  }
}

/**
 * Parsed property path for efficient evaluation
 */
export class PropertyPath {
  /**
   * @param {string} path - Property path string (e.g., "User.Address.City" or "Items[0].Name")
   */
  constructor(path) {
    this.path = path;
    this.segments = this._parse(path);
  }

  /**
   * Parse path string into segments
   * @param {string} path
   * @returns {PathSegment[]}
   */
  _parse(path) {
    if (!path) return [];
    
    const segments = [];
    // Match property names and optional indexers: Name, Name[0], Name["key"]
    const regex = /([a-zA-Z_$][a-zA-Z0-9_$]*)\s*(?:\[([^\]]+)\])?/g;
    let match;
    
    while ((match = regex.exec(path)) !== null) {
      const name = match[1];
      let index = null;
      
      if (match[2] !== undefined) {
        const indexStr = match[2].trim();
        // Check if it's a number or string
        if (/^\d+$/.test(indexStr)) {
          index = parseInt(indexStr, 10);
        } else if (/^["'].*["']$/.test(indexStr)) {
          index = indexStr.slice(1, -1);
        } else {
          index = indexStr;
        }
      }
      
      segments.push(new PathSegment(name, index));
    }
    
    return segments;
  }

  /**
   * Get value from object following the path
   * @param {object} source
   * @returns {*}
   */
  getValue(source) {
    if (!source || this.segments.length === 0) return undefined;
    
    let current = source;
    
    for (const segment of this.segments) {
      if (current == null) return undefined;
      
      // Get property value
      if (current instanceof DependencyObject) {
        const dp = DependencyProperty.findProperty(segment.name, current.constructor);
        if (dp) {
          current = current.getValue(dp);
        } else {
          current = current[segment.name];
        }
      } else {
        current = current[segment.name];
      }
      
      // Apply indexer if present
      if (segment.index !== null && current != null) {
        current = current[segment.index];
      }
    }
    
    return current;
  }

  /**
   * Set value on object following the path
   * @param {object} source
   * @param {*} value
   * @returns {boolean} True if successful
   */
  setValue(source, value) {
    if (!source || this.segments.length === 0) return false;
    
    let current = source;
    
    // Navigate to the parent of the final property
    for (let i = 0; i < this.segments.length - 1; i++) {
      const segment = this.segments[i];
      if (current == null) return false;
      
      if (current instanceof DependencyObject) {
        const dp = DependencyProperty.findProperty(segment.name, current.constructor);
        if (dp) {
          current = current.getValue(dp);
        } else {
          current = current[segment.name];
        }
      } else {
        current = current[segment.name];
      }
      
      if (segment.index !== null && current != null) {
        current = current[segment.index];
      }
    }
    
    if (current == null) return false;
    
    // Set the final property
    const lastSegment = this.segments[this.segments.length - 1];
    
    if (lastSegment.index !== null) {
      // First get the container, then set the indexed value
      let container;
      if (current instanceof DependencyObject) {
        const dp = DependencyProperty.findProperty(lastSegment.name, current.constructor);
        container = dp ? current.getValue(dp) : current[lastSegment.name];
      } else {
        container = current[lastSegment.name];
      }
      if (container != null) {
        container[lastSegment.index] = value;
        return true;
      }
      return false;
    }
    
    if (current instanceof DependencyObject) {
      const dp = DependencyProperty.findProperty(lastSegment.name, current.constructor);
      if (dp) {
        current.setValue(dp, value);
        return true;
      }
    }
    
    current[lastSegment.name] = value;
    return true;
  }

  /**
   * Get the leaf property name
   * @returns {string|null}
   */
  get leafName() {
    if (this.segments.length === 0) return null;
    return this.segments[this.segments.length - 1].name;
  }

  toString() {
    return this.path;
  }
}

// ============================================================================
// Value Converter
// ============================================================================

/**
 * Interface for value converters
 * @interface
 */
export class IValueConverter {
  /**
   * Convert value from source to target
   * @param {*} value - Source value
   * @param {*} targetType - Target type
   * @param {*} parameter - Converter parameter
   * @param {string} culture - Culture info
   * @returns {*}
   */
  convert(value, targetType, parameter, culture) {
    return value;
  }

  /**
   * Convert value from target back to source
   * @param {*} value - Target value
   * @param {*} targetType - Source type
   * @param {*} parameter - Converter parameter
   * @param {string} culture - Culture info
   * @returns {*}
   */
  convertBack(value, targetType, parameter, culture) {
    return value;
  }
}

/**
 * Converter that negates boolean values
 */
export class BooleanNegationConverter extends IValueConverter {
  convert(value) {
    return !value;
  }

  convertBack(value) {
    return !value;
  }
}

/**
 * Converter that converts null to visibility
 */
export class NullToVisibilityConverter extends IValueConverter {
  convert(value, targetType, parameter) {
    const invert = parameter === 'invert';
    const isNull = value == null;
    return invert ? isNull : !isNull;
  }
}

/**
 * Converter that formats strings
 */
export class StringFormatConverter extends IValueConverter {
  convert(value, targetType, parameter) {
    if (!parameter || value == null) return value;
    return parameter.replace('{0}', String(value));
  }
}

/**
 * Multi-value converter interface
 */
export class IMultiValueConverter {
  /**
   * Convert multiple values to single value
   * @param {*[]} values
   * @param {*} targetType
   * @param {*} parameter
   * @param {string} culture
   * @returns {*}
   */
  convert(values, targetType, parameter, culture) {
    return values[0];
  }

  /**
   * Convert single value back to multiple values
   * @param {*} value
   * @param {*[]} targetTypes
   * @param {*} parameter
   * @param {string} culture
   * @returns {*[]}
   */
  convertBack(value, targetTypes, parameter, culture) {
    return [value];
  }
}

// ============================================================================
// Relative Source
// ============================================================================

/**
 * Specifies a relative source for binding
 */
export class RelativeSource {
  /**
   * @param {string} mode - RelativeSourceMode
   * @param {Function|string} [ancestorType] - Type to find when using FindAncestor
   * @param {number} [ancestorLevel] - Level of ancestor (1 = first)
   */
  constructor(mode, ancestorType = null, ancestorLevel = 1) {
    this.mode = mode;
    this.ancestorType = ancestorType;
    this.ancestorLevel = ancestorLevel;
  }

  /**
   * Create a Self relative source
   * @returns {RelativeSource}
   */
  static get Self() {
    return new RelativeSource(RelativeSourceMode.Self);
  }

  /**
   * Create a TemplatedParent relative source
   * @returns {RelativeSource}
   */
  static get TemplatedParent() {
    return new RelativeSource(RelativeSourceMode.TemplatedParent);
  }

  /**
   * Create a FindAncestor relative source
   * @param {Function|string} ancestorType
   * @param {number} [ancestorLevel]
   * @returns {RelativeSource}
   */
  static findAncestor(ancestorType, ancestorLevel = 1) {
    return new RelativeSource(RelativeSourceMode.FindAncestor, ancestorType, ancestorLevel);
  }

  /**
   * Resolve the source object
   * @param {DependencyObject} target
   * @returns {object|null}
   */
  resolve(target) {
    switch (this.mode) {
      case RelativeSourceMode.Self:
        return target;
        
      case RelativeSourceMode.TemplatedParent:
        return target._templatedParent || null;
        
      case RelativeSourceMode.FindAncestor:
        return this._findAncestor(target);
        
      case RelativeSourceMode.PreviousData:
        // Not implemented yet
        return null;
        
      default:
        return null;
    }
  }

  /**
   * Find ancestor of specified type
   * @param {DependencyObject} target
   * @returns {object|null}
   */
  _findAncestor(target) {
    let current = target._logicalParent || target.parent;
    let level = 0;
    
    while (current) {
      const typeName = typeof this.ancestorType === 'string' 
        ? this.ancestorType 
        : this.ancestorType?.name;
      
      if (current.constructor.name === typeName) {
        level++;
        if (level >= this.ancestorLevel) {
          return current;
        }
      }
      
      current = current._logicalParent || current.parent;
    }
    
    return null;
  }
}

// ============================================================================
// Validation
// ============================================================================

/**
 * Represents a validation error
 */
export class ValidationError {
  /**
   * @param {string} message - Error message
   * @param {*} [value] - Value that failed validation
   * @param {Error} [exception] - Original exception if any
   */
  constructor(message, value = undefined, exception = null) {
    this.message = message;
    this.value = value;
    this.exception = exception;
  }

  toString() {
    return this.message;
  }
}

/**
 * Validation result
 */
export class ValidationResult {
  /**
   * @param {boolean} isValid
   * @param {ValidationError|null} [error]
   */
  constructor(isValid, error = null) {
    this.isValid = isValid;
    this.error = error;
  }

  static get Valid() {
    return new ValidationResult(true);
  }

  static invalid(message, value) {
    return new ValidationResult(false, new ValidationError(message, value));
  }
}

/**
 * Base class for validation rules
 */
export class ValidationRule {
  /**
   * Validate a value
   * @param {*} value
   * @param {string} culture
   * @returns {ValidationResult}
   */
  validate(value, culture) {
    return ValidationResult.Valid;
  }
}

/**
 * Validates that value is not null or empty
 */
export class RequiredValidationRule extends ValidationRule {
  constructor(errorMessage = 'Value is required') {
    super();
    this.errorMessage = errorMessage;
  }

  validate(value) {
    if (value == null || value === '') {
      return ValidationResult.invalid(this.errorMessage, value);
    }
    return ValidationResult.Valid;
  }
}

/**
 * Validates string length
 */
export class StringLengthValidationRule extends ValidationRule {
  constructor(minLength = 0, maxLength = Infinity, errorMessage = null) {
    super();
    this.minLength = minLength;
    this.maxLength = maxLength;
    this.errorMessage = errorMessage;
  }

  validate(value) {
    if (value == null) return ValidationResult.Valid;
    
    const str = String(value);
    if (str.length < this.minLength) {
      return ValidationResult.invalid(
        this.errorMessage || `Minimum length is ${this.minLength}`,
        value
      );
    }
    if (str.length > this.maxLength) {
      return ValidationResult.invalid(
        this.errorMessage || `Maximum length is ${this.maxLength}`,
        value
      );
    }
    return ValidationResult.Valid;
  }
}

/**
 * Validates value against regex pattern
 */
export class RegexValidationRule extends ValidationRule {
  constructor(pattern, errorMessage = 'Invalid format') {
    super();
    this.pattern = pattern instanceof RegExp ? pattern : new RegExp(pattern);
    this.errorMessage = errorMessage;
  }

  validate(value) {
    if (value == null || value === '') return ValidationResult.Valid;
    
    if (!this.pattern.test(String(value))) {
      return ValidationResult.invalid(this.errorMessage, value);
    }
    return ValidationResult.Valid;
  }
}

/**
 * Validates numeric range
 */
export class RangeValidationRule extends ValidationRule {
  constructor(min = -Infinity, max = Infinity, errorMessage = null) {
    super();
    this.min = min;
    this.max = max;
    this.errorMessage = errorMessage;
  }

  validate(value) {
    if (value == null) return ValidationResult.Valid;
    
    const num = Number(value);
    if (isNaN(num)) {
      return ValidationResult.invalid('Value must be a number', value);
    }
    if (num < this.min) {
      return ValidationResult.invalid(
        this.errorMessage || `Minimum value is ${this.min}`,
        value
      );
    }
    if (num > this.max) {
      return ValidationResult.invalid(
        this.errorMessage || `Maximum value is ${this.max}`,
        value
      );
    }
    return ValidationResult.Valid;
  }
}

// ============================================================================
// Binding Class
// ============================================================================

/**
 * Represents a data binding
 */
export class Binding {
  /**
   * @param {string|PropertyPath} [path] - Property path
   */
  constructor(path = null) {
    /** @type {PropertyPath|null} */
    this.path = path ? (path instanceof PropertyPath ? path : new PropertyPath(path)) : null;
    /** @type {string} */
    this.mode = BindingMode.Default;
    /** @type {string} */
    this.updateSourceTrigger = UpdateSourceTrigger.Default;
    /** @type {object|null} */
    this.source = null;
    /** @type {RelativeSource|null} */
    this.relativeSource = null;
    /** @type {string|null} */
    this.elementName = null;
    /** @type {IValueConverter|null} */
    this.converter = null;
    /** @type {*} */
    this.converterParameter = null;
    /** @type {string} */
    this.converterCulture = '';
    /** @type {*} */
    this.fallbackValue = undefined;
    /** @type {*} */
    this.targetNullValue = undefined;
    /** @type {string|null} */
    this.stringFormat = null;
    /** @type {ValidationRule[]} */
    this.validationRules = [];
    /** @type {boolean} */
    this.validatesOnDataErrors = true;
    /** @type {boolean} */
    this.validatesOnExceptions = true;
    /** @type {boolean} */
    this.notifyOnValidationError = true;
    /** @type {number} */
    this.delay = 0;
  }

  /**
   * Create a binding with fluent API
   * @param {string} path
   * @returns {Binding}
   */
  static create(path) {
    return new Binding(path);
  }

  /**
   * Set binding mode
   * @param {string} mode
   * @returns {Binding}
   */
  withMode(mode) {
    this.mode = mode;
    return this;
  }

  /**
   * Set update source trigger
   * @param {string} trigger
   * @returns {Binding}
   */
  withUpdateTrigger(trigger) {
    this.updateSourceTrigger = trigger;
    return this;
  }

  /**
   * Set source object
   * @param {object} source
   * @returns {Binding}
   */
  withSource(source) {
    this.source = source;
    return this;
  }

  /**
   * Set relative source
   * @param {RelativeSource} relativeSource
   * @returns {Binding}
   */
  withRelativeSource(relativeSource) {
    this.relativeSource = relativeSource;
    return this;
  }

  /**
   * Set element name for ElementName binding
   * @param {string} name
   * @returns {Binding}
   */
  withElementName(name) {
    this.elementName = name;
    return this;
  }

  /**
   * Set converter
   * @param {IValueConverter} converter
   * @param {*} [parameter]
   * @returns {Binding}
   */
  withConverter(converter, parameter = null) {
    this.converter = converter;
    this.converterParameter = parameter;
    return this;
  }

  /**
   * Set fallback value
   * @param {*} value
   * @returns {Binding}
   */
  withFallback(value) {
    this.fallbackValue = value;
    return this;
  }

  /**
   * Set string format
   * @param {string} format
   * @returns {Binding}
   */
  withFormat(format) {
    this.stringFormat = format;
    return this;
  }

  /**
   * Add validation rule
   * @param {ValidationRule} rule
   * @returns {Binding}
   */
  withValidation(rule) {
    this.validationRules.push(rule);
    return this;
  }
}

/**
 * Multi-binding that combines multiple bindings
 */
export class MultiBinding {
  constructor() {
    /** @type {Binding[]} */
    this.bindings = [];
    /** @type {IMultiValueConverter|null} */
    this.converter = null;
    /** @type {*} */
    this.converterParameter = null;
    /** @type {string} */
    this.mode = BindingMode.OneWay;
    /** @type {*} */
    this.fallbackValue = undefined;
  }

  /**
   * Add a binding
   * @param {Binding} binding
   * @returns {MultiBinding}
   */
  addBinding(binding) {
    this.bindings.push(binding);
    return this;
  }

  /**
   * Set converter
   * @param {IMultiValueConverter} converter
   * @param {*} [parameter]
   * @returns {MultiBinding}
   */
  withConverter(converter, parameter = null) {
    this.converter = converter;
    this.converterParameter = parameter;
    return this;
  }
}

// ============================================================================
// Binding Expression (Active Binding Instance)
// ============================================================================

/**
 * Represents an active binding between source and target
 */
export class BindingExpression {
  /**
   * @param {Binding} binding
   * @param {DependencyObject} target
   * @param {DependencyProperty} targetProperty
   */
  constructor(binding, target, targetProperty) {
    this.binding = binding;
    this.target = target;
    this.targetProperty = targetProperty;
    /** @type {object|null} */
    this._resolvedSource = null;
    /** @type {Function|null} */
    this._sourceChangeHandler = null;
    /** @type {Function|null} */
    this._targetChangeHandler = null;
    /** @type {ValidationError[]} */
    this.validationErrors = [];
    /** @type {boolean} */
    this._isUpdating = false;
    /** @type {number|null} */
    this._delayTimer = null;
  }

  /**
   * Activate the binding
   * @param {BindingEngine} engine
   */
  activate(engine) {
    // Resolve source
    this._resolvedSource = this._resolveSource();
    
    if (!this._resolvedSource) {
      // Apply fallback value
      if (this.binding.fallbackValue !== undefined) {
        this.target.setValue(this.targetProperty, this.binding.fallbackValue);
      }
      return;
    }

    // Determine effective mode
    const mode = this._getEffectiveMode();

    // Set up source-to-target updates (but not for OneTime after initial)
    if (mode !== BindingMode.OneWayToSource && mode !== BindingMode.OneTime) {
      this._setupSourceListener();
    }
    
    // Initial update for all modes except OneWayToSource
    if (mode !== BindingMode.OneWayToSource) {
      this._updateTarget();
    }

    // Set up target-to-source updates
    if (mode === BindingMode.TwoWay || mode === BindingMode.OneWayToSource) {
      this._setupTargetListener();
    }
  }

  /**
   * Deactivate the binding
   */
  deactivate() {
    // Remove all path listeners (for nested path support)
    if (this._pathListeners) {
      for (const item of this._pathListeners) {
        if (item && item.listener) {
          if (item.type === 'dependency' && item.object instanceof DependencyObject) {
            item.object.removePropertyChangedHandler(item.listener);
          } else if (item.type === 'observable' && typeof item.object.removeListener === 'function') {
            item.object.removeListener(item.listener);
          }
        }
      }
      this._pathListeners = [];
    }

    // Remove legacy source listener (for backward compatibility)
    if (this._sourceChangeHandler && this._resolvedSource) {
      if (this._resolvedSource instanceof DependencyObject) {
        this._resolvedSource.removePropertyChangedHandler(this._sourceChangeHandler);
      } else if (typeof this._resolvedSource.removeListener === 'function') {
        this._resolvedSource.removeListener(this._sourceChangeHandler);
      }
    }

    // Remove target listener
    if (this._targetChangeHandler) {
      this.target.removePropertyChangedHandler(this._targetChangeHandler);
    }

    // Clear delay timer
    if (this._delayTimer) {
      clearTimeout(this._delayTimer);
      this._delayTimer = null;
    }

    this._sourceChangeHandler = null;
    this._targetChangeHandler = null;
    this._resolvedSource = null;
  }

  /**
   * Force update target from source
   */
  updateTarget() {
    this._updateTarget();
  }

  /**
   * Force update source from target
   */
  updateSource() {
    this._updateSource();
  }

  /**
   * Resolve the binding source
   * @returns {object|null}
   */
  _resolveSource() {
    // Explicit source
    if (this.binding.source) {
      return this.binding.source;
    }

    // RelativeSource
    if (this.binding.relativeSource) {
      return this.binding.relativeSource.resolve(this.target);
    }

    // ElementName
    if (this.binding.elementName) {
      return this._findElementByName(this.binding.elementName);
    }

    // Default: DataContext
    return this._getDataContext();
  }

  /**
   * Find element by name in visual tree
   * @param {string} name
   * @returns {DependencyObject|null}
   */
  _findElementByName(name) {
    // Walk up to find a name scope
    let current = this.target;
    while (current) {
      if (current._nameScope) {
        const element = current._nameScope.get(name);
        if (element) return element;
      }
      current = current._logicalParent || current.parent;
    }
    return null;
  }

  /**
   * Get data context from target or ancestors
   * @returns {object|null}
   */
  _getDataContext() {
    let current = this.target;
    while (current) {
      const dc = current.dataContext !== undefined ? current.dataContext : current._dataContext;
      if (dc !== undefined && dc !== null) {
        return dc;
      }
      current = current._logicalParent || current.parent;
    }
    return null;
  }

  /**
   * Get effective binding mode
   * @returns {string}
   */
  _getEffectiveMode() {
    if (this.binding.mode !== BindingMode.Default) {
      return this.binding.mode;
    }
    // Check if property has a default mode
    const metadata = this.targetProperty.metadata;
    if (metadata.defaultBindingMode) {
      return metadata.defaultBindingMode;
    }
    return BindingMode.OneWay;
  }

  /**
   * Set up listener for source changes.
   * For nested paths (e.g., "User.Address.City"), we listen to changes
   * on all segments of the path, not just the leaf.
   */
  _setupSourceListener() {
    if (!this._resolvedSource) return;

    // Track all path listeners for cleanup
    this._pathListeners = [];

    // If no path, just listen to the source itself
    if (!this.binding.path || this.binding.path.segments.length === 0) {
      this._setupSingleSourceListener(this._resolvedSource, null);
      return;
    }

    // Set up listeners for each segment in the path
    this._setupPathListeners();
  }

  /**
   * Set up listeners for all segments of a property path
   * @private
   */
  _setupPathListeners() {
    const segments = this.binding.path.segments;
    let current = this._resolvedSource;

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      const isLast = i === segments.length - 1;

      if (current == null) break;

      // Create a listener for this segment
      const listener = this._createSegmentListener(segment.name, i);
      
      // Attach listener to current object
      if (current instanceof DependencyObject) {
        current.addPropertyChangedHandler(listener);
        this._pathListeners.push({ object: current, listener, type: 'dependency' });
      } else if (typeof current.addListener === 'function') {
        current.addListener(listener);
        this._pathListeners.push({ object: current, listener, type: 'observable' });
      } else if (current && typeof current === 'object') {
        // For plain objects, we can't listen, but track for consistency
        this._pathListeners.push({ object: current, listener: null, type: 'plain' });
      }

      // Navigate to next segment
      if (!isLast) {
        if (current instanceof DependencyObject) {
          const dp = DependencyProperty.findProperty(segment.name, current.constructor);
          current = dp ? current.getValue(dp) : current[segment.name];
        } else {
          current = current[segment.name];
        }
        
        // Apply indexer if present
        if (segment.index !== null && current != null) {
          current = current[segment.index];
        }
      }
    }
  }

  /**
   * Create a listener for a specific path segment
   * @param {string} segmentName - Name of the segment to watch
   * @param {number} segmentIndex - Index of the segment in the path
   * @returns {Function} Listener function
   * @private
   */
  _createSegmentListener(segmentName, segmentIndex) {
    return (args) => {
      // Check if this is the property we're watching
      const changedProp = args.property?.name || args.propertyName;
      if (changedProp && changedProp !== segmentName) {
        return;
      }

      if (this._isUpdating) return;

      // If an intermediate segment changed, we need to rebind downstream
      if (segmentIndex < this.binding.path.segments.length - 1) {
        this._rebindFromSegment(segmentIndex + 1);
      }

      // Update the target
      this._updateTarget();
    };
  }

  /**
   * Rebind listeners from a specific segment index onwards.
   * Called when an intermediate path segment changes.
   * @param {number} fromIndex - Segment index to start rebinding from
   * @private
   */
  _rebindFromSegment(fromIndex) {
    // Remove listeners from segment index onwards
    while (this._pathListeners.length > fromIndex) {
      const item = this._pathListeners.pop();
      if (item && item.listener) {
        if (item.type === 'dependency' && item.object instanceof DependencyObject) {
          item.object.removePropertyChangedHandler(item.listener);
        } else if (item.type === 'observable' && typeof item.object.removeListener === 'function') {
          item.object.removeListener(item.listener);
        }
      }
    }

    // Navigate to the starting point
    const segments = this.binding.path.segments;
    let current = this._resolvedSource;

    for (let i = 0; i < fromIndex && current != null; i++) {
      const segment = segments[i];
      if (current instanceof DependencyObject) {
        const dp = DependencyProperty.findProperty(segment.name, current.constructor);
        current = dp ? current.getValue(dp) : current[segment.name];
      } else {
        current = current[segment.name];
      }
      if (segment.index !== null && current != null) {
        current = current[segment.index];
      }
    }

    // Rebind from the starting point
    for (let i = fromIndex; i < segments.length; i++) {
      const segment = segments[i];
      const isLast = i === segments.length - 1;

      if (current == null) break;

      const listener = this._createSegmentListener(segment.name, i);
      
      if (current instanceof DependencyObject) {
        current.addPropertyChangedHandler(listener);
        this._pathListeners.push({ object: current, listener, type: 'dependency' });
      } else if (typeof current.addListener === 'function') {
        current.addListener(listener);
        this._pathListeners.push({ object: current, listener, type: 'observable' });
      } else if (current && typeof current === 'object') {
        this._pathListeners.push({ object: current, listener: null, type: 'plain' });
      }

      if (!isLast) {
        if (current instanceof DependencyObject) {
          const dp = DependencyProperty.findProperty(segment.name, current.constructor);
          current = dp ? current.getValue(dp) : current[segment.name];
        } else {
          current = current[segment.name];
        }
        if (segment.index !== null && current != null) {
          current = current[segment.index];
        }
      }
    }
  }

  /**
   * Set up a single source listener (for simple paths or no path)
   * @param {object} source - Source object
   * @param {string|null} propertyName - Property name to filter, or null for all
   * @private
   */
  _setupSingleSourceListener(source, propertyName) {
    this._sourceChangeHandler = (args) => {
      if (propertyName) {
        const changedProp = args.property?.name || args.propertyName;
        if (changedProp && changedProp !== propertyName) {
          return;
        }
      }
      
      if (!this._isUpdating) {
        this._updateTarget();
      }
    };

    if (source instanceof DependencyObject) {
      source.addPropertyChangedHandler(this._sourceChangeHandler);
    } else if (typeof source.addListener === 'function') {
      source.addListener(this._sourceChangeHandler);
    }
  }

  /**
   * Set up listener for target changes
   */
  _setupTargetListener() {
    this._targetChangeHandler = (args) => {
      if (args.property !== this.targetProperty) return;
      if (this._isUpdating) return;

      const trigger = this._getEffectiveTrigger();
      
      if (trigger === UpdateSourceTrigger.PropertyChanged) {
        if (this.binding.delay > 0) {
          this._scheduleSourceUpdate();
        } else {
          this._updateSource();
        }
      }
    };

    this.target.addPropertyChangedHandler(this._targetChangeHandler);
  }

  /**
   * Get effective update source trigger
   * @returns {string}
   */
  _getEffectiveTrigger() {
    if (this.binding.updateSourceTrigger !== UpdateSourceTrigger.Default) {
      return this.binding.updateSourceTrigger;
    }
    return UpdateSourceTrigger.PropertyChanged;
  }

  /**
   * Schedule source update with delay
   */
  _scheduleSourceUpdate() {
    if (this._delayTimer) {
      clearTimeout(this._delayTimer);
    }
    this._delayTimer = setTimeout(() => {
      this._delayTimer = null;
      this._updateSource();
    }, this.binding.delay);
  }

  /**
   * Update target from source
   */
  _updateTarget() {
    this._isUpdating = true;
    
    try {
      let value;
      
      if (this.binding.path) {
        value = this.binding.path.getValue(this._resolvedSource);
      } else {
        // No path means bind to source itself
        value = this._resolvedSource;
      }

      // Handle null/undefined
      if (value === null && this.binding.targetNullValue !== undefined) {
        value = this.binding.targetNullValue;
      }
      if (value === undefined && this.binding.fallbackValue !== undefined) {
        value = this.binding.fallbackValue;
      }

      // Apply converter
      if (this.binding.converter) {
        try {
          value = this.binding.converter.convert(
            value,
            null, // targetType
            this.binding.converterParameter,
            this.binding.converterCulture
          );
        } catch (e) {
          if (this.binding.fallbackValue !== undefined) {
            value = this.binding.fallbackValue;
          }
        }
      }

      // Apply string format
      if (this.binding.stringFormat && value != null) {
        value = this.binding.stringFormat.replace('{0}', String(value));
      }

      // Set target value
      this.target.setValue(this.targetProperty, value);
      
    } finally {
      this._isUpdating = false;
    }
  }

  /**
   * Update source from target
   */
  _updateSource() {
    if (!this._resolvedSource || !this.binding.path) return;
    
    this._isUpdating = true;
    this.validationErrors = [];
    
    try {
      let value = this.target.getValue(this.targetProperty);

      // Run validation rules
      for (const rule of this.binding.validationRules) {
        const result = rule.validate(value, this.binding.converterCulture);
        if (!result.isValid) {
          this.validationErrors.push(result.error);
          if (this.binding.notifyOnValidationError) {
            this._notifyValidationError(result.error);
          }
          return; // Don't update source if validation fails
        }
      }

      // Apply converter back
      if (this.binding.converter) {
        try {
          value = this.binding.converter.convertBack(
            value,
            null, // targetType
            this.binding.converterParameter,
            this.binding.converterCulture
          );
        } catch (e) {
          if (this.binding.validatesOnExceptions) {
            const error = new ValidationError(e.message, value, e);
            this.validationErrors.push(error);
            if (this.binding.notifyOnValidationError) {
              this._notifyValidationError(error);
            }
          }
          return;
        }
      }

      // Set source value
      this.binding.path.setValue(this._resolvedSource, value);
      
    } finally {
      this._isUpdating = false;
    }
  }

  /**
   * Notify about validation error
   * @param {ValidationError} error
   */
  _notifyValidationError(error) {
    // Dispatch validation error event on target
    if (this.target._validationErrorHandlers) {
      for (const handler of this.target._validationErrorHandlers) {
        handler({ target: this.target, property: this.targetProperty, error });
      }
    }
  }
}

// ============================================================================
// ICommand Interface
// ============================================================================

/**
 * Interface for commands
 */
export class ICommand {
  /**
   * Execute the command
   * @param {*} parameter
   */
  execute(parameter) {}

  /**
   * Check if command can execute
   * @param {*} parameter
   * @returns {boolean}
   */
  canExecute(parameter) {
    return true;
  }

  /**
   * Add handler for CanExecuteChanged
   * @param {Function} handler
   */
  addCanExecuteChangedHandler(handler) {}

  /**
   * Remove handler for CanExecuteChanged
   * @param {Function} handler
   */
  removeCanExecuteChangedHandler(handler) {}
}

/**
 * Simple relay command implementation
 */
export class RelayCommand extends ICommand {
  /**
   * @param {Function} execute - Execute function
   * @param {Function} [canExecute] - CanExecute function
   */
  constructor(execute, canExecute = null) {
    super();
    this._execute = execute;
    this._canExecute = canExecute;
    /** @type {Set<Function>} */
    this._handlers = new Set();
  }

  execute(parameter) {
    if (this.canExecute(parameter)) {
      this._execute(parameter);
    }
  }

  canExecute(parameter) {
    if (!this._canExecute) return true;
    return this._canExecute(parameter);
  }

  addCanExecuteChangedHandler(handler) {
    this._handlers.add(handler);
  }

  removeCanExecuteChangedHandler(handler) {
    this._handlers.delete(handler);
  }

  /**
   * Raise CanExecuteChanged event
   */
  raiseCanExecuteChanged() {
    for (const handler of this._handlers) {
      handler();
    }
  }
}

/**
 * Async relay command implementation
 */
export class AsyncRelayCommand extends ICommand {
  /**
   * @param {Function} execute - Async execute function
   * @param {Function} [canExecute] - CanExecute function
   */
  constructor(execute, canExecute = null) {
    super();
    this._execute = execute;
    this._canExecute = canExecute;
    this._isExecuting = false;
    /** @type {Set<Function>} */
    this._handlers = new Set();
  }

  async execute(parameter) {
    if (!this.canExecute(parameter)) return;
    
    this._isExecuting = true;
    this.raiseCanExecuteChanged();
    
    try {
      await this._execute(parameter);
    } finally {
      this._isExecuting = false;
      this.raiseCanExecuteChanged();
    }
  }

  canExecute(parameter) {
    if (this._isExecuting) return false;
    if (!this._canExecute) return true;
    return this._canExecute(parameter);
  }

  get isExecuting() {
    return this._isExecuting;
  }

  addCanExecuteChangedHandler(handler) {
    this._handlers.add(handler);
  }

  removeCanExecuteChangedHandler(handler) {
    this._handlers.delete(handler);
  }

  raiseCanExecuteChanged() {
    for (const handler of this._handlers) {
      handler();
    }
  }
}

// ============================================================================
// Binding Engine
// ============================================================================

/**
 * Main binding engine that manages all active bindings
 */
export class DataBindingEngine {
  constructor() {
    /** @type {Map<DependencyObject, Map<DependencyProperty, BindingExpression>>} */
    this._bindings = new Map();
    /** @type {Set<BindingExpression>} */
    this._pendingUpdates = new Set();
    /** @type {number|null} */
    this._updateFrameId = null;
  }

  /**
   * Set up a binding on a target
   * @param {DependencyObject} target
   * @param {DependencyProperty} property
   * @param {Binding} binding
   * @returns {BindingExpression}
   */
  setBinding(target, property, binding) {
    // Remove existing binding if any
    this.clearBinding(target, property);

    // Create binding expression
    const expression = new BindingExpression(binding, target, property);
    
    // Store it
    let targetBindings = this._bindings.get(target);
    if (!targetBindings) {
      targetBindings = new Map();
      this._bindings.set(target, targetBindings);
    }
    targetBindings.set(property, expression);

    // Activate
    expression.activate(this);

    return expression;
  }

  /**
   * Get binding expression for a target property
   * @param {DependencyObject} target
   * @param {DependencyProperty} property
   * @returns {BindingExpression|null}
   */
  getBindingExpression(target, property) {
    const targetBindings = this._bindings.get(target);
    return targetBindings?.get(property) || null;
  }

  /**
   * Clear a binding
   * @param {DependencyObject} target
   * @param {DependencyProperty} property
   */
  clearBinding(target, property) {
    const targetBindings = this._bindings.get(target);
    if (!targetBindings) return;

    const expression = targetBindings.get(property);
    if (expression) {
      expression.deactivate();
      targetBindings.delete(property);
      
      if (targetBindings.size === 0) {
        this._bindings.delete(target);
      }
    }
  }

  /**
   * Clear all bindings for a target
   * @param {DependencyObject} target
   */
  clearAllBindings(target) {
    const targetBindings = this._bindings.get(target);
    if (!targetBindings) return;

    for (const expression of targetBindings.values()) {
      expression.deactivate();
    }
    
    this._bindings.delete(target);
  }

  /**
   * Schedule a binding update (batched per frame)
   * @param {BindingExpression} expression
   */
  scheduleUpdate(expression) {
    this._pendingUpdates.add(expression);
    
    if (!this._updateFrameId) {
      this._updateFrameId = requestAnimationFrame(() => {
        this._processPendingUpdates();
      });
    }
  }

  /**
   * Process all pending updates
   */
  _processPendingUpdates() {
    this._updateFrameId = null;
    
    for (const expression of this._pendingUpdates) {
      expression.updateTarget();
    }
    
    this._pendingUpdates.clear();
  }

  /**
   * Force immediate update of all pending bindings
   */
  flush() {
    if (this._updateFrameId) {
      cancelAnimationFrame(this._updateFrameId);
      this._updateFrameId = null;
    }
    this._processPendingUpdates();
  }
}

// ============================================================================
// Observable Object Support
// ============================================================================

/**
 * Mixin/base for objects that notify property changes
 */
export class ObservableObject {
  constructor() {
    /** @type {Set<Function>} */
    this._propertyChangedHandlers = new Set();
  }

  /**
   * Add property changed handler
   * @param {Function} handler
   */
  addListener(handler) {
    this._propertyChangedHandlers.add(handler);
  }

  /**
   * Remove property changed handler
   * @param {Function} handler
   */
  removeListener(handler) {
    this._propertyChangedHandlers.delete(handler);
  }

  /**
   * Notify that a property changed
   * @param {string} propertyName
   * @param {*} [oldValue]
   * @param {*} [newValue]
   */
  notifyPropertyChanged(propertyName, oldValue, newValue) {
    const args = { propertyName, oldValue, newValue };
    for (const handler of this._propertyChangedHandlers) {
      handler(args);
    }
  }

  /**
   * Set property and notify if changed
   * @param {string} propertyName
   * @param {*} value
   * @param {*} currentValue
   * @returns {boolean} True if value changed
   */
  setProperty(propertyName, value, currentValue) {
    if (Object.is(value, currentValue)) return false;
    this.notifyPropertyChanged(propertyName, currentValue, value);
    return true;
  }
}

/**
 * Create an observable proxy for a plain object
 * @param {object} target
 * @returns {object}
 */
export function makeObservable(target) {
  const handlers = new Set();
  
  const proxy = new Proxy(target, {
    set(obj, prop, value) {
      const oldValue = obj[prop];
      obj[prop] = value;
      
      if (!Object.is(oldValue, value)) {
        const args = { propertyName: prop, oldValue, newValue: value };
        for (const handler of handlers) {
          handler(args);
        }
      }
      
      return true;
    }
  });

  // Attach listener methods
  proxy.addListener = (handler) => handlers.add(handler);
  proxy.removeListener = (handler) => handlers.delete(handler);

  return proxy;
}

// ============================================================================
// Observable Collection
// ============================================================================

/**
 * Collection change action types
 */
export const CollectionChangeAction = {
  Add: 'Add',
  Remove: 'Remove',
  Replace: 'Replace',
  Move: 'Move',
  Reset: 'Reset',
};

/**
 * Observable collection that notifies on changes
 */
export class ObservableCollection {
  /**
   * @param {Array} [items] - Initial items
   */
  constructor(items = []) {
    this._items = [...items];
    /** @type {Set<Function>} */
    this._collectionChangedHandlers = new Set();
    /** @type {number} */
    this._updateCount = 0;
    /** @type {boolean} */
    this._hasChanges = false;
  }

  /**
   * Get item count
   * @returns {number}
   */
  get length() {
    return this._items.length;
  }

  /**
   * Alias for length (WPF compatibility)
   * @returns {number}
   */
  get count() {
    return this._items.length;
  }

  /**
   * Get item at index
   * @param {number} index
   * @returns {*}
   */
  get(index) {
    return this._items[index];
  }

  /**
   * Set item at index
   * @param {number} index
   * @param {*} value
   */
  set(index, value) {
    const oldValue = this._items[index];
    this._items[index] = value;
    this._notifyChange(CollectionChangeAction.Replace, [value], [oldValue], index);
  }

  /**
   * Add item to end
   * @param {*} item
   */
  add(item) {
    const index = this._items.length;
    this._items.push(item);
    this._notifyChange(CollectionChangeAction.Add, [item], [], index);
  }

  /**
   * Add multiple items
   * @param {Array} items
   */
  addRange(items) {
    const index = this._items.length;
    this._items.push(...items);
    this._notifyChange(CollectionChangeAction.Add, items, [], index);
  }

  /**
   * Insert item at index
   * @param {number} index
   * @param {*} item
   */
  insert(index, item) {
    this._items.splice(index, 0, item);
    this._notifyChange(CollectionChangeAction.Add, [item], [], index);
  }

  /**
   * Remove item
   * @param {*} item
   * @returns {boolean}
   */
  remove(item) {
    const index = this._items.indexOf(item);
    if (index >= 0) {
      this.removeAt(index);
      return true;
    }
    return false;
  }

  /**
   * Remove item at index
   * @param {number} index
   */
  removeAt(index) {
    const removed = this._items.splice(index, 1);
    this._notifyChange(CollectionChangeAction.Remove, [], removed, index);
  }

  /**
   * Move item
   * @param {number} oldIndex
   * @param {number} newIndex
   */
  move(oldIndex, newIndex) {
    const item = this._items.splice(oldIndex, 1)[0];
    this._items.splice(newIndex, 0, item);
    this._notifyChange(CollectionChangeAction.Move, [item], [item], newIndex, oldIndex);
  }

  /**
   * Clear all items
   */
  clear() {
    const removed = [...this._items];
    this._items = [];
    this._notifyChange(CollectionChangeAction.Reset, [], removed, 0);
  }

  /**
   * Check if contains item
   * @param {*} item
   * @returns {boolean}
   */
  contains(item) {
    return this._items.includes(item);
  }

  /**
   * Get index of item
   * @param {*} item
   * @returns {number}
   */
  indexOf(item) {
    return this._items.indexOf(item);
  }

  /**
   * Convert to array
   * @returns {Array}
   */
  toArray() {
    return [...this._items];
  }

  /**
   * Iterate items
   */
  *[Symbol.iterator]() {
    yield* this._items;
  }

  /**
   * ForEach
   * @param {Function} callback
   */
  forEach(callback) {
    this._items.forEach(callback);
  }

  /**
   * Map
   * @param {Function} callback
   * @returns {Array}
   */
  map(callback) {
    return this._items.map(callback);
  }

  /**
   * Filter
   * @param {Function} callback
   * @returns {Array}
   */
  filter(callback) {
    return this._items.filter(callback);
  }

  /**
   * Add collection changed handler
   * @param {Function} handler
   */
  addCollectionChangedHandler(handler) {
    this._collectionChangedHandlers.add(handler);
  }

  /**
   * Remove collection changed handler
   * @param {Function} handler
   */
  removeCollectionChangedHandler(handler) {
    this._collectionChangedHandlers.delete(handler);
  }

  /**
   * Begin batch update - suppresses change notifications until endUpdate is called
   */
  beginUpdate() {
    this._updateCount++;
  }

  /**
   * End batch update - if all updates are ended, fires a Reset notification
   */
  endUpdate() {
    if (this._updateCount > 0) {
      this._updateCount--;
      if (this._updateCount === 0 && this._hasChanges) {
        this._hasChanges = false;
        this._notifyChange(CollectionChangeAction.Reset, [], [], 0);
      }
    }
  }

  /**
   * Notify collection changed
   * @param {string} action
   * @param {Array} newItems
   * @param {Array} oldItems
   * @param {number} newIndex
   * @param {number} [oldIndex]
   */
  _notifyChange(action, newItems, oldItems, newIndex, oldIndex = -1) {
    // If in batch update mode, just mark as having changes
    if (this._updateCount > 0) {
      this._hasChanges = true;
      return;
    }
    
    const args = { action, newItems, oldItems, newIndex, oldIndex };
    for (const handler of this._collectionChangedHandlers) {
      handler(args);
    }
  }
}

// ============================================================================
// Global Binding Engine Instance
// ============================================================================

/** Global data binding engine singleton */
export const dataBindingEngine = new DataBindingEngine();

// ============================================================================
// Convenience Functions for Reactive Programming
// ============================================================================

/**
 * Create an observable value (signal-like API)
 * @template T
 * @param {T} initialValue - Initial value
 * @returns {{ value: T, subscribe: (fn: (newValue: T, oldValue: T) => void) => () => void }}
 */
export function observable(initialValue) {
  let _value = initialValue;
  const _subscribers = new Set();

  return {
    get value() {
      return _value;
    },
    set value(newValue) {
      if (_value !== newValue) {
        const oldValue = _value;
        _value = newValue;
        for (const subscriber of _subscribers) {
          subscriber(newValue, oldValue);
        }
      }
    },
    subscribe(fn) {
      _subscribers.add(fn);
      return () => _subscribers.delete(fn);
    },
  };
}

/**
 * Create a computed value that auto-updates when dependencies change
 * @template T
 * @param {() => T} fn - Computation function
 * @returns {{ value: T }}
 */
export function computed(fn) {
  let _value;
  let _dirty = true;
  const _subscribers = new Set();

  // Create a proxy to track dependencies
  const compute = () => {
    if (_dirty) {
      _value = fn();
      _dirty = false;
    }
    return _value;
  };

  return {
    get value() {
      return compute();
    },
    invalidate() {
      _dirty = true;
      for (const subscriber of _subscribers) {
        subscriber(_value);
      }
    },
    subscribe(fn) {
      _subscribers.add(fn);
      return () => _subscribers.delete(fn);
    },
  };
}

/**
 * Create a side effect that runs when dependencies change
 * @param {() => void} fn - Effect function
 * @returns {() => void} Cleanup function
 */
export function effect(fn) {
  // Run immediately
  fn();
  // Return cleanup (no-op for simple implementation)
  return () => {};
}

/**
 * Create a command (alias for RelayCommand)
 * @param {Function} execute - Execute function
 * @param {Function} [canExecute] - Can execute predicate
 * @returns {RelayCommand}
 */
export function command(execute, canExecute) {
  return new RelayCommand(execute, canExecute);
}

/**
 * Create an async command (alias for AsyncRelayCommand)
 * @param {Function} execute - Async execute function
 * @param {Function} [canExecute] - Can execute predicate
 * @returns {AsyncRelayCommand}
 */
export function asyncCommand(execute, canExecute) {
  return new AsyncRelayCommand(execute, canExecute);
}
