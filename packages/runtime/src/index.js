// Core dependency property system
export {
  DependencyProperty,
  DependencyPropertyKey,
  DependencyPropertyRegistry,
  DependencyObject,
  ValuePrecedence,
} from "./dependency-property.js";

// Visual tree and layout
export { Visual, UIElement, RoutedEvent, RoutingStrategy } from "./visual-tree.js";

// Logical tree and controls
export {
  FrameworkElement,
  Control,
  ContentControl,
  UserControl,
} from "./logical-tree.js";

// Reconciler and binding
export {
  Reconciler,
  BindingEngine,
  elementRegistry,
  reconciler,
  bindingEngine,
} from "./reconciler.js";

// Resources
export {
  ResourceDictionary,
  ApplicationResources,
  ThemeDictionary,
  ThemeManager,
  themeManager,
  StaticResourceExtension,
  DynamicResourceExtension,
  DynamicResourceSubscription,
} from "./resources.js";

// Layout system
export {
  Size,
  Rect,
  Thickness,
  HorizontalAlignment,
  VerticalAlignment,
  Orientation,
  Dock,
  LayoutElement,
  Panel,
  StackPanel,
  Grid,
  RowDefinition,
  ColumnDefinition,
  DockPanel,
  Canvas,
  Border,
  ScrollViewer,
  ViewBox,
  WrapPanel,
  UniformGrid,
} from "./layout.js";

// Styling system
export {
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
  // Resources (re-exported with more features)
  ResourceDictionary as StyleResourceDictionary,
  ThemeDictionary as StyleThemeDictionary,
  ThemeManager as StyleThemeManager,
  // Engine
  StyleEngine,
  styleEngine,
  // Dynamic resources
  DynamicResource,
  StaticResource,
  // Styling properties
  StyleClassesProperty,
  NameProperty,
  VisualStatesProperty,
  StyleProperty,
  ResourcesProperty,
  DataContextProperty,
} from "./styling.js";

// Data binding and commands
export {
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
  // Convenience aliases
  observable,
  computed,
  effect,
  command,
  asyncCommand,
} from "./binding.js";

// Templates and items controls
export {
  // Templates
  FrameworkTemplate,
  ControlTemplate,
  DataTemplate,
  HierarchicalDataTemplate,
  // Template Selectors
  DataTemplateSelector,
  TypeBasedTemplateSelector,
  PropertyBasedTemplateSelector,
  // Content Presenter
  ContentPresenter,
  TextPresenter,
  // Items Control
  ItemContainerGenerator,
  ItemsControl,
  ItemsPresenter,
  // Virtualization
  VirtualizationMode,
  VirtualizingItemsControl,
  // Selector
  SelectionMode,
  Selector as ItemSelector,
  // ListBox
  ListBox,
  ListBoxItem,
  // ComboBox
  ComboBox,
  ComboBoxItem,
  // TreeView
  TreeView,
  TreeViewItem,
} from "./templates.js";

// Animations and visual states
export {
  // Easing
  EasingMode,
  Easings,
  FillBehavior,
  RepeatBehavior,
  // Timeline
  ClockState,
  Timeline,
  // Animations
  AnimationBase,
  DoubleAnimation,
  ColorAnimation,
  PointAnimation,
  ThicknessAnimation,
  ObjectAnimationUsingKeyFrames,
  DoubleAnimationUsingKeyFrames,
  // KeyFrames
  KeyFrame,
  DiscreteKeyFrame,
  DoubleKeyFrame,
  LinearDoubleKeyFrame,
  SplineDoubleKeyFrame,
  EasingDoubleKeyFrame,
  // Storyboard
  Storyboard,
  // Visual States
  VisualState,
  VisualTransition,
  VisualStateGroup,
  VisualStateManager,
  // State Triggers
  StateTriggerBase,
  AdaptiveTrigger,
  CustomStateTrigger,
  // Behaviors
  PropertyAnimationBehavior,
  EntranceAnimationBehavior,
  ExitAnimationBehavior,
  // Engine
  AnimationEngine,
  animationEngine,
  // CSS Bridge
  CssTransitionBridge,
} from "./animations.js";

// Hosting, routing, and lazy loading
export {
  // Hydration
  HydrationMode,
  MountContext,
  HydrationEngine,
  PrerenderEngine,
  // Router
  RouteMatch,
  NavigationResult,
  Router,
  // Lazy Loading
  LoadingState,
  LazyLoader,
  RouterView,
  // Asset Pipeline
  AssetPipeline,
  // Mount API
  jsxaml,
  // Global instances
  lazyLoader,
  assetPipeline,
} from "./hosting.js";

// Interop and extensibility
export {
  // Service Locator
  ServiceLocator,
  serviceLocator,
  ServiceKeys,
  registerDefaultServices,
  getService,
  withServices,
  createViewModel,
  // Services
  HttpClient,
  StorageService,
  EventBus,
  Logger,
  // Behaviors
  Behavior,
  DomBehavior,
  FocusBehavior,
  ResizeObserverBehavior,
  IntersectionObserverBehavior,
  MutationObserverBehavior,
  DragDropBehavior,
  ClipboardBehavior,
  BehaviorCollection,
  getBehaviors,
  BehaviorsProperty,
  // Web Component Adapter
  WebComponentAdapter,
  WebComponentAdapterFactory,
  webComponentAdapterFactory,
  // Framework Adapters
  FrameworkAdapter,
  ReactAdapter,
  VueAdapter,
} from "./interop.js";

// Type registry
export * from "./type-registry.js";
export * from "./core-controls.js";

/**
 * Mount options
 * @typedef {Object} MountOptions
 * @property {string|HTMLElement} host - Host selector or element
 * @property {Function} root - Root component render function
 * @property {Object} [props] - Initial props
 * @property {Object} [dataContext] - Initial data context
 */

/**
 * Create and mount an application
 * @param {MountOptions} options
 * @returns {{ element: FrameworkElement, unmount: () => void }}
 */
export function createApp(options = {}) {
  const { host, root, props = {}, dataContext = null } = options;

  // Resolve host element
  let hostElement;
  if (typeof host === "string") {
    hostElement = document.querySelector(host);
    if (!hostElement) {
      throw new Error(`Host element '${host}' not found`);
    }
  } else if (host instanceof HTMLElement) {
    hostElement = host;
  } else {
    throw new Error("Host must be a selector string or HTMLElement");
  }

  // Get the virtual tree from the root component
  let vnode;
  if (typeof root === "function") {
    vnode = root(props);
  } else {
    throw new Error("Root must be a render function");
  }

  // Create root framework element
  const rootElement = new FrameworkElement();

  if (dataContext) {
    rootElement.dataContext = dataContext;
  }

  // Mount
  const element = reconciler.mount(vnode, hostElement, rootElement);

  return {
    element,
    unmount: () => {
      if (element) {
        reconciler.unmount(element);
      }
      hostElement.innerHTML = "";
    },
  };
}

/**
 * Mount a component into a host element
 * @param {MountOptions} options
 * @returns {{ element: import("./logical-tree.js").FrameworkElement, unmount: () => void }}
 */
export function mount(options) {
  return createApp(options);
}
