# JsXaml API Reference

This document provides a comprehensive reference of all public APIs in JsXaml.

## Table of Contents

- [Runtime](#runtime)
  - [Core Functions](#core-functions)
  - [Dependency Properties](#dependency-properties)
  - [Data Binding](#data-binding)
  - [Observables](#observables)
  - [Collections](#collections)
  - [Commands](#commands)
  - [Resources](#resources)
  - [Visual Tree](#visual-tree)
  - [Layout](#layout)
  - [Styling](#styling)
  - [Templates](#templates)
  - [Animations](#animations)
- [Compiler](#compiler)
  - [Compile Functions](#compile-functions)
  - [Plugins](#plugins)
  - [Source Maps](#source-maps)
- [CLI](#cli)
  - [Commands](#commands-1)
- [Devtools](#devtools)
  - [Profiler](#profiler)
  - [Tree Inspector](#tree-inspector)
  - [Binding Diagnostics](#binding-diagnostics)

---

## Runtime

### Core Functions

#### `mount(component, container, options?)`

Mounts a XAML component to a DOM element.

```javascript
import { mount } from '@jsxaml/runtime';
import App from './App.xaml';

const app = mount(App, document.getElementById('app'), {
  dataContext: viewModel,
  resources: { Theme: 'dark' }
});
```

**Parameters:**
- `component` - Compiled XAML component
- `container` - DOM element to mount to
- `options` - Optional configuration
  - `dataContext` - Initial data context
  - `resources` - Resource dictionary
  - `theme` - Theme name
  - `onError` - Error handler callback

**Returns:** Application instance

---

#### `hydrate(component, container, options?)`

Hydrates prerendered content with interactivity.

```javascript
import { hydrate } from '@jsxaml/runtime';
import App from './App.xaml';

hydrate(App, document.getElementById('app'));
```

---

#### `unmount(app)`

Unmounts an application and cleans up resources.

```javascript
import { unmount } from '@jsxaml/runtime';

unmount(app);
```

---

### Dependency Properties

#### `DependencyProperty.register(name, ownerType, defaultValue, options?)`

Registers a new dependency property.

```javascript
import { DependencyProperty } from '@jsxaml/runtime';

const WidthProperty = DependencyProperty.register(
  'Width',
  MyControl,
  100,
  {
    coerce: (value) => Math.max(0, value),
    validate: (value) => typeof value === 'number',
    onChange: (target, oldValue, newValue) => {
      target.invalidateMeasure();
    }
  }
);
```

**Parameters:**
- `name` - Property name
- `ownerType` - Owner class
- `defaultValue` - Default value
- `options` - Optional configuration
  - `coerce` - Coercion function
  - `validate` - Validation function
  - `onChange` - Change callback
  - `inherits` - Whether property inherits from parent

---

#### `DependencyProperty.registerAttached(name, ownerType, defaultValue, options?)`

Registers an attached property.

```javascript
const RowProperty = DependencyProperty.registerAttached(
  'Row',
  Grid,
  0
);

// Usage
Grid.setRow(element, 1);
const row = Grid.getRow(element);
```

---

#### `element.getValue(property)`

Gets a dependency property value.

```javascript
const width = element.getValue(WidthProperty);
```

---

#### `element.setValue(property, value)`

Sets a dependency property value.

```javascript
element.setValue(WidthProperty, 200);
```

---

### Data Binding

#### `Binding`

Creates a data binding.

```javascript
import { Binding, BindingMode } from '@jsxaml/runtime';

const binding = new Binding({
  path: 'Name',
  mode: BindingMode.TwoWay,
  converter: myConverter,
  converterParameter: 'uppercase',
  fallbackValue: 'Unknown',
  stringFormat: 'Hello, {0}!'
});
```

**Options:**
- `path` - Property path
- `mode` - Binding mode (OneWay, TwoWay, OneTime, OneWayToSource)
- `source` - Explicit binding source
- `converter` - Value converter
- `converterParameter` - Converter parameter
- `fallbackValue` - Fallback when binding fails
- `targetNullValue` - Value when source is null
- `stringFormat` - String format pattern
- `updateSourceTrigger` - When to update source (PropertyChanged, LostFocus, Explicit)
- `validatesOnExceptions` - Validate on exceptions
- `notifyOnValidationError` - Notify on validation errors

---

#### `BindingMode`

Enumeration of binding modes.

```javascript
import { BindingMode } from '@jsxaml/runtime';

BindingMode.OneWay          // Source → Target
BindingMode.TwoWay          // Source ↔ Target
BindingMode.OneTime         // Once at initialization
BindingMode.OneWayToSource  // Target → Source
```

---

#### `IValueConverter`

Interface for value converters.

```javascript
const UppercaseConverter = {
  convert(value, targetType, parameter, culture) {
    return String(value).toUpperCase();
  },
  convertBack(value, targetType, parameter, culture) {
    return value; // Optional
  }
};
```

---

### Observables

#### `observable(initialValue)`

Creates an observable value.

```javascript
import { observable } from '@jsxaml/runtime';

const count = observable(0);

// Get value
console.log(count.value); // 0

// Set value (triggers updates)
count.value = 1;

// Subscribe to changes
const unsubscribe = count.subscribe((newValue, oldValue) => {
  console.log(`Changed from ${oldValue} to ${newValue}`);
});

// Unsubscribe
unsubscribe();
```

---

#### `computed(fn, deps?)`

Creates a computed value that auto-updates when dependencies change.

```javascript
import { observable, computed } from '@jsxaml/runtime';

const firstName = observable('John');
const lastName = observable('Doe');

const fullName = computed(() => {
  return `${firstName.value} ${lastName.value}`;
});

console.log(fullName.value); // "John Doe"

firstName.value = 'Jane';
console.log(fullName.value); // "Jane Doe"
```

---

#### `effect(fn)`

Creates a side effect that runs when dependencies change.

```javascript
import { observable, effect } from '@jsxaml/runtime';

const count = observable(0);

effect(() => {
  console.log(`Count is now: ${count.value}`);
});

count.value = 1; // Logs: "Count is now: 1"
```

---

#### `batch(fn)`

Batches multiple updates into a single notification.

```javascript
import { observable, batch } from '@jsxaml/runtime';

const a = observable(1);
const b = observable(2);

batch(() => {
  a.value = 10;
  b.value = 20;
}); // Single notification
```

---

### Collections

#### `ObservableCollection`

A collection that notifies on changes.

```javascript
import { ObservableCollection } from '@jsxaml/runtime';

const items = new ObservableCollection([1, 2, 3]);

// Subscribe to changes
items.onCollectionChanged((e) => {
  console.log('Action:', e.action); // Add, Remove, Replace, Move, Reset
  console.log('New items:', e.newItems);
  console.log('Old items:', e.oldItems);
});

// Methods
items.add(4);
items.insert(0, 0);
items.remove(2);
items.removeAt(0);
items.move(0, 2);
items.clear();

// Batch updates
items.beginUpdate();
items.add(5);
items.add(6);
items.endUpdate(); // Single notification

// Properties
items.count;
items.toArray();
```

---

### Commands

#### `command(execute, canExecute?)`

Creates a command for use with buttons and other controls.

```javascript
import { command } from '@jsxaml/runtime';

const saveCommand = command(
  () => {
    // Execute logic
    saveData();
  },
  () => {
    // Can execute logic
    return hasChanges && !isSaving;
  }
);

// Usage
saveCommand.execute();
saveCommand.canExecute(); // Check if executable
saveCommand.raiseCanExecuteChanged(); // Re-evaluate canExecute
```

---

#### `asyncCommand(execute, canExecute?)`

Creates an async command that disables during execution.

```javascript
import { asyncCommand } from '@jsxaml/runtime';

const loadCommand = asyncCommand(
  async () => {
    const data = await fetchData();
    return data;
  },
  () => !isLoading
);

loadCommand.isExecuting; // Observable boolean
```

---

### Resources

#### `ResourceDictionary`

Container for resources like styles, templates, and brushes.

```javascript
import { ResourceDictionary } from '@jsxaml/runtime';

const resources = new ResourceDictionary();

// Add resources
resources.add('PrimaryColor', '#3b82f6');
resources.add('ButtonStyle', buttonStyle);

// Get resources
const color = resources.get('PrimaryColor');

// Check existence
resources.contains('PrimaryColor'); // true

// Merge dictionaries
resources.mergedDictionaries.add(themeResources);

// Find resource (searches up tree)
const found = element.findResource('ButtonStyle');
```

---

#### `StaticResource`

Reference to a resource resolved at load time.

```xml
<Button Style="{StaticResource ButtonStyle}" />
```

---

#### `DynamicResource`

Reference to a resource that updates when changed.

```xml
<Border Background="{DynamicResource PrimaryColor}" />
```

---

### Visual Tree

#### `VisualTreeHelper`

Utilities for navigating the visual tree.

```javascript
import { VisualTreeHelper } from '@jsxaml/runtime';

// Get parent
const parent = VisualTreeHelper.getParent(element);

// Get children
const count = VisualTreeHelper.getChildrenCount(element);
const child = VisualTreeHelper.getChild(element, 0);

// Find by type
const buttons = VisualTreeHelper.findDescendants(element, Button);

// Find by name
const named = VisualTreeHelper.findByName(root, 'submitButton');

// Hit testing
const hitElements = VisualTreeHelper.hitTest(root, point);
```

---

#### `LogicalTreeHelper`

Utilities for navigating the logical tree.

```javascript
import { LogicalTreeHelper } from '@jsxaml/runtime';

const parent = LogicalTreeHelper.getParent(element);
const children = LogicalTreeHelper.getChildren(element);
```

---

### Layout

#### `UIElement`

Base class for all visual elements.

```javascript
// Layout methods
element.measure(availableSize);
element.arrange(finalRect);
element.invalidateMeasure();
element.invalidateArrange();

// Properties
element.desiredSize;
element.renderSize;
element.visibility; // Visible, Hidden, Collapsed
```

---

#### `FrameworkElement`

Extended base class with data context and resources.

```javascript
element.dataContext;
element.resources;
element.width;
element.height;
element.margin;
element.padding;
element.horizontalAlignment;
element.verticalAlignment;
```

---

#### Panel Classes

```javascript
// StackPanel
stackPanel.orientation; // Horizontal, Vertical
stackPanel.spacing;

// Grid
grid.rowDefinitions;
grid.columnDefinitions;
Grid.setRow(element, 1);
Grid.setColumn(element, 2);
Grid.setRowSpan(element, 2);
Grid.setColumnSpan(element, 3);

// DockPanel
DockPanel.setDock(element, Dock.Top);
dockPanel.lastChildFill;

// Canvas
Canvas.setLeft(element, 100);
Canvas.setTop(element, 50);

// WrapPanel
wrapPanel.orientation;
wrapPanel.itemWidth;
wrapPanel.itemHeight;

// UniformGrid
uniformGrid.rows;
uniformGrid.columns;
```

---

### Styling

#### `Style`

Defines a reusable set of property setters.

```javascript
import { Style, Setter, Trigger } from '@jsxaml/runtime';

const buttonStyle = new Style(Button, {
  setters: [
    new Setter('Background', '#3b82f6'),
    new Setter('Foreground', 'white'),
    new Setter('Padding', '16,10')
  ],
  triggers: [
    new Trigger('IsMouseOver', true, [
      new Setter('Background', '#2563eb')
    ])
  ]
});
```

---

#### Selectors

```javascript
// Type selector
'Button'

// Name selector
'#submitButton'

// Class selector
'.primary'

// Property selector
'[IsEnabled=true]'

// Descendant selector
'StackPanel Button'

// Child selector
'StackPanel > Button'

// State selector
'Button:hover'
```

---

### Templates

#### `ControlTemplate`

Defines the visual structure of a control.

```javascript
import { ControlTemplate } from '@jsxaml/runtime';

const template = new ControlTemplate(Button, {
  build: (templateParent) => {
    const border = new Border();
    border.background = new TemplateBinding('Background');
    border.child = new ContentPresenter();
    return border;
  }
});
```

---

#### `DataTemplate`

Defines visualization for data objects.

```javascript
import { DataTemplate } from '@jsxaml/runtime';

const template = new DataTemplate({
  dataType: Person,
  build: () => {
    const panel = new StackPanel();
    const nameText = new TextBlock();
    nameText.setBinding('Text', new Binding({ path: 'Name' }));
    panel.children.add(nameText);
    return panel;
  }
});
```

---

#### `ItemsPanelTemplate`

Defines the panel for items controls.

```javascript
const template = new ItemsPanelTemplate(() => {
  const panel = new VirtualizingStackPanel();
  return panel;
});
```

---

### Animations

#### `Storyboard`

Container for animations.

```javascript
import { Storyboard, DoubleAnimation } from '@jsxaml/runtime';

const storyboard = new Storyboard();

const animation = new DoubleAnimation({
  targetName: 'myBorder',
  targetProperty: 'Opacity',
  from: 0,
  to: 1,
  duration: '0:0:0.5'
});

storyboard.children.add(animation);

// Control playback
storyboard.begin();
storyboard.pause();
storyboard.resume();
storyboard.stop();
storyboard.seek(500); // ms
```

---

#### Animation Types

```javascript
// Double animation
new DoubleAnimation({ from: 0, to: 100, duration: '0:0:1' })

// Color animation
new ColorAnimation({ from: '#ff0000', to: '#00ff00', duration: '0:0:1' })

// Point animation
new PointAnimation({ from: { x: 0, y: 0 }, to: { x: 100, y: 100 } })

// Thickness animation
new ThicknessAnimation({ from: '0', to: '10,20,10,20' })

// Object animation (discrete)
new ObjectAnimation({ keyFrames: [...] })
```

---

#### Easing Functions

```javascript
// Built-in easing
new QuadraticEase({ easingMode: EasingMode.EaseInOut })
new CubicEase()
new QuarticEase()
new QuinticEase()
new SineEase()
new CircleEase()
new ExponentialEase({ exponent: 4 })
new PowerEase({ power: 5 })
new BackEase({ amplitude: 1 })
new ElasticEase({ oscillations: 3, springiness: 3 })
new BounceEase({ bounces: 3, bounciness: 2 })
```

---

#### Visual States

```javascript
import { VisualStateManager, VisualState, VisualStateGroup } from '@jsxaml/runtime';

// Go to state
VisualStateManager.goToState(control, 'MouseOver', true);

// Define states in control template
const stateGroup = new VisualStateGroup('CommonStates');
stateGroup.states.add(new VisualState('Normal', normalStoryboard));
stateGroup.states.add(new VisualState('MouseOver', hoverStoryboard));
stateGroup.states.add(new VisualState('Pressed', pressedStoryboard));
```

---

## Compiler

### Compile Functions

#### `compile(source, options?)`

Compiles XAML source to JavaScript.

```javascript
import { compile } from '@jsxaml/compiler';

const result = compile(xamlSource, {
  filename: 'App.xaml',
  sourceMaps: true,
  optimize: true
});

console.log(result.code);
console.log(result.map);
console.log(result.warnings);
```

---

#### `parse(source)`

Parses XAML to AST.

```javascript
import { parse } from '@jsxaml/compiler';

const ast = parse(xamlSource);
```

---

#### `generateIR(ast)`

Generates intermediate representation from AST.

```javascript
import { generateIR } from '@jsxaml/compiler';

const ir = generateIR(ast);
```

---

#### `generateCode(ir, options?)`

Generates JavaScript code from IR.

```javascript
import { generateCode } from '@jsxaml/compiler';

const code = generateCode(ir, {
  sourceMaps: true,
  minify: false
});
```

---

### Plugins

```javascript
import { compile, createPlugin } from '@jsxaml/compiler';

const myPlugin = createPlugin({
  name: 'my-plugin',
  
  beforeParse(source) {
    // Transform source before parsing
    return source;
  },
  
  afterParse(ast) {
    // Transform AST
    return ast;
  },
  
  beforeCodegen(ir) {
    // Transform IR
    return ir;
  },
  
  afterCodegen(code) {
    // Transform generated code
    return code;
  }
});

compile(source, {
  plugins: [myPlugin]
});
```

---

## CLI

### Commands

#### `jsxaml compile <files...>`

Compile XAML files to JavaScript.

```bash
jsxaml compile src/**/*.xaml -o dist
jsxaml compile App.xaml --watch
jsxaml compile src -o dist --sourcemaps
```

**Options:**
- `-o, --output` - Output directory
- `-w, --watch` - Watch mode
- `--sourcemaps` - Generate source maps
- `--minify` - Minify output

---

#### `jsxaml doctor`

Diagnose project issues.

```bash
jsxaml doctor
jsxaml doctor --fix
```

**Checks:**
- Missing namespace prefixes
- Duplicate x:Name values
- Unresolved resource references
- Invalid property bindings
- Unused styles

---

#### `jsxaml init`

Initialize a new JsXaml project.

```bash
jsxaml init my-app
jsxaml init my-app --template dashboard
```

---

## Devtools

### Profiler

```javascript
import { Profiler } from '@jsxaml/devtools';

const profiler = new Profiler();

profiler.mark('renderStart');
// ... render code ...
profiler.mark('renderEnd');

profiler.measure('render', 'renderStart', 'renderEnd');

// Timed sections
profiler.time('layout');
// ... layout code ...
profiler.timeEnd('layout');

// Export data
const data = profiler.export();
console.log(data.marks);
console.log(data.measures);
```

---

### Tree Inspector

```javascript
import { TreeInspector } from '@jsxaml/devtools';

const inspector = new TreeInspector(app.root);

// Inspect element
const info = inspector.inspectElement(element);
console.log(info.type);
console.log(info.properties);
console.log(info.bindings);

// Find elements
const button = inspector.findById('submitButton');
const buttons = inspector.findByType('Button');
```

---

### Binding Diagnostics

```javascript
import { BindingDiagnostics } from '@jsxaml/devtools';

const diagnostics = new BindingDiagnostics();

// Report issues
diagnostics.reportError(binding, 'Path not found: Name');
diagnostics.reportWarning(binding, 'Using fallback value');

// Get all issues
const errors = diagnostics.getErrors();
const warnings = diagnostics.getWarnings();
```

---

### Devtools Overlay

```javascript
import { attachDevtools } from '@jsxaml/devtools';

// Attach to app
const devtools = attachDevtools(app);

// Toggle panels
devtools.togglePanel('tree');
devtools.togglePanel('profiler');
devtools.togglePanel('bindings');

// Detach
devtools.detach();
```

---

## Type Definitions

JsXaml includes TypeScript type definitions for IntelliSense support:

```typescript
// Install types
npm install @jsxaml/types

// tsconfig.json
{
  "compilerOptions": {
    "types": ["@jsxaml/types"]
  }
}
```

For detailed type information, see the generated `.d.ts` files in each package.
