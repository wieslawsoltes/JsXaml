# Interop Guide

JsXaml provides seamless integration with Web Components, React, Vue, and native browser APIs.

## Web Component Integration

### Using Web Components in XAML

Wrap existing web components as XAML controls:

```javascript
// MyMap.js
import { WebComponentAdapter } from '@jsxaml/runtime';

export const MyMap = WebComponentAdapter.create('leaflet-map', {
  properties: {
    center: { type: 'array', attribute: 'center' },
    zoom: { type: 'number', attribute: 'zoom' },
    markers: { type: 'array' }
  },
  events: ['markerclick', 'moveend', 'zoomend']
});
```

Use in XAML:

```xml
<local:MyMap Center="{Binding MapCenter}"
             Zoom="{Binding ZoomLevel}"
             MarkerClick="OnMarkerClick" />
```

### Creating XAML Controls as Web Components

Export XAML controls for use in vanilla HTML:

```javascript
import { WebComponentAdapterFactory } from '@jsxaml/runtime';
import { MyButton } from './MyButton.xaml';

// Register as web component
WebComponentAdapterFactory.define('jsxaml-button', MyButton, {
  properties: ['content', 'isEnabled', 'variant'],
  events: ['click']
});
```

Use in HTML:

```html
<jsxaml-button content="Click Me" variant="primary"></jsxaml-button>
```

## React Integration

### Using React Components in XAML

```javascript
// ReactChart.js
import { ReactAdapter } from '@jsxaml/runtime';
import { Chart } from 'react-chartjs-2';

export const ReactChart = ReactAdapter.wrap(Chart, {
  properties: {
    data: { type: 'object' },
    options: { type: 'object' },
    type: { type: 'string' }
  }
});
```

Use in XAML:

```xml
<local:ReactChart Type="bar"
                  Data="{Binding ChartData}"
                  Options="{Binding ChartOptions}" />
```

### Using XAML Controls in React

```jsx
// App.jsx
import { useJsxaml } from '@jsxaml/runtime/react';
import MyWindow from './MyWindow.xaml';

function App() {
  const { Component, ref } = useJsxaml(MyWindow);
  
  return (
    <Component 
      ref={ref}
      title="My App"
      onClose={() => console.log('closed')}
    />
  );
}
```

## Vue Integration

### Using Vue Components in XAML

```javascript
// VueCalendar.js
import { VueAdapter } from '@jsxaml/runtime';
import VCalendar from 'v-calendar';

export const VueCalendar = VueAdapter.wrap(VCalendar, {
  properties: {
    value: { type: 'object' },
    mode: { type: 'string' },
    isRange: { type: 'boolean' }
  },
  events: ['update:value', 'dayclick']
});
```

Use in XAML:

```xml
<local:VueCalendar Value="{Binding SelectedDate, Mode=TwoWay}"
                   Mode="date"
                   DayClick="OnDayClick" />
```

### Using XAML Controls in Vue

```vue
<!-- App.vue -->
<template>
  <JsxamlComponent
    :component="MyWindow"
    :props="{ title: 'My App' }"
    @close="onClose"
  />
</template>

<script setup>
import { JsxamlComponent } from '@jsxaml/runtime/vue';
import MyWindow from './MyWindow.xaml';

function onClose() {
  console.log('closed');
}
</script>
```

## Attached Behaviors

Hook DOM APIs to XAML elements:

### Focus Behavior

```xml
<TextBox behaviors:Focus.IsFocused="{Binding ShouldFocus}" />
```

```javascript
// Automatically implemented by runtime
import { FocusBehavior } from '@jsxaml/runtime';
```

### Resize Observer

```xml
<Border behaviors:ResizeObserver.OnResize="OnContainerResize">
    <ContentPresenter />
</Border>
```

```javascript
class ViewModel {
  onContainerResize(entry) {
    console.log('New size:', entry.contentRect.width, entry.contentRect.height);
  }
}
```

### Intersection Observer

```xml
<Image behaviors:IntersectionObserver.OnIntersect="OnImageVisible"
       behaviors:IntersectionObserver.Threshold="0.5"
       Source="{Binding LazyImageUrl}" />
```

```javascript
class ViewModel {
  onImageVisible(entry) {
    if (entry.isIntersecting) {
      // Load the image
      this.loadImage();
    }
  }
}
```

### Mutation Observer

```xml
<ContentControl behaviors:MutationObserver.OnMutation="OnContentChanged"
                behaviors:MutationObserver.Options="{Binding MutationOptions}">
    <ContentPresenter />
</ContentControl>
```

### Drag and Drop

```xml
<Border behaviors:DragDrop.IsDraggable="True"
        behaviors:DragDrop.DragData="{Binding Item}"
        behaviors:DragDrop.DragFormat="application/json">
    <TextBlock Text="{Binding Item.Name}" />
</Border>

<ListBox behaviors:DragDrop.IsDropTarget="True"
         behaviors:DragDrop.OnDrop="OnItemDropped"
         behaviors:DragDrop.AllowedFormats="application/json">
</ListBox>
```

### Clipboard

```xml
<Button Content="Copy"
        behaviors:Clipboard.CopyCommand="{Binding CopyCommand}"
        behaviors:Clipboard.CopyText="{Binding SelectedText}" />

<Button Content="Paste"
        behaviors:Clipboard.PasteCommand="{Binding PasteCommand}"
        behaviors:Clipboard.OnPaste="OnTextPasted" />
```

### Custom Behaviors

Create your own:

```javascript
import { DomBehavior } from '@jsxaml/runtime';

export class AutoScrollBehavior extends DomBehavior {
  static IsEnabledProperty = DependencyProperty.registerAttached(
    'IsEnabled', AutoScrollBehavior, { defaultValue: false }
  );
  
  onAttach(element, host) {
    if (this.getValue(AutoScrollBehavior.IsEnabledProperty)) {
      element.scrollTop = element.scrollHeight;
    }
  }
  
  onPropertyChanged(property, oldValue, newValue) {
    if (property === AutoScrollBehavior.IsEnabledProperty && newValue) {
      this.element.scrollTop = this.element.scrollHeight;
    }
  }
}
```

Use:

```xml
<ScrollViewer behaviors:AutoScroll.IsEnabled="{Binding ShouldScroll}">
    <ItemsControl ItemsSource="{Binding Messages}" />
</ScrollViewer>
```

## Service Locator

Inject services into view models:

### Registering Services

```javascript
import { serviceLocator, ServiceKeys } from '@jsxaml/runtime';

// Register built-in services
serviceLocator.register(ServiceKeys.HTTP, new HttpClient());
serviceLocator.register(ServiceKeys.STORAGE, new StorageService());
serviceLocator.register(ServiceKeys.EVENTS, new EventBus());
serviceLocator.register(ServiceKeys.LOGGER, new Logger());

// Register custom services
serviceLocator.register('api', new ApiService());
serviceLocator.register('auth', new AuthService());
```

### Using Services in ViewModels

```javascript
import { withServices, ServiceKeys } from '@jsxaml/runtime';

class TodoViewModel {
  constructor(services) {
    this.http = services.get(ServiceKeys.HTTP);
    this.storage = services.get(ServiceKeys.STORAGE);
    this.api = services.get('api');
  }
  
  async loadTodos() {
    this.todos = await this.api.getTodos();
  }
  
  saveTodos() {
    this.storage.set('todos', this.todos);
  }
}

// Create with services
const viewModel = withServices(TodoViewModel);
```

### Built-in Services

#### HttpClient

```javascript
const http = serviceLocator.get(ServiceKeys.HTTP);

// GET request
const data = await http.get('/api/items');

// POST request
const result = await http.post('/api/items', { name: 'New Item' });

// With options
const response = await http.get('/api/items', {
  headers: { 'Authorization': 'Bearer token' },
  timeout: 5000
});
```

#### StorageService

```javascript
const storage = serviceLocator.get(ServiceKeys.STORAGE);

// Store data
storage.set('user', { name: 'John', email: 'john@example.com' });

// Retrieve data
const user = storage.get('user');

// Remove data
storage.remove('user');

// Clear all
storage.clear();

// With namespace
const sessionStorage = storage.namespace('session');
sessionStorage.set('token', 'abc123');
```

#### EventBus

```javascript
const events = serviceLocator.get(ServiceKeys.EVENTS);

// Subscribe
const unsubscribe = events.on('user:login', (user) => {
  console.log('User logged in:', user);
});

// Publish
events.emit('user:login', { name: 'John' });

// Unsubscribe
unsubscribe();

// Once
events.once('app:ready', () => {
  console.log('App is ready');
});
```

#### Logger

```javascript
const logger = serviceLocator.get(ServiceKeys.LOGGER);

logger.debug('Debug message');
logger.info('Info message');
logger.warn('Warning message');
logger.error('Error message', error);

// With context
const componentLogger = logger.child({ component: 'MyComponent' });
componentLogger.info('Component initialized');
```

## Native Browser APIs

### Canvas

```xml
<Canvas x:Name="drawingCanvas" 
        Width="400" Height="300"
        Loaded="OnCanvasLoaded" />
```

```javascript
class DrawingWindow {
  onCanvasLoaded() {
    const canvas = this.drawingCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = 'blue';
    ctx.fillRect(10, 10, 100, 100);
  }
}
```

### Audio/Video

```xml
<MediaElement x:Name="videoPlayer"
              Source="{Binding VideoUrl}"
              AutoPlay="False"
              Controls="True" />
```

```javascript
class MediaWindow {
  play() {
    this.videoPlayer.nativeElement.play();
  }
  
  pause() {
    this.videoPlayer.nativeElement.pause();
  }
}
```

### Geolocation

```javascript
import { serviceLocator } from '@jsxaml/runtime';

const geo = serviceLocator.get('geolocation');

// Get current position
const position = await geo.getCurrentPosition();
console.log(position.coords.latitude, position.coords.longitude);

// Watch position
const unwatch = geo.watchPosition((position) => {
  this.currentLocation = position;
});
```

### Web Workers

```javascript
import { WorkerAdapter } from '@jsxaml/runtime';

const worker = new WorkerAdapter('./heavy-computation.js');

// Send message
worker.postMessage({ type: 'compute', data: largeDataSet });

// Receive results
worker.onMessage((result) => {
  this.computationResult = result;
});
```

## TypeScript Support

While JsXaml is plain JavaScript, it provides JSDoc types:

```javascript
/**
 * @typedef {import('@jsxaml/runtime').FrameworkElement} FrameworkElement
 * @typedef {import('@jsxaml/runtime').ServiceLocator} ServiceLocator
 */

/**
 * @param {ServiceLocator} services
 */
function createViewModel(services) {
  // Full IntelliSense support
}
```

## Best Practices

1. **Prefer XAML controls** - Use interop for specialized needs
2. **Abstract external dependencies** - Wrap in adapters
3. **Use service locator** - Don't import services directly
4. **Keep behaviors focused** - Single responsibility
5. **Handle cleanup** - Unsubscribe observers and events
6. **Test adapters** - Verify property/event mapping
7. **Document interop points** - Clear API boundaries

## Next Steps

- [Hosting Guide](./hosting.md) - Deploy applications
- [Binding Guide](./binding.md) - Connect to external data
- [Templates Guide](./templates.md) - Template external components
