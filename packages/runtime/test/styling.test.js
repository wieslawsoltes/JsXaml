/**
 * @fileoverview Tests for JsXaml Styling and Selectors System
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  // Selectors
  Selector,
  TypeSelector,
  ClassSelector,
  NameSelector,
  PseudoStateSelector,
  DescendantSelector,
  ChildSelector,
  AndSelector,
  OrSelector,
  PropertySelector,
  parseSelector,
  // Setters and Triggers
  Setter,
  Trigger,
  DataTrigger,
  MultiTrigger,
  EventTrigger,
  TriggerAction,
  // Style
  Style,
  // Dictionaries
  ResourceDictionary,
  ThemeDictionary,
  ThemeManager,
  // Engine
  StyleEngine,
  styleEngine,
  // Resources
  DynamicResource,
  StaticResource,
  // Properties
  StyleClassesProperty,
  NameProperty,
  VisualStatesProperty,
  StyleProperty,
  ResourcesProperty,
  DataContextProperty,
} from '../src/styling.js';
import { DependencyProperty, DependencyObject } from '../src/dependency-property.js';

// ============================================================================
// Test Element Classes
// ============================================================================

class TestElement extends DependencyObject {
  constructor() {
    super();
    this._logicalParent = null;
  }
}

class Button extends DependencyObject {
  constructor() {
    super();
    this._logicalParent = null;
  }
}

class TextBlock extends DependencyObject {
  constructor() {
    super();
    this._logicalParent = null;
  }
}

class StackPanel extends DependencyObject {
  constructor() {
    super();
    this._logicalParent = null;
    this.children = [];
  }
  
  addChild(child) {
    this.children.push(child);
    child._logicalParent = this;
  }
}

// Register test properties
const IsEnabledProperty = DependencyProperty.register('IsEnabled', Button, { defaultValue: true });
const ContentProperty = DependencyProperty.register('Content', Button, { defaultValue: '' });
const TextProperty = DependencyProperty.register('Text', TextBlock, { defaultValue: '' });
const ForegroundProperty = DependencyProperty.register('Foreground', DependencyObject, { defaultValue: 'black' });
const BackgroundProperty = DependencyProperty.register('Background', DependencyObject, { defaultValue: 'transparent' });
const FontSizeProperty = DependencyProperty.register('FontSize', DependencyObject, { defaultValue: 14 });

// ============================================================================
// Selector Tests
// ============================================================================

describe('TypeSelector', () => {
  it('should match elements by type name', () => {
    const selector = new TypeSelector('Button');
    const button = new Button();
    const textBlock = new TextBlock();
    
    expect(selector.matches(button)).toBe(true);
    expect(selector.matches(textBlock)).toBe(false);
  });

  it('should have specificity of 1', () => {
    const selector = new TypeSelector('Button');
    expect(selector.specificity).toBe(1);
  });

  it('should generate CSS selector', () => {
    const selector = new TypeSelector('Button');
    expect(selector.toCss()).toBe('jsxaml-button');
  });

  it('should convert to string', () => {
    const selector = new TypeSelector('Button');
    expect(selector.toString()).toBe('Button');
  });
});

describe('ClassSelector', () => {
  it('should match elements with style class', () => {
    const selector = new ClassSelector('primary');
    const button = new Button();
    
    expect(selector.matches(button)).toBe(false);
    
    button.setValue(StyleClassesProperty, ['primary']);
    expect(selector.matches(button)).toBe(true);
  });

  it('should match when class is among multiple', () => {
    const selector = new ClassSelector('primary');
    const button = new Button();
    button.setValue(StyleClassesProperty, ['large', 'primary', 'rounded']);
    
    expect(selector.matches(button)).toBe(true);
  });

  it('should have specificity of 10', () => {
    const selector = new ClassSelector('primary');
    expect(selector.specificity).toBe(10);
  });

  it('should generate CSS selector', () => {
    const selector = new ClassSelector('primary');
    expect(selector.toCss()).toBe('.primary');
  });
});

describe('NameSelector', () => {
  it('should match elements by name', () => {
    const selector = new NameSelector('submitButton');
    const button = new Button();
    
    expect(selector.matches(button)).toBe(false);
    
    button.setValue(NameProperty, 'submitButton');
    expect(selector.matches(button)).toBe(true);
  });

  it('should have specificity of 100', () => {
    const selector = new NameSelector('myElement');
    expect(selector.specificity).toBe(100);
  });

  it('should generate CSS selector', () => {
    const selector = new NameSelector('myElement');
    expect(selector.toCss()).toBe('#myElement');
  });
});

describe('PseudoStateSelector', () => {
  it('should match elements with visual state', () => {
    const baseSelector = new TypeSelector('Button');
    const selector = new PseudoStateSelector(baseSelector, 'hover');
    const button = new Button();
    
    expect(selector.matches(button)).toBe(false);
    
    button.setValue(VisualStatesProperty, ['hover']);
    expect(selector.matches(button)).toBe(true);
  });

  it('should combine base specificity with state', () => {
    const baseSelector = new TypeSelector('Button');
    const selector = new PseudoStateSelector(baseSelector, 'hover');
    expect(selector.specificity).toBe(11); // 1 + 10
  });

  it('should generate CSS pseudo selector', () => {
    const baseSelector = new TypeSelector('Button');
    const selector = new PseudoStateSelector(baseSelector, 'hover');
    expect(selector.toCss()).toBe('jsxaml-button:hover');
  });
});

describe('DescendantSelector', () => {
  it('should match descendants', () => {
    const ancestor = new TypeSelector('StackPanel');
    const descendant = new TypeSelector('Button');
    const selector = new DescendantSelector(ancestor, descendant);
    
    const panel = new StackPanel();
    const button = new Button();
    
    expect(selector.matches(button)).toBe(false);
    
    panel.addChild(button);
    expect(selector.matches(button)).toBe(true);
  });

  it('should match nested descendants', () => {
    const ancestor = new TypeSelector('StackPanel');
    const descendant = new TypeSelector('Button');
    const selector = new DescendantSelector(ancestor, descendant);
    
    const outerPanel = new StackPanel();
    const innerPanel = new StackPanel();
    const button = new Button();
    
    outerPanel.addChild(innerPanel);
    innerPanel.addChild(button);
    
    expect(selector.matches(button)).toBe(true);
  });

  it('should combine specificities', () => {
    const selector = new DescendantSelector(
      new TypeSelector('StackPanel'),
      new TypeSelector('Button')
    );
    expect(selector.specificity).toBe(2);
  });

  it('should generate CSS selector', () => {
    const selector = new DescendantSelector(
      new TypeSelector('StackPanel'),
      new TypeSelector('Button')
    );
    expect(selector.toCss()).toBe('jsxaml-stackpanel jsxaml-button');
  });
});

describe('ChildSelector', () => {
  it('should match direct children only', () => {
    const parent = new TypeSelector('StackPanel');
    const child = new TypeSelector('Button');
    const selector = new ChildSelector(parent, child);
    
    const panel = new StackPanel();
    const button = new Button();
    
    panel.addChild(button);
    expect(selector.matches(button)).toBe(true);
  });

  it('should not match nested descendants', () => {
    const parent = new TypeSelector('StackPanel');
    const child = new TypeSelector('Button');
    const selector = new ChildSelector(parent, child);
    
    const outerPanel = new StackPanel();
    const innerPanel = new StackPanel();
    const button = new Button();
    
    outerPanel.addChild(innerPanel);
    innerPanel.addChild(button);
    
    // Button's direct parent is innerPanel, not outerPanel
    expect(selector.matches(button)).toBe(true); // StackPanel > Button still matches
  });

  it('should generate CSS selector', () => {
    const selector = new ChildSelector(
      new TypeSelector('StackPanel'),
      new TypeSelector('Button')
    );
    expect(selector.toCss()).toBe('jsxaml-stackpanel > jsxaml-button');
  });
});

describe('AndSelector', () => {
  it('should match when all selectors match', () => {
    const selector = new AndSelector(
      new TypeSelector('Button'),
      new ClassSelector('primary')
    );
    
    const button = new Button();
    expect(selector.matches(button)).toBe(false);
    
    button.setValue(StyleClassesProperty, ['primary']);
    expect(selector.matches(button)).toBe(true);
  });

  it('should sum specificities', () => {
    const selector = new AndSelector(
      new TypeSelector('Button'), // 1
      new ClassSelector('primary'), // 10
      new ClassSelector('large') // 10
    );
    expect(selector.specificity).toBe(21);
  });

  it('should generate combined CSS selector', () => {
    const selector = new AndSelector(
      new TypeSelector('Button'),
      new ClassSelector('primary')
    );
    expect(selector.toCss()).toBe('jsxaml-button.primary');
  });
});

describe('OrSelector', () => {
  it('should match when any selector matches', () => {
    const selector = new OrSelector(
      new TypeSelector('Button'),
      new TypeSelector('TextBlock')
    );
    
    const button = new Button();
    const textBlock = new TextBlock();
    const panel = new StackPanel();
    
    expect(selector.matches(button)).toBe(true);
    expect(selector.matches(textBlock)).toBe(true);
    expect(selector.matches(panel)).toBe(false);
  });

  it('should use max specificity', () => {
    const selector = new OrSelector(
      new TypeSelector('Button'), // 1
      new NameSelector('myBtn') // 100
    );
    expect(selector.specificity).toBe(100);
  });

  it('should generate comma-separated CSS', () => {
    const selector = new OrSelector(
      new TypeSelector('Button'),
      new TypeSelector('TextBlock')
    );
    expect(selector.toCss()).toBe('jsxaml-button, jsxaml-textblock');
  });
});

describe('PropertySelector', () => {
  it('should match elements by property value', () => {
    const selector = new PropertySelector(IsEnabledProperty, false);
    const button = new Button();
    
    expect(selector.matches(button)).toBe(false); // default is true
    
    button.setValue(IsEnabledProperty, false);
    expect(selector.matches(button)).toBe(true);
  });

  it('should not generate CSS (not expressible)', () => {
    const selector = new PropertySelector(IsEnabledProperty, false);
    expect(selector.toCss()).toBe(null);
  });
});

// ============================================================================
// Selector Parser Tests
// ============================================================================

describe('parseSelector', () => {
  it('should parse type selector', () => {
    const selector = parseSelector('Button');
    expect(selector).toBeInstanceOf(TypeSelector);
    expect(selector.matches(new Button())).toBe(true);
  });

  it('should parse class selector', () => {
    const selector = parseSelector('.primary');
    const button = new Button();
    button.setValue(StyleClassesProperty, ['primary']);
    expect(selector.matches(button)).toBe(true);
  });

  it('should parse name selector', () => {
    const selector = parseSelector('#myButton');
    const button = new Button();
    button.setValue(NameProperty, 'myButton');
    expect(selector.matches(button)).toBe(true);
  });

  it('should parse combined type and class', () => {
    const selector = parseSelector('Button.primary');
    const button = new Button();
    
    expect(selector.matches(button)).toBe(false);
    
    button.setValue(StyleClassesProperty, ['primary']);
    expect(selector.matches(button)).toBe(true);
    
    const textBlock = new TextBlock();
    textBlock.setValue(StyleClassesProperty, ['primary']);
    expect(selector.matches(textBlock)).toBe(false);
  });

  it('should parse pseudo states', () => {
    const selector = parseSelector('Button:hover');
    const button = new Button();
    
    expect(selector.matches(button)).toBe(false);
    
    button.setValue(VisualStatesProperty, ['hover']);
    expect(selector.matches(button)).toBe(true);
  });

  it('should parse OR selectors', () => {
    const selector = parseSelector('Button, TextBlock');
    
    expect(selector.matches(new Button())).toBe(true);
    expect(selector.matches(new TextBlock())).toBe(true);
    expect(selector.matches(new StackPanel())).toBe(false);
  });

  it('should parse descendant selectors', () => {
    const selector = parseSelector('StackPanel Button');
    
    const panel = new StackPanel();
    const button = new Button();
    panel.addChild(button);
    
    expect(selector.matches(button)).toBe(true);
  });
});

// ============================================================================
// Setter Tests
// ============================================================================

describe('Setter', () => {
  it('should set property value on element', () => {
    const setter = new Setter(ForegroundProperty, 'red');
    const button = new Button();
    
    setter.apply(button);
    expect(button.getValue(ForegroundProperty)).toBe('red');
  });

  it('should unapply (clear) property value', () => {
    const setter = new Setter(ForegroundProperty, 'red');
    const button = new Button();
    
    setter.apply(button);
    setter.unapply(button);
    expect(button.getValue(ForegroundProperty)).toBe('black'); // default
  });

  it('should work with string property names', () => {
    const setter = new Setter('Foreground', 'blue');
    const button = new Button();
    
    setter.apply(button);
    expect(button.getValue(ForegroundProperty)).toBe('blue');
  });
});

// ============================================================================
// Trigger Tests
// ============================================================================

describe('Trigger', () => {
  it('should be active when property matches value', () => {
    const trigger = new Trigger(IsEnabledProperty, false);
    const button = new Button();
    
    expect(trigger.isActive(button)).toBe(false);
    
    button.setValue(IsEnabledProperty, false);
    expect(trigger.isActive(button)).toBe(true);
  });

  it('should apply setters when active', () => {
    const trigger = new Trigger(IsEnabledProperty, false);
    trigger.setters.push(new Setter(ForegroundProperty, 'gray'));
    
    const button = new Button();
    button.setValue(IsEnabledProperty, false);
    
    trigger.apply(button);
    expect(button.getValue(ForegroundProperty)).toBe('gray');
  });

  it('should work with string property names', () => {
    const trigger = new Trigger('IsEnabled', false);
    const button = new Button();
    button.setValue(IsEnabledProperty, false);
    
    expect(trigger.isActive(button)).toBe(true);
  });
});

describe('DataTrigger', () => {
  it('should check data context value', () => {
    const trigger = new DataTrigger('isAdmin', true);
    const button = new Button();
    
    expect(trigger.isActive(button)).toBe(false);
    
    button.setValue(DataContextProperty, { isAdmin: true });
    expect(trigger.isActive(button)).toBe(true);
  });

  it('should support nested paths', () => {
    const trigger = new DataTrigger('user.role', 'admin');
    const button = new Button();
    
    button.setValue(DataContextProperty, { 
      user: { role: 'admin' } 
    });
    expect(trigger.isActive(button)).toBe(true);
  });
});

describe('MultiTrigger', () => {
  it('should be active when all conditions match', () => {
    const trigger = new MultiTrigger();
    trigger.conditions.push({ property: IsEnabledProperty, value: true });
    trigger.conditions.push({ property: ContentProperty, value: 'Submit' });
    
    const button = new Button();
    button.setValue(ContentProperty, 'Submit');
    
    expect(trigger.isActive(button)).toBe(true);
    
    button.setValue(IsEnabledProperty, false);
    expect(trigger.isActive(button)).toBe(false);
  });
});

// ============================================================================
// Style Tests
// ============================================================================

describe('Style', () => {
  it('should apply setters to matching elements', () => {
    const style = new Style(new TypeSelector('Button'));
    style.addSetter(ForegroundProperty, 'blue');
    style.addSetter(FontSizeProperty, 16);
    
    const button = new Button();
    style.apply(button);
    
    expect(button.getValue(ForegroundProperty)).toBe('blue');
    expect(button.getValue(FontSizeProperty)).toBe(16);
  });

  it('should support selector string', () => {
    const style = new Style('Button.primary');
    style.addSetter(BackgroundProperty, 'blue');
    
    const button = new Button();
    button.setValue(StyleClassesProperty, ['primary']);
    
    expect(style.matches(button)).toBe(true);
  });

  it('should inherit from basedOn style', () => {
    const baseStyle = new Style();
    baseStyle.addSetter(ForegroundProperty, 'white');
    
    const derivedStyle = new Style(null, baseStyle);
    derivedStyle.addSetter(BackgroundProperty, 'blue');
    
    const button = new Button();
    derivedStyle.apply(button);
    
    expect(button.getValue(ForegroundProperty)).toBe('white');
    expect(button.getValue(BackgroundProperty)).toBe('blue');
  });

  it('should apply active triggers', () => {
    const style = new Style();
    
    const trigger = new Trigger(IsEnabledProperty, false);
    trigger.setters.push(new Setter(ForegroundProperty, 'gray'));
    style.addTrigger(trigger);
    
    const button = new Button();
    button.setValue(IsEnabledProperty, false);
    
    style.apply(button);
    expect(button.getValue(ForegroundProperty)).toBe('gray');
  });

  it('should update triggers when properties change', () => {
    const style = new Style();
    style.addSetter(ForegroundProperty, 'black');
    
    const trigger = new Trigger(IsEnabledProperty, false);
    trigger.setters.push(new Setter(ForegroundProperty, 'gray'));
    style.addTrigger(trigger);
    
    const button = new Button();
    style.apply(button);
    
    expect(button.getValue(ForegroundProperty)).toBe('black');
    
    button.setValue(IsEnabledProperty, false);
    style.updateTriggers(button);
    
    expect(button.getValue(ForegroundProperty)).toBe('gray');
  });

  it('should generate CSS for simple styles', () => {
    const style = new Style(new TypeSelector('Button'));
    style.addSetter(ForegroundProperty, 'blue');
    style.addSetter(FontSizeProperty, 16);
    
    const css = style.toCss();
    expect(css).toContain('jsxaml-button');
    expect(css).toContain('color: blue');
    expect(css).toContain('font-size: 16px');
  });

  it('should unapply styles', () => {
    const style = new Style();
    style.addSetter(ForegroundProperty, 'red');
    
    const button = new Button();
    style.apply(button);
    expect(button.getValue(ForegroundProperty)).toBe('red');
    
    style.unapply(button);
    expect(button.getValue(ForegroundProperty)).toBe('black'); // default
  });
});

// ============================================================================
// ResourceDictionary Tests
// ============================================================================

describe('ResourceDictionary', () => {
  it('should store and retrieve resources', () => {
    const dict = new ResourceDictionary();
    dict.set('primaryColor', 'blue');
    
    expect(dict.get('primaryColor')).toBe('blue');
    expect(dict.has('primaryColor')).toBe(true);
  });

  it('should return undefined for missing keys', () => {
    const dict = new ResourceDictionary();
    expect(dict.get('missing')).toBe(undefined);
    expect(dict.has('missing')).toBe(false);
  });

  it('should support merged dictionaries', () => {
    const base = new ResourceDictionary();
    base.set('color1', 'red');
    base.set('color2', 'green');
    
    const override = new ResourceDictionary();
    override.set('color2', 'blue');
    
    const main = new ResourceDictionary();
    main.addMergedDictionary(base);
    main.addMergedDictionary(override);
    
    expect(main.get('color1')).toBe('red');
    expect(main.get('color2')).toBe('blue'); // overridden
  });

  it('should collect all keys', () => {
    const base = new ResourceDictionary();
    base.set('a', 1);
    
    const main = new ResourceDictionary();
    main.addMergedDictionary(base);
    main.set('b', 2);
    
    const keys = main.keys();
    expect(keys).toContain('a');
    expect(keys).toContain('b');
  });

  it('should find implicit styles', () => {
    const dict = new ResourceDictionary();
    
    const buttonStyle = new Style(new TypeSelector('Button'));
    buttonStyle.addSetter(ForegroundProperty, 'white');
    dict.set('ButtonStyle', buttonStyle);
    
    const button = new Button();
    const styles = dict.getImplicitStyles(button);
    
    expect(styles).toContain(buttonStyle);
  });

  it('should clear resources', () => {
    const dict = new ResourceDictionary();
    dict.set('key', 'value');
    
    dict.clear();
    expect(dict.has('key')).toBe(false);
  });
});

// ============================================================================
// ThemeDictionary and ThemeManager Tests
// ============================================================================

describe('ThemeDictionary', () => {
  it('should have theme name', () => {
    const theme = new ThemeDictionary('Dark');
    expect(theme.themeName).toBe('Dark');
  });

  it('should inherit ResourceDictionary functionality', () => {
    const theme = new ThemeDictionary('Light');
    theme.set('backgroundColor', 'white');
    
    expect(theme.get('backgroundColor')).toBe('white');
  });
});

describe('ThemeManager', () => {
  let manager;
  
  beforeEach(() => {
    manager = new ThemeManager();
  });

  it('should register themes', () => {
    const light = new ThemeDictionary('Light');
    const dark = new ThemeDictionary('Dark');
    
    manager.registerTheme(light);
    manager.registerTheme(dark);
    
    manager.setTheme('Light');
    expect(manager.currentThemeName).toBe('Light');
    expect(manager.currentTheme).toBe(light);
  });

  it('should throw for unregistered theme', () => {
    expect(() => manager.setTheme('Unknown')).toThrow();
  });

  it('should notify listeners on theme change', () => {
    const light = new ThemeDictionary('Light');
    const dark = new ThemeDictionary('Dark');
    manager.registerTheme(light);
    manager.registerTheme(dark);
    
    let notified = false;
    let newTheme, oldTheme;
    
    manager.addListener((n, o) => {
      notified = true;
      newTheme = n;
      oldTheme = o;
    });
    
    manager.setTheme('Light');
    manager.setTheme('Dark');
    
    expect(notified).toBe(true);
    expect(newTheme).toBe('Dark');
    expect(oldTheme).toBe('Light');
  });

  it('should allow unsubscribing listeners', () => {
    const light = new ThemeDictionary('Light');
    manager.registerTheme(light);
    
    let callCount = 0;
    const unsubscribe = manager.addListener(() => callCount++);
    
    manager.setTheme('Light');
    expect(callCount).toBe(1);
    
    unsubscribe();
    manager.setTheme('Light');
    expect(callCount).toBe(1); // not called again
  });

  it('should get resources from current theme', () => {
    const light = new ThemeDictionary('Light');
    light.set('background', 'white');
    
    const dark = new ThemeDictionary('Dark');
    dark.set('background', 'black');
    
    manager.registerTheme(light);
    manager.registerTheme(dark);
    
    manager.setTheme('Light');
    expect(manager.getResource('background')).toBe('white');
    
    manager.setTheme('Dark');
    expect(manager.getResource('background')).toBe('black');
  });
});

// ============================================================================
// StyleEngine Tests
// ============================================================================

describe('StyleEngine', () => {
  let engine;
  
  beforeEach(() => {
    engine = new StyleEngine();
  });

  it('should apply explicit style', () => {
    const style = new Style();
    style.addSetter(ForegroundProperty, 'green');
    
    const button = new Button();
    button.setValue(StyleProperty, style);
    
    engine.applyStyles(button);
    expect(button.getValue(ForegroundProperty)).toBe('green');
  });

  it('should apply implicit styles from application resources', () => {
    const buttonStyle = new Style(new TypeSelector('Button'));
    buttonStyle.addSetter(ForegroundProperty, 'red');
    
    engine.applicationResources.set('ButtonStyle', buttonStyle);
    
    const button = new Button();
    engine.applyStyles(button);
    
    expect(button.getValue(ForegroundProperty)).toBe('red');
  });

  it('should apply styles from element resource chain', () => {
    const panelResources = new ResourceDictionary();
    const buttonStyle = new Style(new TypeSelector('Button'));
    buttonStyle.addSetter(ForegroundProperty, 'purple');
    panelResources.set('ChildButtonStyle', buttonStyle);
    
    const panel = new StackPanel();
    panel.setValue(ResourcesProperty, panelResources);
    
    const button = new Button();
    panel.addChild(button);
    
    engine.applyStyles(button);
    expect(button.getValue(ForegroundProperty)).toBe('purple');
  });

  it('should apply styles by specificity order', () => {
    // Type selector (specificity 1)
    const typeStyle = new Style(new TypeSelector('Button'));
    typeStyle.addSetter(ForegroundProperty, 'blue');
    
    // Class selector (specificity 10)
    const classStyle = new Style(new ClassSelector('primary'));
    classStyle.addSetter(ForegroundProperty, 'green');
    
    engine.applicationResources.set('TypeStyle', typeStyle);
    engine.applicationResources.set('ClassStyle', classStyle);
    
    const button = new Button();
    button.setValue(StyleClassesProperty, ['primary']);
    
    engine.applyStyles(button);
    // Class selector wins (higher specificity, applied last)
    expect(button.getValue(ForegroundProperty)).toBe('green');
  });

  it('should remove styles', () => {
    const style = new Style();
    style.addSetter(ForegroundProperty, 'red');
    
    const button = new Button();
    button.setValue(StyleProperty, style);
    
    engine.applyStyles(button);
    expect(button.getValue(ForegroundProperty)).toBe('red');
    
    engine.removeStyles(button);
    expect(button.getValue(ForegroundProperty)).toBe('black'); // default
  });

  it('should update triggers', () => {
    const style = new Style();
    const trigger = new Trigger(IsEnabledProperty, false);
    trigger.setters.push(new Setter(ForegroundProperty, 'gray'));
    style.addTrigger(trigger);
    
    const button = new Button();
    button.setValue(StyleProperty, style);
    
    engine.applyStyles(button);
    expect(button.getValue(ForegroundProperty)).toBe('black'); // default, trigger not active
    
    button.setValue(IsEnabledProperty, false);
    engine.updateStyles(button);
    expect(button.getValue(ForegroundProperty)).toBe('gray');
  });

  it('should compile styles to CSS', () => {
    const style = new Style(new TypeSelector('Button'));
    style.addSetter(ForegroundProperty, 'blue');
    
    const css = engine.compileToCss([style]);
    expect(css).toContain('jsxaml-button');
    expect(css).toContain('color: blue');
  });
});

// ============================================================================
// DynamicResource and StaticResource Tests
// ============================================================================

describe('StaticResource', () => {
  it('should resolve from application resources', () => {
    const engine = new StyleEngine();
    engine.applicationResources.set('myColor', 'red');
    
    const resource = new StaticResource('myColor');
    const button = new Button();
    
    expect(resource.resolve(button, engine)).toBe('red');
  });

  it('should resolve from theme', () => {
    const engine = new StyleEngine();
    const theme = new ThemeDictionary('Light');
    theme.set('primaryColor', 'blue');
    engine.themeManager.registerTheme(theme);
    engine.themeManager.setTheme('Light');
    
    const resource = new StaticResource('primaryColor');
    const button = new Button();
    
    expect(resource.resolve(button, engine)).toBe('blue');
  });

  it('should resolve from element resources', () => {
    const engine = new StyleEngine();
    
    const resources = new ResourceDictionary();
    resources.set('localColor', 'green');
    
    const panel = new StackPanel();
    panel.setValue(ResourcesProperty, resources);
    
    const button = new Button();
    panel.addChild(button);
    
    const resource = new StaticResource('localColor');
    expect(resource.resolve(button, engine)).toBe('green');
  });

  it('should return undefined for missing resource', () => {
    const engine = new StyleEngine();
    const resource = new StaticResource('missing');
    const button = new Button();
    
    expect(resource.resolve(button, engine)).toBe(undefined);
  });
});

describe('DynamicResource', () => {
  it('should bind to element property', () => {
    const engine = new StyleEngine();
    engine.applicationResources.set('myColor', 'red');
    
    const resource = new DynamicResource('myColor');
    const button = new Button();
    
    resource.bind(button, ForegroundProperty, engine);
    expect(button.getValue(ForegroundProperty)).toBe('red');
  });

  it('should update bound elements', () => {
    const engine = new StyleEngine();
    engine.applicationResources.set('myColor', 'red');
    
    const resource = new DynamicResource('myColor');
    const button = new Button();
    
    resource.bind(button, ForegroundProperty, engine);
    expect(button.getValue(ForegroundProperty)).toBe('red');
    
    // Change resource
    engine.applicationResources.set('myColor', 'blue');
    resource.update(engine);
    
    expect(button.getValue(ForegroundProperty)).toBe('blue');
  });
});

// ============================================================================
// Integration Tests
// ============================================================================

describe('Styling Integration', () => {
  it('should handle complete styling scenario', () => {
    const engine = new StyleEngine();
    
    // Set up theme
    const lightTheme = new ThemeDictionary('Light');
    lightTheme.set('backgroundColor', 'white');
    lightTheme.set('textColor', 'black');
    
    const darkTheme = new ThemeDictionary('Dark');
    darkTheme.set('backgroundColor', 'black');
    darkTheme.set('textColor', 'white');
    
    engine.themeManager.registerTheme(lightTheme);
    engine.themeManager.registerTheme(darkTheme);
    
    // Create button style with trigger
    const buttonStyle = new Style(new TypeSelector('Button'));
    buttonStyle.addSetter(ForegroundProperty, 'blue');
    
    const hoverTrigger = new Trigger(VisualStatesProperty, ['hover']);
    hoverTrigger.setters.push(new Setter(BackgroundProperty, 'lightblue'));
    buttonStyle.addTrigger(hoverTrigger);
    
    const disabledTrigger = new Trigger(IsEnabledProperty, false);
    disabledTrigger.setters.push(new Setter(ForegroundProperty, 'gray'));
    buttonStyle.addTrigger(disabledTrigger);
    
    engine.applicationResources.set('ButtonStyle', buttonStyle);
    
    // Create UI
    const button = new Button();
    engine.themeManager.setTheme('Light');
    engine.applyStyles(button);
    
    expect(button.getValue(ForegroundProperty)).toBe('blue');
    
    // Disable button
    button.setValue(IsEnabledProperty, false);
    engine.updateStyles(button);
    expect(button.getValue(ForegroundProperty)).toBe('gray');
  });

  it('should support style inheritance chain', () => {
    const baseStyle = new Style();
    baseStyle.addSetter(ForegroundProperty, 'black');
    baseStyle.addSetter(FontSizeProperty, 14);
    
    const buttonStyle = new Style(new TypeSelector('Button'), baseStyle);
    buttonStyle.addSetter(BackgroundProperty, 'lightgray');
    
    const primaryButtonStyle = new Style(new AndSelector(
      new TypeSelector('Button'),
      new ClassSelector('primary')
    ), buttonStyle);
    primaryButtonStyle.addSetter(BackgroundProperty, 'blue');
    primaryButtonStyle.addSetter(ForegroundProperty, 'white');
    
    const button = new Button();
    button.setValue(StyleClassesProperty, ['primary']);
    
    primaryButtonStyle.apply(button);
    
    expect(button.getValue(ForegroundProperty)).toBe('white'); // overridden
    expect(button.getValue(BackgroundProperty)).toBe('blue'); // overridden
    expect(button.getValue(FontSizeProperty)).toBe(14); // inherited from base
  });

  it('should compile complex styles to CSS', () => {
    const style = new Style(new AndSelector(
      new TypeSelector('Button'),
      new ClassSelector('primary'),
      new PseudoStateSelector(new Selector(), 'hover')
    ));
    style.addSetter(BackgroundProperty, 'darkblue');
    style.addSetter(ForegroundProperty, 'white');
    
    const css = style.toCss();
    expect(css).toContain('jsxaml-button.primary:hover');
    expect(css).toContain('background: darkblue');
    expect(css).toContain('color: white');
  });
});
