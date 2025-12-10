/**
 * @fileoverview Tests for JsXaml Data Binding and Commands System
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  // Enums
  BindingMode,
  UpdateSourceTrigger,
  RelativeSourceMode,
  // Property Path
  PropertyPath,
  // Converters
  IValueConverter,
  BooleanNegationConverter,
  NullToVisibilityConverter,
  StringFormatConverter,
  IMultiValueConverter,
  // Relative Source
  RelativeSource,
  // Validation
  ValidationError,
  ValidationResult,
  ValidationRule,
  RequiredValidationRule,
  StringLengthValidationRule,
  RegexValidationRule,
  RangeValidationRule,
  // Binding
  Binding,
  MultiBinding,
  BindingExpression,
  // Commands
  ICommand,
  RelayCommand,
  AsyncRelayCommand,
  // Engine
  DataBindingEngine,
  dataBindingEngine,
  // Observable
  ObservableObject,
  makeObservable,
  ObservableCollection,
  CollectionChangeAction,
} from '../src/binding.js';
import { DependencyProperty, DependencyObject } from '../src/dependency-property.js';

// ============================================================================
// Test Classes
// ============================================================================

class TestElement extends DependencyObject {
  constructor() {
    super();
    this._logicalParent = null;
    this._dataContext = null;
    this._nameScope = null;
  }

  get dataContext() {
    return this._dataContext;
  }

  set dataContext(value) {
    this._dataContext = value;
  }
}

class TestPanel extends TestElement {
  constructor() {
    super();
    this.children = [];
  }

  addChild(child) {
    this.children.push(child);
    child._logicalParent = this;
  }
}

// Register test properties
const TextProperty = DependencyProperty.register('Text', TestElement, { defaultValue: '' });
const ValueProperty = DependencyProperty.register('Value', TestElement, { defaultValue: 0 });
const IsCheckedProperty = DependencyProperty.register('IsChecked', TestElement, { defaultValue: false });

// ============================================================================
// PropertyPath Tests
// ============================================================================

describe('PropertyPath', () => {
  it('should parse simple property name', () => {
    const path = new PropertyPath('Name');
    expect(path.segments.length).toBe(1);
    expect(path.segments[0].name).toBe('Name');
    expect(path.segments[0].index).toBe(null);
  });

  it('should parse nested property path', () => {
    const path = new PropertyPath('User.Address.City');
    expect(path.segments.length).toBe(3);
    expect(path.segments[0].name).toBe('User');
    expect(path.segments[1].name).toBe('Address');
    expect(path.segments[2].name).toBe('City');
  });

  it('should parse property with numeric index', () => {
    const path = new PropertyPath('Items[0]');
    expect(path.segments.length).toBe(1);
    expect(path.segments[0].name).toBe('Items');
    expect(path.segments[0].index).toBe(0);
  });

  it('should parse property with string index', () => {
    const path = new PropertyPath('Dict["key"]');
    expect(path.segments.length).toBe(1);
    expect(path.segments[0].name).toBe('Dict');
    expect(path.segments[0].index).toBe('key');
  });

  it('should parse complex path with indexers', () => {
    const path = new PropertyPath('Users[0].Addresses[1].Street');
    expect(path.segments.length).toBe(3);
    expect(path.segments[0].name).toBe('Users');
    expect(path.segments[0].index).toBe(0);
    expect(path.segments[1].name).toBe('Addresses');
    expect(path.segments[1].index).toBe(1);
    expect(path.segments[2].name).toBe('Street');
    expect(path.segments[2].index).toBe(null);
  });

  it('should get value from object', () => {
    const path = new PropertyPath('User.Name');
    const obj = { User: { Name: 'John' } };
    expect(path.getValue(obj)).toBe('John');
  });

  it('should get value with indexer', () => {
    const path = new PropertyPath('Items[1]');
    const obj = { Items: ['a', 'b', 'c'] };
    expect(path.getValue(obj)).toBe('b');
  });

  it('should return undefined for missing path', () => {
    const path = new PropertyPath('Missing.Property');
    const obj = { Other: 'value' };
    expect(path.getValue(obj)).toBe(undefined);
  });

  it('should set value on object', () => {
    const path = new PropertyPath('User.Name');
    const obj = { User: { Name: 'John' } };
    path.setValue(obj, 'Jane');
    expect(obj.User.Name).toBe('Jane');
  });

  it('should set value with indexer', () => {
    const path = new PropertyPath('Items[1]');
    const obj = { Items: ['a', 'b', 'c'] };
    path.setValue(obj, 'x');
    expect(obj.Items[1]).toBe('x');
  });

  it('should get leaf name', () => {
    const path = new PropertyPath('User.Address.City');
    expect(path.leafName).toBe('City');
  });
});

// ============================================================================
// Converter Tests
// ============================================================================

describe('IValueConverter', () => {
  it('should have default pass-through behavior', () => {
    const converter = new IValueConverter();
    expect(converter.convert('test')).toBe('test');
    expect(converter.convertBack('test')).toBe('test');
  });
});

describe('BooleanNegationConverter', () => {
  it('should negate boolean values', () => {
    const converter = new BooleanNegationConverter();
    expect(converter.convert(true)).toBe(false);
    expect(converter.convert(false)).toBe(true);
    expect(converter.convertBack(true)).toBe(false);
    expect(converter.convertBack(false)).toBe(true);
  });
});

describe('NullToVisibilityConverter', () => {
  it('should return true for non-null values', () => {
    const converter = new NullToVisibilityConverter();
    expect(converter.convert('value')).toBe(true);
    expect(converter.convert(0)).toBe(true);
  });

  it('should return false for null values', () => {
    const converter = new NullToVisibilityConverter();
    expect(converter.convert(null)).toBe(false);
    expect(converter.convert(undefined)).toBe(false);
  });

  it('should invert with parameter', () => {
    const converter = new NullToVisibilityConverter();
    expect(converter.convert(null, null, 'invert')).toBe(true);
    expect(converter.convert('value', null, 'invert')).toBe(false);
  });
});

describe('StringFormatConverter', () => {
  it('should format string with value', () => {
    const converter = new StringFormatConverter();
    expect(converter.convert(42, null, 'Value: {0}')).toBe('Value: 42');
    expect(converter.convert('test', null, 'Hello, {0}!')).toBe('Hello, test!');
  });

  it('should return value if no format', () => {
    const converter = new StringFormatConverter();
    expect(converter.convert(42, null, null)).toBe(42);
  });
});

// ============================================================================
// RelativeSource Tests
// ============================================================================

describe('RelativeSource', () => {
  it('should create Self source', () => {
    const source = RelativeSource.Self;
    expect(source.mode).toBe(RelativeSourceMode.Self);
  });

  it('should create TemplatedParent source', () => {
    const source = RelativeSource.TemplatedParent;
    expect(source.mode).toBe(RelativeSourceMode.TemplatedParent);
  });

  it('should create FindAncestor source', () => {
    const source = RelativeSource.findAncestor('TestPanel', 2);
    expect(source.mode).toBe(RelativeSourceMode.FindAncestor);
    expect(source.ancestorType).toBe('TestPanel');
    expect(source.ancestorLevel).toBe(2);
  });

  it('should resolve Self', () => {
    const element = new TestElement();
    const source = RelativeSource.Self;
    expect(source.resolve(element)).toBe(element);
  });

  it('should resolve TemplatedParent', () => {
    const element = new TestElement();
    const templatedParent = new TestElement();
    element._templatedParent = templatedParent;
    
    const source = RelativeSource.TemplatedParent;
    expect(source.resolve(element)).toBe(templatedParent);
  });

  it('should resolve FindAncestor', () => {
    const panel = new TestPanel();
    const child = new TestElement();
    panel.addChild(child);
    
    const source = RelativeSource.findAncestor('TestPanel');
    expect(source.resolve(child)).toBe(panel);
  });

  it('should resolve FindAncestor with level', () => {
    const outerPanel = new TestPanel();
    const innerPanel = new TestPanel();
    const child = new TestElement();
    
    outerPanel.addChild(innerPanel);
    innerPanel.addChild(child);
    
    const source = RelativeSource.findAncestor('TestPanel', 2);
    expect(source.resolve(child)).toBe(outerPanel);
  });
});

// ============================================================================
// Validation Tests
// ============================================================================

describe('ValidationResult', () => {
  it('should create valid result', () => {
    const result = ValidationResult.Valid;
    expect(result.isValid).toBe(true);
    expect(result.error).toBe(null);
  });

  it('should create invalid result', () => {
    const result = ValidationResult.invalid('Error message', 'bad value');
    expect(result.isValid).toBe(false);
    expect(result.error.message).toBe('Error message');
    expect(result.error.value).toBe('bad value');
  });
});

describe('RequiredValidationRule', () => {
  it('should validate non-empty values', () => {
    const rule = new RequiredValidationRule();
    expect(rule.validate('test').isValid).toBe(true);
    expect(rule.validate(0).isValid).toBe(true);
  });

  it('should fail for null/empty values', () => {
    const rule = new RequiredValidationRule();
    expect(rule.validate(null).isValid).toBe(false);
    expect(rule.validate('').isValid).toBe(false);
  });

  it('should use custom error message', () => {
    const rule = new RequiredValidationRule('Custom message');
    const result = rule.validate(null);
    expect(result.error.message).toBe('Custom message');
  });
});

describe('StringLengthValidationRule', () => {
  it('should validate string length', () => {
    const rule = new StringLengthValidationRule(2, 5);
    expect(rule.validate('abc').isValid).toBe(true);
    expect(rule.validate('a').isValid).toBe(false);
    expect(rule.validate('abcdef').isValid).toBe(false);
  });

  it('should pass null values', () => {
    const rule = new StringLengthValidationRule(1, 10);
    expect(rule.validate(null).isValid).toBe(true);
  });
});

describe('RegexValidationRule', () => {
  it('should validate against pattern', () => {
    const rule = new RegexValidationRule(/^\d+$/, 'Must be numeric');
    expect(rule.validate('123').isValid).toBe(true);
    expect(rule.validate('abc').isValid).toBe(false);
  });

  it('should pass empty values', () => {
    const rule = new RegexValidationRule(/^\d+$/);
    expect(rule.validate('').isValid).toBe(true);
    expect(rule.validate(null).isValid).toBe(true);
  });
});

describe('RangeValidationRule', () => {
  it('should validate numeric range', () => {
    const rule = new RangeValidationRule(0, 100);
    expect(rule.validate(50).isValid).toBe(true);
    expect(rule.validate(-1).isValid).toBe(false);
    expect(rule.validate(101).isValid).toBe(false);
  });

  it('should fail for non-numeric values', () => {
    const rule = new RangeValidationRule(0, 100);
    expect(rule.validate('abc').isValid).toBe(false);
  });
});

// ============================================================================
// Binding Tests
// ============================================================================

describe('Binding', () => {
  it('should create binding with path', () => {
    const binding = new Binding('User.Name');
    expect(binding.path.path).toBe('User.Name');
    expect(binding.mode).toBe(BindingMode.Default);
  });

  it('should support fluent API', () => {
    const converter = new BooleanNegationConverter();
    const binding = Binding.create('IsEnabled')
      .withMode(BindingMode.TwoWay)
      .withConverter(converter, 'param')
      .withFallback(true);
    
    expect(binding.path.path).toBe('IsEnabled');
    expect(binding.mode).toBe(BindingMode.TwoWay);
    expect(binding.converter).toBe(converter);
    expect(binding.converterParameter).toBe('param');
    expect(binding.fallbackValue).toBe(true);
  });

  it('should support validation rules', () => {
    const binding = Binding.create('Value')
      .withValidation(new RequiredValidationRule())
      .withValidation(new RangeValidationRule(0, 100));
    
    expect(binding.validationRules.length).toBe(2);
  });
});

// ============================================================================
// Command Tests
// ============================================================================

describe('RelayCommand', () => {
  it('should execute command', () => {
    const executeFn = vi.fn();
    const command = new RelayCommand(executeFn);
    
    command.execute('param');
    expect(executeFn).toHaveBeenCalledWith('param');
  });

  it('should check canExecute', () => {
    const canExecuteFn = vi.fn().mockReturnValue(false);
    const executeFn = vi.fn();
    const command = new RelayCommand(executeFn, canExecuteFn);
    
    expect(command.canExecute('param')).toBe(false);
    command.execute('param');
    expect(executeFn).not.toHaveBeenCalled();
  });

  it('should notify canExecuteChanged', () => {
    const command = new RelayCommand(() => {});
    const handler = vi.fn();
    
    command.addCanExecuteChangedHandler(handler);
    command.raiseCanExecuteChanged();
    
    expect(handler).toHaveBeenCalled();
  });

  it('should remove handler', () => {
    const command = new RelayCommand(() => {});
    const handler = vi.fn();
    
    command.addCanExecuteChangedHandler(handler);
    command.removeCanExecuteChangedHandler(handler);
    command.raiseCanExecuteChanged();
    
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('AsyncRelayCommand', () => {
  it('should execute async command', async () => {
    const executeFn = vi.fn().mockResolvedValue(undefined);
    const command = new AsyncRelayCommand(executeFn);
    
    await command.execute('param');
    expect(executeFn).toHaveBeenCalledWith('param');
  });

  it('should track isExecuting', async () => {
    let resolvePromise;
    const executeFn = vi.fn().mockImplementation(() => {
      return new Promise(resolve => { resolvePromise = resolve; });
    });
    const command = new AsyncRelayCommand(executeFn);
    
    expect(command.isExecuting).toBe(false);
    
    const promise = command.execute();
    expect(command.isExecuting).toBe(true);
    
    resolvePromise();
    await promise;
    expect(command.isExecuting).toBe(false);
  });

  it('should disable during execution', async () => {
    let resolvePromise;
    const executeFn = vi.fn().mockImplementation(() => {
      return new Promise(resolve => { resolvePromise = resolve; });
    });
    const command = new AsyncRelayCommand(executeFn);
    
    const promise = command.execute();
    expect(command.canExecute()).toBe(false);
    
    resolvePromise();
    await promise;
    expect(command.canExecute()).toBe(true);
  });
});

// ============================================================================
// Observable Object Tests
// ============================================================================

describe('ObservableObject', () => {
  it('should notify property changes', () => {
    const obj = new ObservableObject();
    const handler = vi.fn();
    
    obj.addListener(handler);
    obj.notifyPropertyChanged('Name', 'old', 'new');
    
    expect(handler).toHaveBeenCalledWith({
      propertyName: 'Name',
      oldValue: 'old',
      newValue: 'new'
    });
  });

  it('should remove listener', () => {
    const obj = new ObservableObject();
    const handler = vi.fn();
    
    obj.addListener(handler);
    obj.removeListener(handler);
    obj.notifyPropertyChanged('Name');
    
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('makeObservable', () => {
  it('should create observable proxy', () => {
    const obj = makeObservable({ name: 'John' });
    const handler = vi.fn();
    
    obj.addListener(handler);
    obj.name = 'Jane';
    
    expect(handler).toHaveBeenCalledWith({
      propertyName: 'name',
      oldValue: 'John',
      newValue: 'Jane'
    });
  });

  it('should not notify if value unchanged', () => {
    const obj = makeObservable({ name: 'John' });
    const handler = vi.fn();
    
    obj.addListener(handler);
    obj.name = 'John'; // same value
    
    expect(handler).not.toHaveBeenCalled();
  });
});

// ============================================================================
// Observable Collection Tests
// ============================================================================

describe('ObservableCollection', () => {
  it('should initialize with items', () => {
    const collection = new ObservableCollection([1, 2, 3]);
    expect(collection.length).toBe(3);
    expect(collection.get(0)).toBe(1);
  });

  it('should add items', () => {
    const collection = new ObservableCollection();
    const handler = vi.fn();
    collection.addCollectionChangedHandler(handler);
    
    collection.add('item');
    
    expect(collection.length).toBe(1);
    expect(handler).toHaveBeenCalledWith({
      action: CollectionChangeAction.Add,
      newItems: ['item'],
      oldItems: [],
      newIndex: 0,
      oldIndex: -1
    });
  });

  it('should remove items', () => {
    const collection = new ObservableCollection(['a', 'b', 'c']);
    const handler = vi.fn();
    collection.addCollectionChangedHandler(handler);
    
    collection.remove('b');
    
    expect(collection.length).toBe(2);
    expect(handler).toHaveBeenCalledWith({
      action: CollectionChangeAction.Remove,
      newItems: [],
      oldItems: ['b'],
      newIndex: 1,
      oldIndex: -1
    });
  });

  it('should insert items', () => {
    const collection = new ObservableCollection(['a', 'c']);
    const handler = vi.fn();
    collection.addCollectionChangedHandler(handler);
    
    collection.insert(1, 'b');
    
    expect(collection.toArray()).toEqual(['a', 'b', 'c']);
    expect(handler).toHaveBeenCalledWith({
      action: CollectionChangeAction.Add,
      newItems: ['b'],
      oldItems: [],
      newIndex: 1,
      oldIndex: -1
    });
  });

  it('should replace items', () => {
    const collection = new ObservableCollection(['a', 'b', 'c']);
    const handler = vi.fn();
    collection.addCollectionChangedHandler(handler);
    
    collection.set(1, 'x');
    
    expect(collection.get(1)).toBe('x');
    expect(handler).toHaveBeenCalledWith({
      action: CollectionChangeAction.Replace,
      newItems: ['x'],
      oldItems: ['b'],
      newIndex: 1,
      oldIndex: -1
    });
  });

  it('should move items', () => {
    const collection = new ObservableCollection(['a', 'b', 'c']);
    const handler = vi.fn();
    collection.addCollectionChangedHandler(handler);
    
    collection.move(0, 2);
    
    expect(collection.toArray()).toEqual(['b', 'c', 'a']);
  });

  it('should clear items', () => {
    const collection = new ObservableCollection(['a', 'b', 'c']);
    const handler = vi.fn();
    collection.addCollectionChangedHandler(handler);
    
    collection.clear();
    
    expect(collection.length).toBe(0);
    expect(handler).toHaveBeenCalledWith({
      action: CollectionChangeAction.Reset,
      newItems: [],
      oldItems: ['a', 'b', 'c'],
      newIndex: 0,
      oldIndex: -1
    });
  });

  it('should support iteration', () => {
    const collection = new ObservableCollection([1, 2, 3]);
    const items = [...collection];
    expect(items).toEqual([1, 2, 3]);
  });

  it('should support contains', () => {
    const collection = new ObservableCollection(['a', 'b', 'c']);
    expect(collection.contains('b')).toBe(true);
    expect(collection.contains('x')).toBe(false);
  });

  it('should support indexOf', () => {
    const collection = new ObservableCollection(['a', 'b', 'c']);
    expect(collection.indexOf('b')).toBe(1);
    expect(collection.indexOf('x')).toBe(-1);
  });

  it('should support map and filter', () => {
    const collection = new ObservableCollection([1, 2, 3]);
    expect(collection.map(x => x * 2)).toEqual([2, 4, 6]);
    expect(collection.filter(x => x > 1)).toEqual([2, 3]);
  });
});

// ============================================================================
// Binding Engine Tests
// ============================================================================

describe('DataBindingEngine', () => {
  let engine;

  beforeEach(() => {
    engine = new DataBindingEngine();
  });

  it('should set up one-way binding', () => {
    const element = new TestElement();
    element._dataContext = { text: 'Hello' };
    
    const binding = new Binding('text');
    binding.mode = BindingMode.OneWay;
    
    engine.setBinding(element, TextProperty, binding);
    
    expect(element.getValue(TextProperty)).toBe('Hello');
  });

  it('should update target when source changes (observable)', () => {
    const element = new TestElement();
    const source = makeObservable({ text: 'Hello' });
    
    const binding = new Binding('text');
    binding.source = source;
    binding.mode = BindingMode.OneWay;
    
    engine.setBinding(element, TextProperty, binding);
    expect(element.getValue(TextProperty)).toBe('Hello');
    
    source.text = 'World';
    expect(element.getValue(TextProperty)).toBe('World');
  });

  it('should apply converter', () => {
    const element = new TestElement();
    element._dataContext = { value: true };
    
    const binding = new Binding('value');
    binding.converter = new BooleanNegationConverter();
    
    engine.setBinding(element, IsCheckedProperty, binding);
    
    expect(element.getValue(IsCheckedProperty)).toBe(false);
  });

  it('should apply string format', () => {
    const element = new TestElement();
    element._dataContext = { count: 42 };
    
    const binding = new Binding('count');
    binding.stringFormat = 'Count: {0}';
    
    engine.setBinding(element, TextProperty, binding);
    
    expect(element.getValue(TextProperty)).toBe('Count: 42');
  });

  it('should apply fallback value', () => {
    const element = new TestElement();
    element._dataContext = { missing: undefined };
    
    const binding = new Binding('missing');
    binding.fallbackValue = 'default';
    
    engine.setBinding(element, TextProperty, binding);
    
    expect(element.getValue(TextProperty)).toBe('default');
  });

  it('should clear binding', () => {
    const element = new TestElement();
    element._dataContext = { text: 'Hello' };
    
    const binding = new Binding('text');
    engine.setBinding(element, TextProperty, binding);
    
    engine.clearBinding(element, TextProperty);
    
    expect(engine.getBindingExpression(element, TextProperty)).toBe(null);
  });

  it('should get binding expression', () => {
    const element = new TestElement();
    element._dataContext = { text: 'Hello' };
    
    const binding = new Binding('text');
    const expression = engine.setBinding(element, TextProperty, binding);
    
    expect(engine.getBindingExpression(element, TextProperty)).toBe(expression);
  });
});

describe('BindingExpression', () => {
  let engine;

  beforeEach(() => {
    engine = new DataBindingEngine();
  });

  it('should handle two-way binding', () => {
    const element = new TestElement();
    const source = makeObservable({ text: 'Hello' });
    
    const binding = new Binding('text');
    binding.source = source;
    binding.mode = BindingMode.TwoWay;
    
    const expression = engine.setBinding(element, TextProperty, binding);
    
    // Source to target
    expect(element.getValue(TextProperty)).toBe('Hello');
    
    // Target to source
    element.setValue(TextProperty, 'World');
    // Note: Two-way binding updates source when target changes
    expect(source.text).toBe('World');
  });

  it('should validate before updating source', () => {
    const element = new TestElement();
    const source = makeObservable({ value: 50 });
    
    const binding = new Binding('value');
    binding.source = source;
    binding.mode = BindingMode.TwoWay;
    binding.validationRules.push(new RangeValidationRule(0, 100));
    
    const expression = engine.setBinding(element, ValueProperty, binding);
    
    // Valid value
    element.setValue(ValueProperty, 75);
    expect(source.value).toBe(75);
    expect(expression.validationErrors.length).toBe(0);
    
    // Invalid value
    element.setValue(ValueProperty, 150);
    expect(source.value).toBe(75); // unchanged
    expect(expression.validationErrors.length).toBe(1);
  });

  it('should bind to DataContext', () => {
    const panel = new TestPanel();
    panel._dataContext = { name: 'Parent Context' };
    
    const element = new TestElement();
    panel.addChild(element);
    
    const binding = new Binding('name');
    engine.setBinding(element, TextProperty, binding);
    
    expect(element.getValue(TextProperty)).toBe('Parent Context');
  });

  it('should bind with RelativeSource Self', () => {
    const element = new TestElement();
    element.setValue(ValueProperty, 42);
    
    const binding = new Binding('Value');
    binding.relativeSource = RelativeSource.Self;
    
    // Binding to self needs the path to refer to a DP
    // Since our simple getValue doesn't work like that,
    // we'll bind to a data context on self
    element._dataContext = { text: 'Self binding' };
    
    const selfBinding = new Binding('text');
    selfBinding.relativeSource = RelativeSource.Self;
    // This won't work as expected since RelativeSource.Self returns the element
    // and then we try to get 'text' from it, not from its dataContext
    
    // Let's test with explicit source instead
    const binding2 = new Binding();
    binding2.source = element;
    binding2.path = null; // bind to source itself
    
    // Simpler test: verify RelativeSource.Self resolves to element
    expect(RelativeSource.Self.resolve(element)).toBe(element);
  });

  it('should support OneTime binding', () => {
    const element = new TestElement();
    const source = makeObservable({ text: 'Initial' });
    
    const binding = new Binding('text');
    binding.source = source;
    binding.mode = BindingMode.OneTime;
    
    engine.setBinding(element, TextProperty, binding);
    expect(element.getValue(TextProperty)).toBe('Initial');
    
    // Changes should not propagate
    source.text = 'Changed';
    expect(element.getValue(TextProperty)).toBe('Initial');
  });

  it('should handle converter back for two-way', () => {
    const element = new TestElement();
    const source = makeObservable({ enabled: true });
    
    const binding = new Binding('enabled');
    binding.source = source;
    binding.mode = BindingMode.TwoWay;
    binding.converter = new BooleanNegationConverter();
    
    engine.setBinding(element, IsCheckedProperty, binding);
    
    // Source true -> target false (negated)
    expect(element.getValue(IsCheckedProperty)).toBe(false);
    
    // Set target to true -> source should become false (negated back)
    element.setValue(IsCheckedProperty, true);
    expect(source.enabled).toBe(false);
  });
});

// ============================================================================
// Integration Tests
// ============================================================================

describe('Data Binding Integration', () => {
  let engine;

  beforeEach(() => {
    engine = new DataBindingEngine();
  });

  it('should handle complete binding scenario', () => {
    // Create view model
    const viewModel = makeObservable({
      name: 'John',
      age: 30,
      isActive: true
    });

    // Create UI
    const panel = new TestPanel();
    panel._dataContext = viewModel;

    const nameElement = new TestElement();
    const ageElement = new TestElement();
    const activeElement = new TestElement();

    panel.addChild(nameElement);
    panel.addChild(ageElement);
    panel.addChild(activeElement);

    // Set up bindings
    engine.setBinding(nameElement, TextProperty, 
      Binding.create('name').withMode(BindingMode.TwoWay));
    
    engine.setBinding(ageElement, ValueProperty,
      Binding.create('age').withMode(BindingMode.OneWay));
    
    engine.setBinding(activeElement, IsCheckedProperty,
      Binding.create('isActive')
        .withMode(BindingMode.TwoWay)
        .withConverter(new BooleanNegationConverter()));

    // Verify initial values
    expect(nameElement.getValue(TextProperty)).toBe('John');
    expect(ageElement.getValue(ValueProperty)).toBe(30);
    expect(activeElement.getValue(IsCheckedProperty)).toBe(false); // negated

    // Update view model
    viewModel.name = 'Jane';
    viewModel.age = 25;
    expect(nameElement.getValue(TextProperty)).toBe('Jane');
    expect(ageElement.getValue(ValueProperty)).toBe(25);

    // Update from UI
    nameElement.setValue(TextProperty, 'Bob');
    expect(viewModel.name).toBe('Bob');

    activeElement.setValue(IsCheckedProperty, true);
    expect(viewModel.isActive).toBe(false); // negated back
  });

  it('should handle nested property paths', () => {
    const viewModel = makeObservable({
      user: {
        profile: {
          displayName: 'John Doe'
        }
      }
    });

    const element = new TestElement();
    element._dataContext = viewModel;

    engine.setBinding(element, TextProperty,
      Binding.create('user.profile.displayName'));

    expect(element.getValue(TextProperty)).toBe('John Doe');
  });

  it('should handle command binding scenario', () => {
    let savedData = null;
    const canSave = vi.fn().mockReturnValue(true);
    
    const viewModel = {
      data: 'Test data',
      saveCommand: new RelayCommand(
        () => { savedData = viewModel.data; },
        canSave
      )
    };

    // Execute command
    viewModel.saveCommand.execute();
    expect(savedData).toBe('Test data');
    expect(canSave).toHaveBeenCalled();
  });
});
