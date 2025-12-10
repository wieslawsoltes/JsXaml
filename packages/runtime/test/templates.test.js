/**
 * @fileoverview Tests for JsXaml Templates and Items Controls System
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  FrameworkTemplate,
  ControlTemplate,
  DataTemplate,
  HierarchicalDataTemplate,
  DataTemplateSelector,
  TypeBasedTemplateSelector,
  PropertyBasedTemplateSelector,
  ContentPresenter,
  TextPresenter,
  ItemContainerGenerator,
  ItemsControl,
  ItemsPresenter,
  VirtualizationMode,
  VirtualizingItemsControl,
  SelectionMode,
  Selector,
  ListBox,
  ListBoxItem,
  ComboBox,
  ComboBoxItem,
  TreeView,
  TreeViewItem,
} from '../src/templates.js';
import {
  VisualState,
  VisualTransition,
  VisualStateGroup,
  VisualStateManager,
} from '../src/animations.js';
import { DependencyObject, DependencyProperty } from '../src/dependency-property.js';
import { ObservableCollection, CollectionChangeAction } from '../src/binding.js';

// ============================================================================
// Test Helpers
// ============================================================================

class TestControl extends DependencyObject {
  constructor() {
    super();
    this._name = null;
    this.children = [];
    this._child = null;
  }

  get name() {
    return this._name;
  }

  set name(value) {
    this._name = value;
  }

  get background() {
    return this.getValue(TestControl.BackgroundProperty);
  }

  set background(value) {
    this.setValue(TestControl.BackgroundProperty, value);
  }
}

TestControl.BackgroundProperty = DependencyProperty.register(
  'Background',
  TestControl,
  { defaultValue: 'transparent' }
);

class TestButton extends TestControl {
  get content() {
    return this.getValue(TestButton.ContentProperty);
  }

  set content(value) {
    this.setValue(TestButton.ContentProperty, value);
  }
}

TestButton.ContentProperty = DependencyProperty.register(
  'Content',
  TestButton,
  { defaultValue: null }
);

class TestBorder extends DependencyObject {
  constructor() {
    super();
    this._child = null;
  }
}

class TestTextBlock extends DependencyObject {
  constructor() {
    super();
  }

  get text() {
    return this.getValue(TestTextBlock.TextProperty);
  }

  set text(value) {
    this.setValue(TestTextBlock.TextProperty, value);
  }
}

TestTextBlock.TextProperty = DependencyProperty.register(
  'Text',
  TestTextBlock,
  { defaultValue: '' }
);

// Test data classes
class Person {
  constructor(name, age, type = 'regular') {
    this.name = name;
    this.age = age;
    this.type = type;
  }
}

class Employee extends Person {
  constructor(name, age, department) {
    super(name, age);
    this.department = department;
  }
}

// ============================================================================
// FrameworkTemplate Tests
// ============================================================================

describe('FrameworkTemplate', () => {
  it('should initialize with null template content', () => {
    const template = new FrameworkTemplate();
    expect(template.templateContent).toBeNull();
    expect(template.isSealed).toBe(false);
  });

  it('should set template content', () => {
    const template = new FrameworkTemplate();
    const factory = () => new TestControl();
    
    template.templateContent = factory;
    expect(template.templateContent).toBe(factory);
  });

  it('should seal template', () => {
    const template = new FrameworkTemplate();
    template.seal();
    expect(template.isSealed).toBe(true);
  });

  it('should throw when modifying sealed template', () => {
    const template = new FrameworkTemplate();
    template.seal();
    
    expect(() => {
      template.templateContent = () => {};
    }).toThrow('Cannot modify sealed template');
  });

  it('should create instance from template content', () => {
    const template = new FrameworkTemplate();
    template.templateContent = () => new TestControl();
    
    const instance = template.createInstance();
    expect(instance).toBeInstanceOf(TestControl);
  });

  it('should return null when no template content', () => {
    const template = new FrameworkTemplate();
    expect(template.createInstance()).toBeNull();
  });

  it('should set templated parent on instance', () => {
    const template = new FrameworkTemplate();
    const parent = new TestControl();
    
    template.templateContent = () => new TestControl();
    
    const instance = template.createInstance(parent);
    expect(instance._templatedParent).toBe(parent);
  });

  it('should register named elements', () => {
    const template = new FrameworkTemplate();
    
    template.templateContent = () => {
      const root = new TestControl();
      root._name = 'PART_Root';
      return root;
    };
    
    const instance = template.createInstance(new TestControl());
    expect(template.findName('PART_Root')).toBe(instance);
  });

  it('should find name returns null for unknown name', () => {
    const template = new FrameworkTemplate();
    expect(template.findName('unknown')).toBeNull();
  });
});

// ============================================================================
// ControlTemplate Tests
// ============================================================================

describe('ControlTemplate', () => {
  it('should initialize with target type', () => {
    const template = new ControlTemplate(TestButton);
    expect(template.targetType).toBe(TestButton);
    expect(template.triggers).toEqual([]);
  });

  it('should add triggers', () => {
    const template = new ControlTemplate();
    const trigger = { isActive: () => true, apply: () => {} };
    
    template.addTrigger(trigger);
    expect(template.triggers).toContain(trigger);
  });

  it('should chain addTrigger', () => {
    const template = new ControlTemplate();
    const result = template.addTrigger({ isActive: () => true, apply: () => {} });
    expect(result).toBe(template);
  });

  it('should throw when adding trigger to sealed template', () => {
    const template = new ControlTemplate();
    template.seal();
    
    expect(() => {
      template.addTrigger({});
    }).toThrow('Cannot modify sealed template');
  });

  it('should apply template to control', () => {
    const template = new ControlTemplate(TestButton);
    template.templateContent = () => {
      const border = new TestBorder();
      const textBlock = new TestTextBlock();
      border._child = textBlock;
      return border;
    };
    
    const button = new TestButton();
    const instance = template.apply(button);
    
    expect(instance).toBeInstanceOf(TestBorder);
    expect(instance._templatedParent).toBe(button);
  });

  it('should apply active triggers', () => {
    const applyFn = vi.fn();
    const template = new ControlTemplate();
    template.templateContent = () => new TestControl();
    template.addTrigger({
      isActive: () => true,
      apply: applyFn
    });
    
    const control = new TestControl();
    template.apply(control);
    
    expect(applyFn).toHaveBeenCalledWith(control);
  });

  it('should not apply inactive triggers', () => {
    const applyFn = vi.fn();
    const template = new ControlTemplate();
    template.templateContent = () => new TestControl();
    template.addTrigger({
      isActive: () => false,
      apply: applyFn
    });
    
    const control = new TestControl();
    template.apply(control);
    
    expect(applyFn).not.toHaveBeenCalled();
  });
});

// ============================================================================
// DataTemplate Tests
// ============================================================================

describe('DataTemplate', () => {
  it('should initialize with data type', () => {
    const template = new DataTemplate(Person);
    expect(template.dataType).toBe(Person);
  });

  it('should create instance with data context', () => {
    const template = new DataTemplate();
    template.templateContent = () => new TestTextBlock();
    
    const person = new Person('John', 30);
    const instance = template.createInstanceWithData(person);
    
    expect(instance._dataContext).toBe(person);
    expect(instance.dataContext).toBe(person);
  });
});

// ============================================================================
// HierarchicalDataTemplate Tests
// ============================================================================

describe('HierarchicalDataTemplate', () => {
  it('should have items source path', () => {
    const template = new HierarchicalDataTemplate();
    template.itemsSource = 'children';
    expect(template.itemsSource).toBe('children');
  });

  it('should have item template', () => {
    const template = new HierarchicalDataTemplate();
    const childTemplate = new DataTemplate();
    template.itemTemplate = childTemplate;
    expect(template.itemTemplate).toBe(childTemplate);
  });
});

// ============================================================================
// DataTemplateSelector Tests
// ============================================================================

describe('DataTemplateSelector', () => {
  it('should return null by default', () => {
    const selector = new DataTemplateSelector();
    expect(selector.selectTemplate({}, null)).toBeNull();
  });
});

describe('TypeBasedTemplateSelector', () => {
  let selector;
  let personTemplate;
  let employeeTemplate;
  let defaultTemplate;

  beforeEach(() => {
    selector = new TypeBasedTemplateSelector();
    personTemplate = new DataTemplate(Person);
    employeeTemplate = new DataTemplate(Employee);
    defaultTemplate = new DataTemplate();
    
    selector.addTemplate(Person, personTemplate);
    selector.addTemplate(Employee, employeeTemplate);
    selector.setDefault(defaultTemplate);
  });

  it('should select template by type', () => {
    const person = new Person('John', 30);
    expect(selector.selectTemplate(person, null)).toBe(personTemplate);
  });

  it('should select template for subclass', () => {
    const employee = new Employee('Jane', 25, 'IT');
    expect(selector.selectTemplate(employee, null)).toBe(employeeTemplate);
  });

  it('should return default for unknown type', () => {
    const obj = { name: 'test' };
    expect(selector.selectTemplate(obj, null)).toBe(defaultTemplate);
  });

  it('should return default for null item', () => {
    expect(selector.selectTemplate(null, null)).toBe(defaultTemplate);
  });

  it('should chain addTemplate', () => {
    const result = new TypeBasedTemplateSelector().addTemplate(Person, personTemplate);
    expect(result).toBeInstanceOf(TypeBasedTemplateSelector);
  });

  it('should chain setDefault', () => {
    const result = new TypeBasedTemplateSelector().setDefault(defaultTemplate);
    expect(result).toBeInstanceOf(TypeBasedTemplateSelector);
  });

  it('should select template by type name string', () => {
    const selector = new TypeBasedTemplateSelector();
    selector.addTemplate('Person', personTemplate);
    
    const person = new Person('John', 30);
    expect(selector.selectTemplate(person, null)).toBe(personTemplate);
  });
});

describe('PropertyBasedTemplateSelector', () => {
  let selector;
  let managerTemplate;
  let regularTemplate;
  let defaultTemplate;

  beforeEach(() => {
    selector = new PropertyBasedTemplateSelector('type');
    managerTemplate = new DataTemplate();
    regularTemplate = new DataTemplate();
    defaultTemplate = new DataTemplate();
    
    selector.addTemplate('manager', managerTemplate);
    selector.addTemplate('regular', regularTemplate);
    selector.setDefault(defaultTemplate);
  });

  it('should select template by property value', () => {
    const manager = new Person('John', 40, 'manager');
    expect(selector.selectTemplate(manager, null)).toBe(managerTemplate);
  });

  it('should return default for unknown value', () => {
    const person = new Person('Jane', 25, 'contractor');
    expect(selector.selectTemplate(person, null)).toBe(defaultTemplate);
  });

  it('should return default for null item', () => {
    expect(selector.selectTemplate(null, null)).toBe(defaultTemplate);
  });
});

// ============================================================================
// ContentPresenter Tests
// ============================================================================

describe('ContentPresenter', () => {
  it('should initialize with null content', () => {
    const presenter = new ContentPresenter();
    expect(presenter.content).toBeNull();
    expect(presenter.contentTemplate).toBeNull();
  });

  it('should update child when content changes', () => {
    const presenter = new ContentPresenter();
    presenter.content = 'Hello';
    
    expect(presenter._child).not.toBeNull();
    expect(presenter._child).toBeInstanceOf(TextPresenter);
    expect(presenter._child.text).toBe('Hello');
  });

  it('should use content template when provided', () => {
    const presenter = new ContentPresenter();
    const template = new DataTemplate();
    template.templateContent = () => {
      const textBlock = new TestTextBlock();
      return textBlock;
    };
    
    presenter.contentTemplate = template;
    presenter.content = new Person('John', 30);
    
    expect(presenter._child).toBeInstanceOf(TestTextBlock);
  });

  it('should use content template selector', () => {
    const presenter = new ContentPresenter();
    const template = new DataTemplate();
    template.templateContent = () => new TestTextBlock();
    
    const selector = new TypeBasedTemplateSelector();
    selector.addTemplate(Person, template);
    
    presenter.contentTemplateSelector = selector;
    presenter.content = new Person('John', 30);
    
    expect(presenter._child).toBeInstanceOf(TestTextBlock);
  });

  it('should use visual content directly', () => {
    const presenter = new ContentPresenter();
    const visual = new TestControl();
    
    presenter.content = visual;
    
    expect(presenter._child).toBe(visual);
  });

  it('should set logical parent on child', () => {
    const presenter = new ContentPresenter();
    presenter.content = 'Hello';
    
    expect(presenter._child._logicalParent).toBe(presenter);
  });

  it('should clear child when content is null', () => {
    const presenter = new ContentPresenter();
    presenter.content = 'Hello';
    presenter.content = null;
    
    expect(presenter._child).toBeNull();
  });
});

describe('TextPresenter', () => {
  it('should have text property', () => {
    const presenter = new TextPresenter();
    presenter.text = 'Hello World';
    expect(presenter.text).toBe('Hello World');
  });
});

// ============================================================================
// ItemContainerGenerator Tests
// ============================================================================

describe('ItemContainerGenerator', () => {
  let itemsControl;
  let generator;

  beforeEach(() => {
    itemsControl = new ItemsControl();
    generator = new ItemContainerGenerator(itemsControl);
  });

  it('should generate container for item', () => {
    const item = new Person('John', 30);
    const container = generator.generateContainer(item, 0);
    
    expect(container).toBeInstanceOf(ContentPresenter);
    expect(container._dataContext).toBe(item);
    expect(container._itemIndex).toBe(0);
  });

  it('should get container for item', () => {
    const item = new Person('John', 30);
    const container = generator.generateContainer(item, 0);
    
    expect(generator.getContainer(item)).toBe(container);
  });

  it('should return null for unknown item', () => {
    expect(generator.getContainer({})).toBeNull();
  });

  it('should get item from container', () => {
    const item = new Person('John', 30);
    const container = generator.generateContainer(item, 0);
    
    expect(generator.getItem(container)).toBe(item);
  });

  it('should recycle container', () => {
    const item = new Person('John', 30);
    generator.generateContainer(item, 0);
    
    generator.recycleContainer(item);
    
    expect(generator.getContainer(item)).toBeNull();
  });

  it('should reuse recycled container', () => {
    const item1 = new Person('John', 30);
    const container1 = generator.generateContainer(item1, 0);
    generator.recycleContainer(item1);
    
    const item2 = new Person('Jane', 25);
    const container2 = generator.generateContainer(item2, 0);
    
    expect(container2).toBe(container1);
  });

  it('should clear all containers', () => {
    const item1 = new Person('John', 30);
    const item2 = new Person('Jane', 25);
    
    generator.generateContainer(item1, 0);
    generator.generateContainer(item2, 1);
    
    generator.clear();
    
    expect(generator.getContainer(item1)).toBeNull();
    expect(generator.getContainer(item2)).toBeNull();
  });
});

// ============================================================================
// ItemsControl Tests
// ============================================================================

describe('ItemsControl', () => {
  it('should initialize with null items source', () => {
    const control = new ItemsControl();
    expect(control.itemsSource).toBeNull();
    expect(control.itemCount).toBe(0);
  });

  it('should set items source from array', () => {
    const control = new ItemsControl();
    const items = [1, 2, 3];
    
    control.itemsSource = items;
    
    expect(control.itemsSource).toBe(items);
    expect(control.itemCount).toBe(3);
  });

  it('should generate containers for array items', () => {
    const control = new ItemsControl();
    control.itemsSource = ['a', 'b', 'c'];
    
    expect(control.itemContainers.length).toBe(3);
  });

  it('should set data context on containers', () => {
    const control = new ItemsControl();
    control.itemsSource = ['a', 'b', 'c'];
    
    expect(control.getContainerAt(0)._dataContext).toBe('a');
    expect(control.getContainerAt(1)._dataContext).toBe('b');
    expect(control.getContainerAt(2)._dataContext).toBe('c');
  });

  it('should get item at index', () => {
    const control = new ItemsControl();
    control.itemsSource = ['a', 'b', 'c'];
    
    expect(control.getItemAt(0)).toBe('a');
    expect(control.getItemAt(1)).toBe('b');
    expect(control.getItemAt(2)).toBe('c');
  });

  it('should use item template', () => {
    const control = new ItemsControl();
    const template = new DataTemplate();
    template.templateContent = () => new TestTextBlock();
    
    control.itemTemplate = template;
    control.itemsSource = [new Person('John', 30)];
    
    const container = control.getContainerAt(0);
    expect(container._child).toBeInstanceOf(TestTextBlock);
  });

  it('should use item template selector', () => {
    const control = new ItemsControl();
    const template = new DataTemplate();
    template.templateContent = () => new TestTextBlock();
    
    const selector = new TypeBasedTemplateSelector();
    selector.addTemplate(Person, template);
    
    control.itemTemplateSelector = selector;
    control.itemsSource = [new Person('John', 30)];
    
    const container = control.getContainerAt(0);
    expect(container._child).toBeInstanceOf(TestTextBlock);
  });

  it('should clear containers when items source changes', () => {
    const control = new ItemsControl();
    control.itemsSource = ['a', 'b', 'c'];
    control.itemsSource = ['x', 'y'];
    
    expect(control.itemContainers.length).toBe(2);
    expect(control.getContainerAt(0)._dataContext).toBe('x');
  });

  it('should respond to ObservableCollection changes', () => {
    const control = new ItemsControl();
    const collection = new ObservableCollection();
    collection.add('a');
    collection.add('b');
    
    control.itemsSource = collection;
    expect(control.itemContainers.length).toBe(2);
    
    collection.add('c');
    expect(control.itemContainers.length).toBe(3);
    
    collection.removeAt(0);
    expect(control.itemContainers.length).toBe(2);
    expect(control.getContainerAt(0)._dataContext).toBe('b');
  });

  it('should handle ObservableCollection replace', () => {
    const control = new ItemsControl();
    const collection = new ObservableCollection();
    collection.add('a');
    collection.add('b');
    
    control.itemsSource = collection;
    collection.set(0, 'x');
    
    expect(control.getContainerAt(0)._dataContext).toBe('x');
  });

  it('should handle ObservableCollection reset', () => {
    const control = new ItemsControl();
    const collection = new ObservableCollection();
    collection.add('a');
    collection.add('b');
    
    control.itemsSource = collection;
    collection.clear();
    
    expect(control.itemContainers.length).toBe(0);
  });

  it('should update container indices on remove', () => {
    const control = new ItemsControl();
    const collection = new ObservableCollection();
    collection.add('a');
    collection.add('b');
    collection.add('c');
    
    control.itemsSource = collection;
    collection.removeAt(0);
    
    expect(control.getContainerAt(0)._itemIndex).toBe(0);
    expect(control.getContainerAt(1)._itemIndex).toBe(1);
  });

  it('should unsubscribe from old collection', () => {
    const control = new ItemsControl();
    const collection1 = new ObservableCollection();
    const collection2 = new ObservableCollection();
    
    collection1.add('a');
    control.itemsSource = collection1;
    
    collection2.add('x');
    control.itemsSource = collection2;
    
    // Adding to old collection should not affect control
    collection1.add('b');
    expect(control.itemContainers.length).toBe(1);
    expect(control.getContainerAt(0)._dataContext).toBe('x');
  });
});

// ============================================================================
// VirtualizingItemsControl Tests
// ============================================================================

describe('VirtualizingItemsControl', () => {
  it('should have recycling mode by default', () => {
    const control = new VirtualizingItemsControl();
    expect(control.virtualizationMode).toBe(VirtualizationMode.Recycling);
  });

  it('should not generate all containers with virtualization', () => {
    const control = new VirtualizingItemsControl();
    const items = Array.from({ length: 1000 }, (_, i) => i);
    
    control.itemsSource = items;
    
    // No containers generated yet (virtualized)
    expect(control.realizedContainers.length).toBe(0);
  });

  it('should generate all containers when virtualization is disabled', () => {
    const control = new VirtualizingItemsControl();
    control.virtualizationMode = VirtualizationMode.None;
    
    const items = [1, 2, 3];
    control.itemsSource = items;
    
    expect(control.itemContainers.length).toBe(3);
  });

  it('should realize containers for visible viewport', () => {
    const control = new VirtualizingItemsControl();
    control.estimatedItemHeight = 50;
    
    const items = Array.from({ length: 100 }, (_, i) => i);
    control.itemsSource = items;
    
    // Viewport shows items 0-9 (500px / 50px = 10 items)
    control.updateViewport(0, 500);
    
    // Should realize items 0-12 (with 2 buffer on each side)
    expect(control.realizedContainers.length).toBeGreaterThan(0);
    expect(control.realizedContainers.length).toBeLessThan(100);
  });

  it('should recycle containers when scrolling', () => {
    const control = new VirtualizingItemsControl();
    control.estimatedItemHeight = 50;
    
    const items = Array.from({ length: 100 }, (_, i) => i);
    control.itemsSource = items;
    
    control.updateViewport(0, 500);
    const initialContainers = control.realizedContainers.length;
    
    // Scroll down
    control.updateViewport(2500, 500);
    
    // Should have containers for visible range (similar count, different items)
    expect(control.realizedContainers.length).toBeGreaterThan(0);
    // Containers should be for different items now
    const firstContainer = control.realizedContainers[0];
    expect(firstContainer._dataContext).toBeGreaterThan(40);
  });

  it('should not update when range unchanged', () => {
    const control = new VirtualizingItemsControl();
    control.estimatedItemHeight = 50;
    
    const items = Array.from({ length: 100 }, (_, i) => i);
    control.itemsSource = items;
    
    control.updateViewport(0, 500);
    const containers1 = control.realizedContainers;
    
    // Same viewport
    control.updateViewport(0, 500);
    const containers2 = control.realizedContainers;
    
    // Should be same containers
    expect(containers1.length).toBe(containers2.length);
  });

  it('should calculate total height', () => {
    const control = new VirtualizingItemsControl();
    control.estimatedItemHeight = 50;
    
    const items = Array.from({ length: 100 }, (_, i) => i);
    control.itemsSource = items;
    
    expect(control.totalHeight).toBe(5000);
  });

  it('should calculate container offset', () => {
    const control = new VirtualizingItemsControl();
    control.estimatedItemHeight = 50;
    
    expect(control.getContainerOffset(0)).toBe(0);
    expect(control.getContainerOffset(5)).toBe(250);
    expect(control.getContainerOffset(10)).toBe(500);
  });

  it('should handle reset with virtualization', () => {
    const control = new VirtualizingItemsControl();
    control.estimatedItemHeight = 50;
    
    const collection = new ObservableCollection();
    for (let i = 0; i < 100; i++) {
      collection.add(i);
    }
    
    control.itemsSource = collection;
    control.updateViewport(0, 500);
    
    // Clear the collection
    collection.clear();
    
    // Viewport indices should be reset, so realized containers map is cleared
    // but updateViewport hasn't been called yet with new data
    // The _realizedContainers map is cleared on reset
    expect(control._realizedContainers.size).toBe(0);
  });

  it('should skip viewport update when no items', () => {
    const control = new VirtualizingItemsControl();
    control.updateViewport(0, 500);
    expect(control.realizedContainers.length).toBe(0);
  });
});

// ============================================================================
// Selector Tests
// ============================================================================

describe('Selector', () => {
  it('should initialize with no selection', () => {
    const selector = new Selector();
    expect(selector.selectedItem).toBeNull();
    expect(selector.selectedIndex).toBe(-1);
    expect(selector.selectedItems).toEqual([]);
  });

  it('should have single selection mode by default', () => {
    const selector = new Selector();
    expect(selector.selectionMode).toBe(SelectionMode.Single);
  });

  it('should select item', () => {
    const selector = new Selector();
    selector.itemsSource = ['a', 'b', 'c'];
    
    selector.select('b');
    
    expect(selector.selectedItem).toBe('b');
    expect(selector.selectedIndex).toBe(1);
    expect(selector.isSelected('b')).toBe(true);
  });

  it('should select by index', () => {
    const selector = new Selector();
    selector.itemsSource = ['a', 'b', 'c'];
    
    selector.selectAt(2);
    
    expect(selector.selectedItem).toBe('c');
    expect(selector.selectedIndex).toBe(2);
  });

  it('should deselect item', () => {
    const selector = new Selector();
    selector.itemsSource = ['a', 'b', 'c'];
    
    selector.select('b');
    selector.deselect('b');
    
    expect(selector.selectedItem).toBeNull();
    expect(selector.isSelected('b')).toBe(false);
  });

  it('should toggle selection', () => {
    const selector = new Selector();
    selector.itemsSource = ['a', 'b', 'c'];
    
    selector.toggleSelection('b');
    expect(selector.isSelected('b')).toBe(true);
    
    selector.toggleSelection('b');
    expect(selector.isSelected('b')).toBe(false);
  });

  it('should clear selection', () => {
    const selector = new Selector();
    selector.itemsSource = ['a', 'b', 'c'];
    
    selector.select('a');
    selector.clearSelection();
    
    expect(selector.selectedItem).toBeNull();
    expect(selector.selectedItems).toEqual([]);
  });

  it('should support multiple selection', () => {
    const selector = new Selector();
    selector.selectionMode = SelectionMode.Multiple;
    selector.itemsSource = ['a', 'b', 'c'];
    
    selector.select('a');
    selector.select('c');
    
    expect(selector.selectedItems).toContain('a');
    expect(selector.selectedItems).toContain('c');
    expect(selector.selectedItems.length).toBe(2);
  });

  it('should clear previous selection in single mode', () => {
    const selector = new Selector();
    selector.itemsSource = ['a', 'b', 'c'];
    
    selector.select('a');
    selector.select('b');
    
    expect(selector.selectedItems).toEqual(['b']);
  });

  it('should notify selection changed', () => {
    const selector = new Selector();
    selector.itemsSource = ['a', 'b', 'c'];
    
    const handler = vi.fn();
    selector.addSelectionChangedHandler(handler);
    
    selector.select('b');
    
    expect(handler).toHaveBeenCalledWith({
      selectedItems: ['b'],
      selectedItem: 'b',
      selectedIndex: 1
    });
  });

  it('should remove selection changed handler', () => {
    const selector = new Selector();
    selector.itemsSource = ['a', 'b', 'c'];
    
    const handler = vi.fn();
    selector.addSelectionChangedHandler(handler);
    selector.removeSelectionChangedHandler(handler);
    
    selector.select('b');
    
    expect(handler).not.toHaveBeenCalled();
  });

  it('should update selection when selectedItem property changes', () => {
    const selector = new Selector();
    selector.itemsSource = ['a', 'b', 'c'];
    
    selector.selectedItem = 'b';
    
    expect(selector.isSelected('b')).toBe(true);
  });

  it('should update selection when selectedIndex property changes', () => {
    const selector = new Selector();
    selector.itemsSource = ['a', 'b', 'c'];
    
    selector.selectedIndex = 2;
    
    expect(selector.isSelected('c')).toBe(true);
    expect(selector.selectedItem).toBe('c');
  });

  it('should clear selection when selectedIndex is -1', () => {
    const selector = new Selector();
    selector.itemsSource = ['a', 'b', 'c'];
    
    selector.select('b');
    selector.selectedIndex = -1;
    
    expect(selector.selectedItem).toBeNull();
    expect(selector.selectedItems).toEqual([]);
  });
});

// ============================================================================
// ListBox Tests
// ============================================================================

describe('ListBox', () => {
  it('should create ListBoxItem containers', () => {
    const listBox = new ListBox();
    listBox.itemsSource = ['a', 'b', 'c'];
    
    expect(listBox.getContainerAt(0)).toBeInstanceOf(ListBoxItem);
  });

  it('should inherit from Selector', () => {
    const listBox = new ListBox();
    listBox.itemsSource = ['a', 'b', 'c'];
    
    listBox.select('b');
    expect(listBox.selectedItem).toBe('b');
  });
});

describe('ListBoxItem', () => {
  it('should have isSelected property', () => {
    const item = new ListBoxItem();
    expect(item.isSelected).toBe(false);
    
    item.isSelected = true;
    expect(item.isSelected).toBe(true);
  });
});

// ============================================================================
// ComboBox Tests
// ============================================================================

describe('ComboBox', () => {
  it('should create ComboBoxItem containers', () => {
    const comboBox = new ComboBox();
    comboBox.itemsSource = ['a', 'b', 'c'];
    
    expect(comboBox.getContainerAt(0)).toBeInstanceOf(ComboBoxItem);
  });

  it('should have isDropDownOpen property', () => {
    const comboBox = new ComboBox();
    expect(comboBox.isDropDownOpen).toBe(false);
    
    comboBox.isDropDownOpen = true;
    expect(comboBox.isDropDownOpen).toBe(true);
  });

  it('should toggle dropdown', () => {
    const comboBox = new ComboBox();
    
    comboBox.toggleDropDown();
    expect(comboBox.isDropDownOpen).toBe(true);
    
    comboBox.toggleDropDown();
    expect(comboBox.isDropDownOpen).toBe(false);
  });

  it('should have displayMemberPath property', () => {
    const comboBox = new ComboBox();
    comboBox.displayMemberPath = 'name';
    expect(comboBox.displayMemberPath).toBe('name');
  });

  it('should get display text from selected item', () => {
    const comboBox = new ComboBox();
    comboBox.itemsSource = [
      { name: 'John', age: 30 },
      { name: 'Jane', age: 25 }
    ];
    comboBox.displayMemberPath = 'name';
    
    comboBox.selectAt(0);
    
    expect(comboBox.displayText).toBe('John');
  });

  it('should return empty string when no selection', () => {
    const comboBox = new ComboBox();
    expect(comboBox.displayText).toBe('');
  });

  it('should use String conversion without displayMemberPath', () => {
    const comboBox = new ComboBox();
    comboBox.itemsSource = ['a', 'b', 'c'];
    
    comboBox.selectAt(1);
    
    expect(comboBox.displayText).toBe('b');
  });
});

// ============================================================================
// TreeView Tests
// ============================================================================

describe('TreeView', () => {
  it('should create TreeViewItem containers', () => {
    const treeView = new TreeView();
    treeView.itemsSource = ['a', 'b', 'c'];
    
    expect(treeView.getContainerAt(0)).toBeInstanceOf(TreeViewItem);
  });

  it('should track selected item', () => {
    const treeView = new TreeView();
    expect(treeView.selectedItem).toBeNull();
  });
});

describe('TreeViewItem', () => {
  it('should have isExpanded property', () => {
    const item = new TreeViewItem();
    expect(item.isExpanded).toBe(false);
    
    item.isExpanded = true;
    expect(item.isExpanded).toBe(true);
  });

  it('should have isSelected property', () => {
    const item = new TreeViewItem();
    expect(item.isSelected).toBe(false);
    
    item.isSelected = true;
    expect(item.isSelected).toBe(true);
  });

  it('should have header property', () => {
    const item = new TreeViewItem();
    item.header = 'Node 1';
    expect(item.header).toBe('Node 1');
  });

  it('should toggle expansion', () => {
    const item = new TreeViewItem();
    
    item.toggle();
    expect(item.isExpanded).toBe(true);
    
    item.toggle();
    expect(item.isExpanded).toBe(false);
  });

  it('should be an ItemsControl for child items', () => {
    const item = new TreeViewItem();
    item.itemsSource = ['child1', 'child2'];
    
    expect(item.itemContainers.length).toBe(2);
    expect(item.getContainerAt(0)).toBeInstanceOf(TreeViewItem);
  });
});

// ============================================================================
// ItemsPresenter Tests
// ============================================================================

describe('ItemsPresenter', () => {
  it('should have null panel initially', () => {
    const presenter = new ItemsPresenter();
    expect(presenter.panel).toBeNull();
  });

  it('should connect to items control', () => {
    const presenter = new ItemsPresenter();
    const itemsControl = new ItemsControl();
    itemsControl.itemsSource = ['a', 'b', 'c'];
    
    presenter._connectToItemsControl(itemsControl);
    
    expect(presenter.panel).not.toBeNull();
    expect(presenter.panel.children.length).toBe(3);
  });

  it('should use custom items panel template', () => {
    const presenter = new ItemsPresenter();
    const itemsControl = new ItemsControl();
    
    const panelTemplate = new FrameworkTemplate();
    panelTemplate.templateContent = () => {
      const panel = new DependencyObject();
      panel.children = [];
      return panel;
    };
    
    itemsControl.itemsPanel = panelTemplate;
    itemsControl.itemsSource = ['a', 'b'];
    
    presenter._connectToItemsControl(itemsControl);
    
    expect(presenter.panel).not.toBeNull();
  });
});

// ============================================================================
// Integration Tests
// ============================================================================

describe('Integration', () => {
  it('should handle complete item template workflow', () => {
    const itemsControl = new ItemsControl();
    
    const template = new DataTemplate();
    template.templateContent = () => {
      const textBlock = new TestTextBlock();
      return textBlock;
    };
    
    itemsControl.itemTemplate = template;
    itemsControl.itemsSource = [
      new Person('John', 30),
      new Person('Jane', 25)
    ];
    
    expect(itemsControl.itemContainers.length).toBe(2);
    expect(itemsControl.getContainerAt(0)._child).toBeInstanceOf(TestTextBlock);
  });

  it('should handle dynamic collection with template selector', () => {
    const listBox = new ListBox();
    
    const personTemplate = new DataTemplate();
    personTemplate.templateContent = () => new TestTextBlock();
    
    const employeeTemplate = new DataTemplate();
    employeeTemplate.templateContent = () => new TestControl();
    
    const selector = new TypeBasedTemplateSelector();
    selector.addTemplate(Person, personTemplate);
    selector.addTemplate(Employee, employeeTemplate);
    
    listBox.itemTemplateSelector = selector;
    
    const collection = new ObservableCollection();
    collection.add(new Person('John', 30));
    listBox.itemsSource = collection;
    
    expect(listBox.getContainerAt(0)._child).toBeInstanceOf(TestTextBlock);
    
    collection.add(new Employee('Jane', 25, 'IT'));
    expect(listBox.getContainerAt(1)._child).toBeInstanceOf(TestControl);
  });

  it('should handle selection with virtualization', () => {
    const selector = new Selector();
    selector.virtualizationMode = VirtualizationMode.None;
    
    const items = Array.from({ length: 100 }, (_, i) => ({ id: i, name: `Item ${i}` }));
    selector.itemsSource = items;
    
    selector.select(items[50]);
    
    expect(selector.selectedItem).toBe(items[50]);
    expect(selector.selectedIndex).toBe(50);
  });
});

// ============================================================================
// VisualStateManager Tests
// ============================================================================

describe('VisualState', () => {
  it('should create with name', () => {
    const state = new VisualState('Normal');
    expect(state.name).toBe('Normal');
    expect(state.storyboard).toBeNull();
    expect(state.setters).toEqual([]);
  });

  it('should support fluent API', () => {
    const state = new VisualState('Pressed');
    const result = state.addSetter({ property: 'Background', value: 'Red' });
    expect(result).toBe(state);
    expect(state.setters.length).toBe(1);
  });
});

describe('VisualTransition', () => {
  it('should create with from and to', () => {
    const transition = new VisualTransition('Normal', 'Pressed');
    expect(transition.from).toBe('Normal');
    expect(transition.to).toBe('Pressed');
    expect(transition.storyboard).toBeNull();
    expect(transition.generatedDuration).toBe(0);
  });

  it('should match transitions correctly', () => {
    const exact = new VisualTransition('Normal', 'Pressed');
    const anyTo = new VisualTransition(null, 'Pressed');
    const anyFrom = new VisualTransition('Normal', null);

    expect(exact.matches('Normal', 'Pressed')).toBe(true);
    expect(exact.matches('MouseOver', 'Pressed')).toBe(false);
    
    expect(anyTo.matches('Normal', 'Pressed')).toBe(true);
    expect(anyTo.matches('MouseOver', 'Pressed')).toBe(true);
    
    expect(anyFrom.matches('Normal', 'Pressed')).toBe(true);
    expect(anyFrom.matches('Normal', 'MouseOver')).toBe(true);
  });
});

describe('VisualStateGroup', () => {
  it('should create with name', () => {
    const group = new VisualStateGroup('CommonStates');
    expect(group.name).toBe('CommonStates');
    expect(group.states).toEqual([]);
    expect(group.transitions).toEqual([]);
  });

  it('should find state by name', () => {
    const group = new VisualStateGroup('CommonStates');
    const normal = new VisualState('Normal');
    const pressed = new VisualState('Pressed');
    group.addState(normal).addState(pressed);

    expect(group.getState('Normal')).toBe(normal);
    expect(group.getState('Pressed')).toBe(pressed);
    expect(group.getState('Unknown')).toBeNull();
  });

  it('should find transition with findTransition', () => {
    const group = new VisualStateGroup('CommonStates');
    const transition = new VisualTransition('Normal', 'Pressed');
    group.addTransition(transition);

    expect(group.findTransition('Normal', 'Pressed')).toBe(transition);
    expect(group.findTransition('Pressed', 'Normal')).toBeNull();
  });

  it('should track current state', () => {
    const group = new VisualStateGroup('CommonStates');
    expect(group.currentState).toBeNull();
  });

  it('should notify state changed', () => {
    const group = new VisualStateGroup('CommonStates');
    const normal = new VisualState('Normal');
    const pressed = new VisualState('Pressed');
    group.addState(normal).addState(pressed);
    
    let changedArgs = null;
    group.addStateChangedHandler((args) => {
      changedArgs = args;
    });
    
    group._notifyStateChanged(normal, pressed);
    
    expect(changedArgs).not.toBeNull();
    expect(changedArgs.oldState).toBe(normal);
    expect(changedArgs.newState).toBe(pressed);
  });
});

describe('VisualStateManager', () => {
  class TestControl extends DependencyObject {
    constructor() {
      super();
      this._name = 'TestControl';
    }
  }

  it('should get and set visual state groups', () => {
    const control = new TestControl();
    const groups = [new VisualStateGroup('CommonStates')];

    VisualStateManager.setVisualStateGroups(control, groups);

    expect(VisualStateManager.getVisualStateGroups(control)).toBe(groups);
  });

  it('should transition to state', () => {
    const control = new TestControl();

    const group = new VisualStateGroup('CommonStates');
    const normal = new VisualState('Normal');
    const pressed = new VisualState('Pressed');
    group.addState(normal).addState(pressed);

    VisualStateManager.setVisualStateGroups(control, [group]);

    const result = VisualStateManager.goToState(control, 'Pressed', false);

    expect(result).toBe(true);
    expect(group.currentState).toBe(pressed);
  });

  it('should return false for unknown state', () => {
    const control = new TestControl();
    const group = new VisualStateGroup('CommonStates');
    group.addState(new VisualState('Normal'));

    VisualStateManager.setVisualStateGroups(control, [group]);

    const result = VisualStateManager.goToState(control, 'Unknown', false);

    expect(result).toBe(false);
  });

  it('should return true if already in state', () => {
    const control = new TestControl();
    const group = new VisualStateGroup('CommonStates');
    const normal = new VisualState('Normal');
    group.addState(normal);
    group._currentState = normal;

    VisualStateManager.setVisualStateGroups(control, [group]);

    const result = VisualStateManager.goToState(control, 'Normal', false);

    expect(result).toBe(true);
  });

  it('should get current state name for group', () => {
    const control = new TestControl();
    const group = new VisualStateGroup('CommonStates');
    const normal = new VisualState('Normal');
    group.addState(normal);
    group._currentState = normal;

    VisualStateManager.setVisualStateGroups(control, [group]);

    // getCurrentState returns name, not state object
    expect(VisualStateManager.getCurrentState(control, 'CommonStates')).toBe('Normal');
    expect(VisualStateManager.getCurrentState(control, 'Unknown')).toBeNull();
  });
});
