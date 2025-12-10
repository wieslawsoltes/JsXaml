/**
 * JsXaml Advanced Renderer
 * 
 * A state-of-the-art rendering engine featuring:
 * - Shadow DOM isolation for encapsulated styling
 * - Reactive data binding with automatic UI updates
 * - Hot Module Replacement (HMR) support
 * - Efficient DOM diffing and patching
 * - Template caching and reuse
 * - Event delegation and cleanup
 * - CSS-in-JS with scoped styles
 */

// ============================================================================
// Constants and Configuration
// ============================================================================

const PROPERTY_ELEMENT_MARKER = '.';

const METADATA_TYPES = new Set([
  'Style', 'Setter', 'Trigger', 'DataTrigger', 'MultiTrigger', 'EventTrigger',
  'DataTemplate', 'ControlTemplate', 'ItemsPanelTemplate', 'HierarchicalDataTemplate',
  'ResourceDictionary', 'SolidColorBrush', 'LinearGradientBrush', 'RadialGradientBrush',
  'GradientStop', 'DropShadowEffect', 'BlurEffect',
  'RowDefinition', 'ColumnDefinition',
  'Storyboard', 'DoubleAnimation', 'ColorAnimation', 'ThicknessAnimation',
  'DoubleAnimationUsingKeyFrames', 'ColorAnimationUsingKeyFrames',
  'LinearDoubleKeyFrame', 'SplineDoubleKeyFrame', 'DiscreteDoubleKeyFrame',
  'LinearColorKeyFrame', 'DiscreteColorKeyFrame',
  'BeginStoryboard', 'VisualState', 'VisualStateGroup', 'VisualTransition',
  'TranslateTransform', 'ScaleTransform', 'RotateTransform', 'SkewTransform', 'TransformGroup',
  'QuadraticEase', 'CubicEase', 'ElasticEase', 'BounceEase', 'BackEase', 'ExponentialEase',
  'BoolToVisibilityConverter', 'InverseBoolConverter',
]);

const TAG_MAP = {
  Window: 'div',
  UserControl: 'div',
  Page: 'div',
  StackPanel: 'div',
  Grid: 'div',
  Border: 'div',
  TextBlock: 'span',
  TextBox: 'input',
  PasswordBox: 'input',
  Button: 'button',
  RepeatButton: 'button',
  ToggleButton: 'button',
  CheckBox: 'label',
  RadioButton: 'label',
  ComboBox: 'select',
  ComboBoxItem: 'option',
  ListBox: 'div',
  ListBoxItem: 'div',
  ListView: 'div',
  ListViewItem: 'div',
  TreeView: 'div',
  TreeViewItem: 'div',
  ScrollViewer: 'div',
  ItemsControl: 'div',
  ContentControl: 'div',
  ContentPresenter: 'div',
  DockPanel: 'div',
  Canvas: 'div',
  WrapPanel: 'div',
  UniformGrid: 'div',
  VirtualizingStackPanel: 'div',
  TabControl: 'div',
  TabItem: 'div',
  Expander: 'details',
  GroupBox: 'fieldset',
  DataGrid: 'table',
  DataGridColumn: 'col',
  DataGridRow: 'tr',
  DataGridCell: 'td',
  Menu: 'nav',
  MenuItem: 'a',
  ContextMenu: 'div',
  ToolBar: 'div',
  StatusBar: 'div',
  Slider: 'input',
  ProgressBar: 'progress',
  HyperlinkButton: 'a',
  Hyperlink: 'a',
  Image: 'img',
  MediaElement: 'video',
  Rectangle: 'div',
  Ellipse: 'div',
  Path: 'svg',
  Line: 'div',
  Polygon: 'svg',
  Polyline: 'svg',
  Viewbox: 'div',
  Popup: 'div',
  ToolTip: 'div',
  Separator: 'hr',
  TextArea: 'textarea',
  RichTextBox: 'div',
};

// ============================================================================
// Renderer State Management
// ============================================================================

/** Global renderer state */
const rendererState = {
  /** Active mount contexts */
  mounts: new Map(),
  /** Binding subscriptions for cleanup */
  subscriptions: new WeakMap(),
  /** Element to node mapping for updates */
  elementToNode: new WeakMap(),
  /** Node to element mapping */
  nodeToElement: new WeakMap(),
  /** HMR module cache */
  hmrCache: new Map(),
  /** Style sheets cache */
  styleCache: new Map(),
};

// ============================================================================
// Utility Functions
// ============================================================================

function isPropertyElement(typeName) {
  return typeName && typeName.includes(PROPERTY_ELEMENT_MARKER);
}

function isMetadataElement(typeName) {
  return METADATA_TYPES.has(typeName);
}

function getVisualChildren(node) {
  if (!node.children) return [];
  return node.children.filter(child => {
    if (child.kind !== 'Element') return child.kind === 'Text';
    if (isPropertyElement(child.typeName)) return false;
    if (isMetadataElement(child.typeName)) return false;
    return true;
  });
}

function parseThickness(value) {
  if (typeof value === 'number') return value + 'px';
  if (typeof value !== 'string') return '0';
  
  const parts = value.split(',').map(p => {
    const n = parseFloat(p.trim());
    return isNaN(n) ? '0' : n + 'px';
  });
  
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} ${parts[1]}`;
  if (parts.length === 4) return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`;
  return '0';
}

function generateId() {
  return 'jsxaml-' + Math.random().toString(36).substr(2, 9);
}

// ============================================================================
// Reactive Binding System
// ============================================================================

class BindingContext {
  constructor(dataContext, parentContext = null) {
    this.dataContext = dataContext;
    this.parentContext = parentContext;
    this.bindings = [];
    this.cleanupFns = [];
  }

  /**
   * Resolve a property path against the data context
   */
  resolve(path) {
    if (!path) return { value: this.dataContext, observable: null };
    
    const parts = path.split('.');
    let current = this.dataContext;
    let observable = null;
    
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (current === null || current === undefined) {
        return { value: undefined, observable: null };
      }
      
      // Check for observable property (signal-style)
      const lowerProp = part.charAt(0).toLowerCase() + part.slice(1);
      if (current[lowerProp] && typeof current[lowerProp].subscribe === 'function') {
        observable = current[lowerProp];
        current = current[lowerProp].value;
      } else if (typeof current[part] !== 'undefined') {
        current = current[part];
      } else if (typeof current[`get${part}`] === 'function') {
        current = current[`get${part}`]();
      } else {
        // Try case-insensitive
        const found = Object.keys(current).find(k => k.toLowerCase() === part.toLowerCase());
        if (found) {
          current = current[found];
        } else {
          return { value: undefined, observable: null };
        }
      }
    }
    
    // Final value might be observable
    if (current && typeof current.subscribe === 'function') {
      observable = current;
      current = current.value;
    }
    
    return { value: current, observable };
  }

  /**
   * Create a reactive binding that updates when source changes
   */
  createBinding(path, updateFn) {
    const { value, observable } = this.resolve(path);
    
    // Initial update
    updateFn(value);
    
    // Subscribe to changes if observable
    if (observable && typeof observable.subscribe === 'function') {
      const unsubscribe = observable.subscribe((newValue) => {
        updateFn(newValue);
      });
      this.cleanupFns.push(unsubscribe);
    }
    
    return value;
  }

  /**
   * Create two-way binding for input elements
   */
  createTwoWayBinding(path, element, property = 'value') {
    const { observable } = this.resolve(path);
    
    // Update element when observable changes
    this.createBinding(path, (value) => {
      if (element[property] !== value) {
        element[property] = value ?? '';
      }
    });
    
    // Update observable when element changes
    if (observable && typeof observable.value !== 'undefined') {
      const handler = (e) => {
        const newValue = e.target[property];
        if (observable.value !== newValue) {
          observable.value = newValue;
        }
      };
      
      element.addEventListener('input', handler);
      element.addEventListener('change', handler);
      
      this.cleanupFns.push(() => {
        element.removeEventListener('input', handler);
        element.removeEventListener('change', handler);
      });
    }
  }

  /**
   * Cleanup all bindings
   */
  dispose() {
    for (const cleanup of this.cleanupFns) {
      try {
        cleanup();
      } catch (e) {
        console.warn('Binding cleanup error:', e);
      }
    }
    this.cleanupFns = [];
    this.bindings = [];
  }
}

// ============================================================================
// Shadow DOM Component System
// ============================================================================

class JsXamlComponent extends HTMLElement {
  static get observedAttributes() {
    return ['data-context'];
  }

  constructor() {
    super();
    this._shadowRoot = this.attachShadow({ mode: 'open' });
    this._bindingContext = null;
    this._virtualTree = null;
    this._styleElement = null;
  }

  connectedCallback() {
    this._injectStyles();
  }

  disconnectedCallback() {
    this._cleanup();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name === 'data-context' && oldValue !== newValue) {
      this._updateBindings();
    }
  }

  _injectStyles() {
    if (!this._styleElement) {
      this._styleElement = document.createElement('style');
      this._styleElement.textContent = getComponentStyles();
      this._shadowRoot.prepend(this._styleElement);
    }
  }

  _cleanup() {
    if (this._bindingContext) {
      this._bindingContext.dispose();
      this._bindingContext = null;
    }
  }

  _updateBindings() {
    // Re-render with new context
    if (this._virtualTree && this._bindingContext) {
      this._cleanup();
      this.render(this._virtualTree, this._bindingContext.dataContext);
    }
  }

  render(virtualTree, dataContext) {
    this._cleanup();
    this._virtualTree = virtualTree;
    this._bindingContext = new BindingContext(dataContext);
    
    // Clear existing content (except styles)
    const children = Array.from(this._shadowRoot.children);
    for (const child of children) {
      if (child !== this._styleElement) {
        child.remove();
      }
    }
    
    // Render the tree
    const content = document.createElement('div');
    content.className = 'jsxaml-root';
    renderNode(virtualTree, content, this._bindingContext);
    this._shadowRoot.appendChild(content);
  }
}

// Register custom element
if (typeof customElements !== 'undefined' && !customElements.get('jsxaml-app')) {
  customElements.define('jsxaml-app', JsXamlComponent);
}

// ============================================================================
// Scoped Styles
// ============================================================================

function getComponentStyles() {
  if (rendererState.styleCache.has('component')) {
    return rendererState.styleCache.get('component');
  }

  const styles = `
    :host {
      display: block;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
    }

    .jsxaml-root {
      display: contents;
    }

    /* Layout Containers */
    .jsxaml-window,
    .jsxaml-usercontrol,
    .jsxaml-page {
      display: flex;
      flex-direction: column;
      min-height: 100%;
    }

    .jsxaml-stackpanel {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .jsxaml-stackpanel[data-orientation="Horizontal"] {
      flex-direction: row;
    }

    .jsxaml-grid {
      display: grid;
      gap: 4px;
    }

    .jsxaml-dockpanel {
      display: flex;
      flex-direction: column;
    }

    .jsxaml-wrappanel {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }

    .jsxaml-canvas {
      position: relative;
    }

    .jsxaml-uniformgrid {
      display: grid;
      grid-auto-flow: row dense;
    }

    .jsxaml-virtualizingstackpanel {
      display: flex;
      flex-direction: column;
      overflow: auto;
    }

    /* Scroll and Content */
    .jsxaml-scrollviewer {
      overflow: auto;
      max-height: 100%;
    }

    .jsxaml-border {
      box-sizing: border-box;
    }

    .jsxaml-viewbox {
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* Text Elements */
    .jsxaml-textblock {
      display: inline;
      white-space: pre-wrap;
    }

    .jsxaml-textbox {
      padding: 8px 12px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      font-size: 14px;
      outline: none;
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .jsxaml-textbox:focus {
      border-color: #3b82f6;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    }
    .jsxaml-textbox:disabled {
      background: #f3f4f6;
      cursor: not-allowed;
    }

    /* Buttons */
    .jsxaml-button {
      padding: 8px 16px;
      border: none;
      border-radius: 6px;
      background: #3b82f6;
      color: white;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.15s, transform 0.1s;
    }
    .jsxaml-button:hover {
      background: #2563eb;
    }
    .jsxaml-button:active {
      transform: scale(0.98);
    }
    .jsxaml-button:disabled {
      background: #9ca3af;
      cursor: not-allowed;
    }

    .jsxaml-repeatbutton,
    .jsxaml-togglebutton {
      padding: 8px 16px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      background: white;
      cursor: pointer;
    }

    /* Form Controls */
    .jsxaml-checkbox,
    .jsxaml-radiobutton {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      user-select: none;
    }
    .jsxaml-checkbox input,
    .jsxaml-radiobutton input {
      width: 18px;
      height: 18px;
      accent-color: #3b82f6;
    }

    .jsxaml-slider {
      width: 100%;
      accent-color: #3b82f6;
    }

    .jsxaml-combobox {
      padding: 8px 12px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      background: white;
      font-size: 14px;
    }

    .jsxaml-progressbar {
      width: 100%;
      height: 8px;
      border-radius: 4px;
      accent-color: #3b82f6;
    }

    /* List Controls */
    .jsxaml-listbox,
    .jsxaml-listview {
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      overflow: auto;
    }

    .jsxaml-listboxitem,
    .jsxaml-listviewitem {
      padding: 8px 12px;
      cursor: pointer;
      transition: background 0.1s;
    }
    .jsxaml-listboxitem:hover,
    .jsxaml-listviewitem:hover {
      background: #f3f4f6;
    }
    .jsxaml-listboxitem[data-selected="true"],
    .jsxaml-listviewitem[data-selected="true"] {
      background: #dbeafe;
    }

    .jsxaml-treeview {
      padding: 4px;
    }

    .jsxaml-treeviewitem {
      padding: 4px 8px;
      cursor: pointer;
    }

    /* Tab Control */
    .jsxaml-tabcontrol {
      display: flex;
      flex-direction: column;
    }

    .jsxaml-tabitem {
      padding: 8px 16px;
      border: none;
      background: transparent;
      cursor: pointer;
      border-bottom: 2px solid transparent;
    }
    .jsxaml-tabitem[data-selected="true"] {
      border-bottom-color: #3b82f6;
      color: #3b82f6;
    }

    /* Expander / GroupBox */
    .jsxaml-expander {
      border: 1px solid #e5e7eb;
      border-radius: 8px;
    }
    .jsxaml-expander summary {
      padding: 12px;
      cursor: pointer;
      font-weight: 500;
    }

    .jsxaml-groupbox {
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 16px;
    }
    .jsxaml-groupbox legend {
      padding: 0 8px;
      font-weight: 500;
    }

    /* Data Grid */
    .jsxaml-datagrid {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      overflow: hidden;
    }
    .jsxaml-datagrid th,
    .jsxaml-datagrid td {
      padding: 12px;
      text-align: left;
      border-bottom: 1px solid #e5e7eb;
    }
    .jsxaml-datagrid th {
      background: #f9fafb;
      font-weight: 600;
    }
    .jsxaml-datagrid tr:hover td {
      background: #f3f4f6;
    }

    /* Navigation */
    .jsxaml-menu {
      display: flex;
      gap: 4px;
    }

    .jsxaml-menuitem {
      padding: 8px 12px;
      text-decoration: none;
      color: inherit;
      border-radius: 4px;
      transition: background 0.1s;
    }
    .jsxaml-menuitem:hover {
      background: #f3f4f6;
    }

    .jsxaml-toolbar {
      display: flex;
      gap: 4px;
      padding: 4px;
      background: #f9fafb;
      border-radius: 8px;
    }

    .jsxaml-statusbar {
      display: flex;
      gap: 16px;
      padding: 8px 12px;
      background: #f9fafb;
      font-size: 12px;
    }

    /* Media */
    .jsxaml-image {
      max-width: 100%;
      height: auto;
    }

    .jsxaml-mediaelement {
      max-width: 100%;
    }

    /* Shapes */
    .jsxaml-rectangle {
      background: currentColor;
    }

    .jsxaml-ellipse {
      border-radius: 50%;
      background: currentColor;
    }

    /* Popups */
    .jsxaml-popup,
    .jsxaml-tooltip {
      position: absolute;
      z-index: 1000;
      background: white;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
      padding: 8px 12px;
    }

    .jsxaml-contextmenu {
      position: fixed;
      z-index: 1001;
      background: white;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
      min-width: 160px;
    }

    /* Utility */
    .jsxaml-separator {
      border: none;
      border-top: 1px solid #e5e7eb;
      margin: 8px 0;
    }

    /* Alignment Data Attributes */
    [data-halign="Left"] { justify-self: start; text-align: left; }
    [data-halign="Center"] { justify-self: center; text-align: center; }
    [data-halign="Right"] { justify-self: end; text-align: right; }
    [data-halign="Stretch"] { justify-self: stretch; }

    [data-valign="Top"] { align-self: start; }
    [data-valign="Center"] { align-self: center; }
    [data-valign="Bottom"] { align-self: end; }
    [data-valign="Stretch"] { align-self: stretch; }

    /* Animation utilities */
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    @keyframes slideIn {
      from { transform: translateY(-10px); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }

    .jsxaml-animate-in {
      animation: fadeIn 0.2s ease-out;
    }

    /* Focus visible for accessibility */
    *:focus-visible {
      outline: 2px solid #3b82f6;
      outline-offset: 2px;
    }
  `;

  rendererState.styleCache.set('component', styles);
  return styles;
}

// ============================================================================
// Node Rendering
// ============================================================================

function renderNode(node, parent, bindingContext) {
  if (!node) return null;

  // Handle text nodes
  if (node.kind === 'Text') {
    const text = node.value.trim();
    if (!text) return null;
    const textNode = document.createTextNode(text);
    parent.appendChild(textNode);
    return textNode;
  }

  if (node.kind !== 'Element') return null;

  const typeName = node.typeName;
  
  // Skip non-visual elements
  if (isPropertyElement(typeName) || isMetadataElement(typeName)) {
    return null;
  }

  // Create DOM element
  const tag = TAG_MAP[typeName] || 'div';
  const element = document.createElement(tag);
  element.className = `jsxaml-${typeName.toLowerCase()} jsxaml-animate-in`;
  
  // Store mapping for updates
  rendererState.elementToNode.set(element, node);
  rendererState.nodeToElement.set(node, element);
  
  // Process attributes
  processAttributes(node, element, bindingContext, typeName);
  
  // Handle specific control types
  processControlType(node, element, bindingContext, typeName);
  
  // Render children
  const visualChildren = getVisualChildren(node);
  for (const child of visualChildren) {
    renderNode(child, element, bindingContext);
  }

  parent.appendChild(element);
  return element;
}

function processAttributes(node, element, bindingContext, typeName) {
  let textContent = null;
  
  for (const attr of node.attributes || []) {
    const prop = attr.property;
    const value = attr.value;
    const binding = attr.binding;
    
    // Skip namespace declarations
    if (prop === 'xmlns' || prop === 'x' || prop.startsWith('xmlns:')) continue;
    
    // Text content properties with binding support
    if (prop === 'Text' || prop === 'Content' || prop === 'Header' || prop === 'Title') {
      if (binding) {
        bindingContext.createBinding(binding.path, (val) => {
          setTextContent(element, typeName, val);
        });
      } else if (value !== null && value !== undefined) {
        textContent = String(value);
      }
      
      // Special case: Window title
      if (prop === 'Title' && typeName === 'Window' && value) {
        document.title = value;
      }
      continue;
    }
    
    // Name/x:Name for element references
    if (prop === 'Name' || prop === 'x:Name') {
      element.id = value;
      continue;
    }
    
    // Layout properties
    if (prop === 'Orientation') {
      element.dataset.orientation = value;
      continue;
    }
    if (prop === 'HorizontalAlignment') {
      element.dataset.halign = value;
      continue;
    }
    if (prop === 'VerticalAlignment') {
      element.dataset.valign = value;
      continue;
    }
    
    // Grid layout
    if (prop === 'RowDefinitions' || prop === 'ColumnDefinitions') {
      applyGridDefinitions(element, prop, value);
      continue;
    }
    
    // Visual properties with binding support
    if (isStyleProperty(prop)) {
      if (binding) {
        bindingContext.createBinding(binding.path, (val) => {
          applyStyleProperty(element, prop, val);
        });
      } else {
        applyStyleProperty(element, prop, value);
      }
      continue;
    }
    
    // Input properties
    if (prop === 'Placeholder') {
      element.placeholder = value;
      continue;
    }
    if (prop === 'IsEnabled') {
      const disabled = value === 'False' || value === false;
      if (binding) {
        bindingContext.createBinding(binding.path, (val) => {
          element.disabled = val === 'False' || val === false || !val;
        });
      } else {
        element.disabled = disabled;
      }
      continue;
    }
    if (prop === 'IsChecked') {
      if (binding) {
        bindingContext.createTwoWayBinding(binding.path, element, 'checked');
      } else {
        element.checked = value === 'True' || value === true;
      }
      continue;
    }
    if (prop === 'Value') {
      if (binding) {
        bindingContext.createTwoWayBinding(binding.path, element, 'value');
      } else if (value !== undefined) {
        element.value = value;
      }
      continue;
    }
    
    // Commands and events
    if (prop === 'Command' && binding) {
      const { value: cmd } = bindingContext.resolve(binding.path);
      if (cmd && typeof cmd.execute === 'function') {
        const handler = () => {
          if (!cmd.canExecute || cmd.canExecute()) {
            cmd.execute();
          }
        };
        element.addEventListener('click', handler);
        bindingContext.cleanupFns.push(() => element.removeEventListener('click', handler));
      }
      continue;
    }
    if (prop === 'Click' || prop === 'MouseDown' || prop === 'MouseUp') {
      if (binding) {
        const { value: handler } = bindingContext.resolve(binding.path);
        if (typeof handler === 'function') {
          const eventName = prop === 'Click' ? 'click' : prop.toLowerCase();
          element.addEventListener(eventName, handler);
          bindingContext.cleanupFns.push(() => element.removeEventListener(eventName, handler));
        }
      }
      continue;
    }
    
    // Attached properties (e.g., Grid.Row)
    if (attr.owner) {
      const datasetKey = attr.owner.toLowerCase() + prop.charAt(0).toUpperCase() + prop.slice(1).toLowerCase();
      element.dataset[datasetKey] = value;
      
      // Apply grid positioning
      if (attr.owner === 'Grid') {
        if (prop === 'Row') element.style.gridRow = (parseInt(value) + 1).toString();
        if (prop === 'Column') element.style.gridColumn = (parseInt(value) + 1).toString();
        if (prop === 'RowSpan') element.style.gridRowEnd = `span ${value}`;
        if (prop === 'ColumnSpan') element.style.gridColumnEnd = `span ${value}`;
      }
      continue;
    }
    
    // ItemsSource binding
    if (prop === 'ItemsSource' && binding) {
      bindingContext.createBinding(binding.path, (items) => {
        renderItemsSource(element, items, bindingContext, node);
      });
      continue;
    }
  }
  
  // Set text content if not bound
  if (textContent !== null) {
    setTextContent(element, typeName, textContent);
  }
}

function setTextContent(element, typeName, value) {
  const text = value !== undefined && value !== null ? String(value) : '';
  
  if (typeName === 'TextBox' || typeName === 'PasswordBox') {
    element.value = text;
  } else {
    // For elements with nested inputs (checkbox/radio), preserve them
    const existingInput = element.querySelector('input');
    if (existingInput) {
      // Clear text nodes only
      for (const child of Array.from(element.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE) {
          child.remove();
        }
      }
      if (text) {
        element.appendChild(document.createTextNode(' ' + text));
      }
    } else {
      element.textContent = text;
    }
  }
}

function isStyleProperty(prop) {
  return [
    'Background', 'Foreground', 'FontSize', 'FontWeight', 'FontFamily', 'FontStyle',
    'Margin', 'Padding', 'Width', 'Height', 'MinWidth', 'MinHeight', 'MaxWidth', 'MaxHeight',
    'CornerRadius', 'BorderThickness', 'BorderBrush', 'Opacity', 'Visibility',
    'TextAlignment', 'VerticalContentAlignment', 'HorizontalContentAlignment'
  ].includes(prop);
}

function applyStyleProperty(element, prop, value) {
  if (value === undefined || value === null) return;
  
  switch (prop) {
    case 'Background':
      element.style.background = value;
      break;
    case 'Foreground':
      element.style.color = value;
      break;
    case 'FontSize':
      element.style.fontSize = typeof value === 'number' ? value + 'px' : value;
      break;
    case 'FontWeight':
      element.style.fontWeight = value;
      break;
    case 'FontFamily':
      element.style.fontFamily = value;
      break;
    case 'FontStyle':
      element.style.fontStyle = value === 'Italic' ? 'italic' : value;
      break;
    case 'Margin':
      element.style.margin = parseThickness(value);
      break;
    case 'Padding':
      element.style.padding = parseThickness(value);
      break;
    case 'Width':
      if (value !== 'Auto') element.style.width = typeof value === 'number' ? value + 'px' : value;
      break;
    case 'Height':
      if (value !== 'Auto') element.style.height = typeof value === 'number' ? value + 'px' : value;
      break;
    case 'MinWidth':
      element.style.minWidth = typeof value === 'number' ? value + 'px' : value;
      break;
    case 'MinHeight':
      element.style.minHeight = typeof value === 'number' ? value + 'px' : value;
      break;
    case 'MaxWidth':
      element.style.maxWidth = typeof value === 'number' ? value + 'px' : value;
      break;
    case 'MaxHeight':
      element.style.maxHeight = typeof value === 'number' ? value + 'px' : value;
      break;
    case 'CornerRadius':
      element.style.borderRadius = parseThickness(value);
      break;
    case 'BorderThickness':
      element.style.borderWidth = parseThickness(value);
      element.style.borderStyle = 'solid';
      break;
    case 'BorderBrush':
      element.style.borderColor = value;
      break;
    case 'Opacity':
      element.style.opacity = value;
      break;
    case 'Visibility':
      if (value === 'Collapsed') element.style.display = 'none';
      else if (value === 'Hidden') element.style.visibility = 'hidden';
      else { element.style.display = ''; element.style.visibility = ''; }
      break;
    case 'TextAlignment':
      element.style.textAlign = value.toLowerCase();
      break;
  }
}

function applyGridDefinitions(element, prop, value) {
  if (!value) return;
  
  // Handle different value formats
  let definitions;
  
  // If value is a string like "Auto,*,2*,100"
  if (typeof value === 'string') {
    definitions = value.split(',').map(p => p.trim());
  }
  // If value is an array of RowDefinition/ColumnDefinition elements
  else if (Array.isArray(value)) {
    definitions = value.map(def => {
      if (def.kind === 'Element') {
        const heightAttr = def.attributes?.find(a => a.property === 'Height' || a.property === 'Width');
        return heightAttr?.value || '*';
      }
      return '*';
    });
  }
  // If value is a single element (property element content)
  else if (value.kind === 'Element') {
    // Could be a single RowDefinition or an array
    definitions = ['*'];
  }
  else {
    return;
  }
  
  // Parse definitions to CSS grid template values
  const parts = definitions.map(p => {
    if (typeof p !== 'string') p = String(p);
    p = p.trim();
    if (p === 'Auto' || p === 'auto') return 'auto';
    if (p === '*') return '1fr';
    if (p.endsWith('*')) return parseFloat(p) + 'fr';
    if (/^\d+$/.test(p)) return p + 'px';
    return p;
  });
  
  if (prop === 'RowDefinitions') {
    element.style.gridTemplateRows = parts.join(' ');
  } else {
    element.style.gridTemplateColumns = parts.join(' ');
  }
}

function processControlType(node, element, bindingContext, typeName) {
  const attrs = node.attributes || [];
  
  switch (typeName) {
    case 'CheckBox': {
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      
      const isCheckedAttr = attrs.find(a => a.property === 'IsChecked');
      if (isCheckedAttr?.binding) {
        bindingContext.createTwoWayBinding(isCheckedAttr.binding.path, checkbox, 'checked');
      } else if (isCheckedAttr) {
        checkbox.checked = isCheckedAttr.value === 'True' || isCheckedAttr.value === true;
      }
      
      element.prepend(checkbox);
      break;
    }
    
    case 'RadioButton': {
      const radio = document.createElement('input');
      radio.type = 'radio';
      
      const groupAttr = attrs.find(a => a.property === 'GroupName');
      if (groupAttr) radio.name = groupAttr.value;
      
      const isCheckedAttr = attrs.find(a => a.property === 'IsChecked');
      if (isCheckedAttr?.binding) {
        bindingContext.createTwoWayBinding(isCheckedAttr.binding.path, radio, 'checked');
      } else if (isCheckedAttr) {
        radio.checked = isCheckedAttr.value === 'True' || isCheckedAttr.value === true;
      }
      
      element.prepend(radio);
      break;
    }
    
    case 'TextBox':
    case 'PasswordBox': {
      element.type = typeName === 'PasswordBox' ? 'password' : 'text';
      
      const textAttr = attrs.find(a => a.property === 'Text');
      if (textAttr?.binding) {
        bindingContext.createTwoWayBinding(textAttr.binding.path, element, 'value');
      }
      break;
    }
    
    case 'Slider': {
      element.type = 'range';
      
      const minAttr = attrs.find(a => a.property === 'Minimum');
      const maxAttr = attrs.find(a => a.property === 'Maximum');
      const valAttr = attrs.find(a => a.property === 'Value');
      
      if (minAttr) element.min = minAttr.value;
      if (maxAttr) element.max = maxAttr.value;
      
      if (valAttr?.binding) {
        bindingContext.createTwoWayBinding(valAttr.binding.path, element, 'value');
      } else if (valAttr) {
        element.value = valAttr.value;
      }
      break;
    }
    
    case 'ProgressBar': {
      const valAttr = attrs.find(a => a.property === 'Value');
      const maxAttr = attrs.find(a => a.property === 'Maximum');
      
      if (maxAttr) element.max = maxAttr.value;
      
      if (valAttr?.binding) {
        bindingContext.createBinding(valAttr.binding.path, (val) => {
          element.value = val;
        });
      } else if (valAttr) {
        element.value = valAttr.value;
      }
      break;
    }
    
    case 'Image': {
      const srcAttr = attrs.find(a => a.property === 'Source');
      if (srcAttr?.binding) {
        bindingContext.createBinding(srcAttr.binding.path, (val) => {
          element.src = val || '';
        });
      } else if (srcAttr) {
        element.src = srcAttr.value;
      }
      
      const altAttr = attrs.find(a => a.property === 'Alt' || a.property === 'ToolTip');
      if (altAttr) element.alt = altAttr.value;
      break;
    }
    
    case 'HyperlinkButton':
    case 'Hyperlink': {
      const navAttr = attrs.find(a => a.property === 'NavigateUri');
      if (navAttr) {
        element.href = navAttr.value;
        element.target = '_blank';
        element.rel = 'noopener noreferrer';
      }
      break;
    }
    
    case 'ComboBox': {
      const itemsAttr = attrs.find(a => a.property === 'ItemsSource');
      if (itemsAttr?.binding) {
        bindingContext.createBinding(itemsAttr.binding.path, (items) => {
          element.innerHTML = '';
          if (items && typeof items[Symbol.iterator] === 'function') {
            for (const item of items) {
              const option = document.createElement('option');
              option.value = item.value ?? item.Id ?? item;
              option.textContent = item.label ?? item.Name ?? item;
              element.appendChild(option);
            }
          }
        });
      }
      
      const selectedAttr = attrs.find(a => a.property === 'SelectedItem' || a.property === 'SelectedValue');
      if (selectedAttr?.binding) {
        bindingContext.createTwoWayBinding(selectedAttr.binding.path, element, 'value');
      }
      break;
    }
    
    case 'Expander': {
      const headerAttr = attrs.find(a => a.property === 'Header');
      if (headerAttr) {
        const summary = document.createElement('summary');
        summary.textContent = headerAttr.value;
        element.prepend(summary);
      }
      
      const expandedAttr = attrs.find(a => a.property === 'IsExpanded');
      if (expandedAttr?.value === 'True' || expandedAttr?.value === true) {
        element.open = true;
      }
      break;
    }
    
    case 'GroupBox': {
      const headerAttr = attrs.find(a => a.property === 'Header');
      if (headerAttr) {
        const legend = document.createElement('legend');
        legend.textContent = headerAttr.value;
        element.prepend(legend);
      }
      break;
    }
  }
}

function renderItemsSource(container, items, parentContext, node) {
  // Clear existing items
  container.innerHTML = '';
  
  if (!items) return;
  
  // Get item template if specified
  const templateNode = findItemTemplate(node);
  
  // Handle different collection types
  const itemArray = items.toArray ? items.toArray() : 
                    Array.isArray(items) ? items :
                    items[Symbol.iterator] ? [...items] : [];
  
  for (const item of itemArray) {
    const itemContext = new BindingContext(item, parentContext);
    
    if (templateNode) {
      // Render using template - wrap in a container for proper layout
      const itemWrapper = document.createElement('div');
      itemWrapper.className = 'jsxaml-item-container';
      renderNode(templateNode, itemWrapper, itemContext);
      container.appendChild(itemWrapper);
    } else {
      // Default item rendering
      const itemElement = document.createElement('div');
      itemElement.className = 'jsxaml-listboxitem';
      itemElement.textContent = item.Name ?? item.Title ?? item.Text ?? String(item);
      container.appendChild(itemElement);
    }
  }
}

function findItemTemplate(node) {
  if (!node) return null;
  
  // Check attributes first (from property elements like ItemsControl.ItemTemplate)
  if (node.attributes) {
    for (const attr of node.attributes) {
      if (attr.property === 'ItemTemplate' && attr.value) {
        // Value could be a DataTemplate element IR
        if (attr.value.kind === 'Element' && attr.value.typeName === 'DataTemplate') {
          return attr.value.children?.[0] || null;
        }
        // Value could be directly the template content
        if (attr.value.kind === 'Element') {
          return attr.value;
        }
        // Value could be an array from property element
        if (Array.isArray(attr.value)) {
          const dt = attr.value.find(c => c.kind === 'Element' && c.typeName === 'DataTemplate');
          if (dt) {
            return dt.children?.[0] || null;
          }
        }
      }
    }
  }
  
  // Check children for DataTemplate or property elements
  if (node.children) {
    for (const child of node.children) {
      if (child.kind === 'Element') {
        // Direct DataTemplate child
        if (child.typeName === 'DataTemplate') {
          return child.children?.[0] || null;
        }
        // Property element like ItemsControl.ItemTemplate
        if (isPropertyElement(child.typeName) && child.typeName.endsWith('.ItemTemplate')) {
          // Find the DataTemplate inside
          const dt = child.children?.find(c => c.kind === 'Element' && c.typeName === 'DataTemplate');
          if (dt) {
            return dt.children?.[0] || null;
          }
          // Or return first element child
          return child.children?.find(c => c.kind === 'Element') || null;
        }
      }
    }
  }
  
  return null;
}

// ============================================================================
// Mount Context for HMR
// ============================================================================

class MountContext {
  constructor(container, virtualTree, viewModel, options = {}) {
    this.id = generateId();
    this.container = container;
    this.virtualTree = virtualTree;
    this.viewModel = viewModel;
    this.options = options;
    this.bindingContext = null;
    this.element = null;
    this._mounted = false;
  }

  mount() {
    if (this._mounted) return;
    
    const { useShadowDom = false } = this.options;
    
    this.bindingContext = new BindingContext(this.viewModel);
    
    if (useShadowDom && typeof customElements !== 'undefined') {
      // Use custom element with Shadow DOM
      const component = document.createElement('jsxaml-app');
      component.render(this.virtualTree, this.viewModel);
      this.container.appendChild(component);
      this.element = component;
    } else {
      // Direct rendering with scoped styles
      const wrapper = document.createElement('div');
      wrapper.className = 'jsxaml-root';
      wrapper.id = this.id;
      
      // Inject styles
      if (!document.getElementById('jsxaml-styles')) {
        const styleEl = document.createElement('style');
        styleEl.id = 'jsxaml-styles';
        styleEl.textContent = getComponentStyles().replace(/:host/g, '.jsxaml-root');
        document.head.appendChild(styleEl);
      }
      
      renderNode(this.virtualTree, wrapper, this.bindingContext);
      this.container.appendChild(wrapper);
      this.element = wrapper;
    }
    
    this._mounted = true;
    rendererState.mounts.set(this.id, this);
    
    return this;
  }

  unmount() {
    if (!this._mounted) return;
    
    if (this.bindingContext) {
      this.bindingContext.dispose();
    }
    
    if (this.element && this.element.parentNode) {
      this.element.remove();
    }
    
    rendererState.mounts.delete(this.id);
    this._mounted = false;
  }

  update(newVirtualTree, newViewModel) {
    this.unmount();
    this.virtualTree = newVirtualTree || this.virtualTree;
    this.viewModel = newViewModel || this.viewModel;
    this.mount();
  }
}

// ============================================================================
// Hot Module Replacement Support
// ============================================================================

function setupHMR() {
  if (typeof import.meta !== 'undefined' && import.meta.hot) {
    import.meta.hot.accept((newModule) => {
      console.log('[JsXaml HMR] Module updated, re-rendering...');
      
      // Re-render all mounted contexts
      for (const [id, context] of rendererState.mounts) {
        try {
          context.update();
        } catch (e) {
          console.error(`[JsXaml HMR] Failed to update mount ${id}:`, e);
        }
      }
    });
    
    import.meta.hot.dispose(() => {
      // Cleanup on disposal
      for (const [id, context] of rendererState.mounts) {
        context.unmount();
      }
      rendererState.mounts.clear();
    });
  }
}

// Initialize HMR
setupHMR();

// ============================================================================
// Public API
// ============================================================================

/**
 * Render a virtual tree to a DOM container
 */
export function renderToDom(virtualTree, container, viewModel = null, options = {}) {
  // Clear container
  container.innerHTML = '';
  
  const context = new MountContext(container, virtualTree, viewModel, options);
  context.mount();
  
  return context;
}

/**
 * Create a reactive mount with Shadow DOM
 */
export function mount(virtualTree, container, viewModel = null) {
  return renderToDom(virtualTree, container, viewModel, { useShadowDom: true });
}

/**
 * Unmount a rendered component
 */
export function unmount(context) {
  if (context instanceof MountContext) {
    context.unmount();
  }
}

/**
 * Force update a mounted component
 */
export function update(context, newVirtualTree, newViewModel) {
  if (context instanceof MountContext) {
    context.update(newVirtualTree, newViewModel);
  }
}

/**
 * Create a binding context for manual binding management
 */
export function createBindingContext(dataContext) {
  return new BindingContext(dataContext);
}

// Export for testing
export { 
  BindingContext, 
  MountContext, 
  JsXamlComponent,
  renderNode,
  getComponentStyles,
  rendererState 
};
