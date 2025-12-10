/**
 * @fileoverview JsXaml Templates and Items Controls System
 * Implements control templates, data templates, and items controls with virtualization
 */

import { DependencyProperty, DependencyObject } from './dependency-property.js';
import { ObservableCollection, CollectionChangeAction } from './binding.js';

// ============================================================================
// Template Base Classes
// ============================================================================

/**
 * Base class for all templates
 */
export class FrameworkTemplate {
  constructor() {
    /** @type {Function|null} */
    this._templateContent = null;
    /** @type {Map<string, DependencyObject>} */
    this._namedElements = new Map();
    /** @type {boolean} */
    this._isSealed = false;
  }

  /**
   * Get the template content factory function
   * @returns {Function|null}
   */
  get templateContent() {
    return this._templateContent;
  }

  /**
   * Set the template content factory function
   * @param {Function} value - Factory function that creates template content
   */
  set templateContent(value) {
    if (this._isSealed) {
      throw new Error('Cannot modify sealed template');
    }
    this._templateContent = value;
  }

  /**
   * Seal the template to prevent modifications
   */
  seal() {
    this._isSealed = true;
  }

  /**
   * Check if template is sealed
   * @returns {boolean}
   */
  get isSealed() {
    return this._isSealed;
  }

  /**
   * Create an instance of the template content
   * @param {DependencyObject} [templatedParent] - The templated parent
   * @returns {DependencyObject|null}
   */
  createInstance(templatedParent = null) {
    if (!this._templateContent) return null;

    const instance = this._templateContent();
    
    if (instance && templatedParent) {
      this._setTemplatedParent(instance, templatedParent);
    }

    return instance;
  }

  /**
   * Set templated parent recursively
   * @param {DependencyObject} element
   * @param {DependencyObject} templatedParent
   */
  _setTemplatedParent(element, templatedParent) {
    if (!element) return;

    element._templatedParent = templatedParent;

    // Register named element
    if (element._name) {
      this._namedElements.set(element._name, element);
    }

    // Process children
    if (element.children) {
      for (const child of element.children) {
        this._setTemplatedParent(child, templatedParent);
      }
    }
    if (element._child) {
      this._setTemplatedParent(element._child, templatedParent);
    }
  }

  /**
   * Find a named element in the template
   * @param {string} name
   * @returns {DependencyObject|null}
   */
  findName(name) {
    return this._namedElements.get(name) || null;
  }
}

/**
 * Template for control appearance
 */
export class ControlTemplate extends FrameworkTemplate {
  /**
   * @param {Function} [targetType] - Type this template applies to
   */
  constructor(targetType = null) {
    super();
    /** @type {Function|null} */
    this.targetType = targetType;
    /** @type {TriggerBase[]} */
    this.triggers = [];
  }

  /**
   * Add a trigger to the template
   * @param {TriggerBase} trigger
   * @returns {ControlTemplate}
   */
  addTrigger(trigger) {
    if (this._isSealed) {
      throw new Error('Cannot modify sealed template');
    }
    this.triggers.push(trigger);
    return this;
  }

  /**
   * Apply template to a control
   * @param {DependencyObject} control
   * @returns {DependencyObject|null}
   */
  apply(control) {
    const instance = this.createInstance(control);
    
    if (instance) {
      // Set up template bindings
      this._applyTemplateBindings(instance, control);
      
      // Apply triggers
      for (const trigger of this.triggers) {
        if (trigger.isActive && trigger.isActive(control)) {
          trigger.apply(control);
        }
      }
    }

    return instance;
  }

  /**
   * Apply template bindings (TemplateBinding)
   * @param {DependencyObject} instance
   * @param {DependencyObject} templatedParent
   */
  _applyTemplateBindings(instance, templatedParent) {
    // Look for TemplateBinding markers and set up bindings
    if (instance._templateBindings) {
      for (const binding of instance._templateBindings) {
        const sourceProperty = binding.sourceProperty;
        const targetProperty = binding.targetProperty;
        
        // Set initial value
        const value = templatedParent.getValue(sourceProperty);
        instance.setValue(targetProperty, value);
        
        // Set up change listener
        templatedParent.addPropertyChangedHandler((args) => {
          if (args.property === sourceProperty) {
            instance.setValue(targetProperty, args.newValue);
          }
        });
      }
    }
  }
}

/**
 * Template for data items
 */
export class DataTemplate extends FrameworkTemplate {
  /**
   * @param {Function} [dataType] - Type of data this template is for
   */
  constructor(dataType = null) {
    super();
    /** @type {Function|null} */
    this.dataType = dataType;
  }

  /**
   * Create instance with data context
   * @param {*} dataContext
   * @returns {DependencyObject|null}
   */
  createInstanceWithData(dataContext) {
    const instance = this.createInstance();
    
    if (instance) {
      instance._dataContext = dataContext;
      instance.dataContext = dataContext;
    }

    return instance;
  }
}

/**
 * Template for hierarchical data
 */
export class HierarchicalDataTemplate extends DataTemplate {
  constructor(dataType = null) {
    super(dataType);
    /** @type {string|null} */
    this.itemsSource = null;
    /** @type {DataTemplate|null} */
    this.itemTemplate = null;
    /** @type {DataTemplateSelector|null} */
    this.itemTemplateSelector = null;
  }
}

// ============================================================================
// Template Selectors
// ============================================================================

/**
 * Base class for selecting templates dynamically
 */
export class DataTemplateSelector {
  /**
   * Select a template for an item
   * @param {*} item - Data item
   * @param {DependencyObject} container - Item container
   * @returns {DataTemplate|null}
   */
  selectTemplate(item, container) {
    return null;
  }
}

/**
 * Template selector based on data type
 */
export class TypeBasedTemplateSelector extends DataTemplateSelector {
  constructor() {
    super();
    /** @type {Map<Function|string, DataTemplate>} */
    this._templates = new Map();
    /** @type {DataTemplate|null} */
    this._defaultTemplate = null;
  }

  /**
   * Register a template for a type
   * @param {Function|string} type
   * @param {DataTemplate} template
   * @returns {TypeBasedTemplateSelector}
   */
  addTemplate(type, template) {
    this._templates.set(type, template);
    return this;
  }

  /**
   * Set default template
   * @param {DataTemplate} template
   * @returns {TypeBasedTemplateSelector}
   */
  setDefault(template) {
    this._defaultTemplate = template;
    return this;
  }

  selectTemplate(item, container) {
    if (item == null) return this._defaultTemplate;

    // Check by constructor
    const itemType = item.constructor;
    if (this._templates.has(itemType)) {
      return this._templates.get(itemType);
    }

    // Check by constructor name
    if (this._templates.has(itemType.name)) {
      return this._templates.get(itemType.name);
    }

    return this._defaultTemplate;
  }
}

/**
 * Template selector based on property value
 */
export class PropertyBasedTemplateSelector extends DataTemplateSelector {
  /**
   * @param {string} propertyName - Property to check
   */
  constructor(propertyName) {
    super();
    this.propertyName = propertyName;
    /** @type {Map<*, DataTemplate>} */
    this._templates = new Map();
    /** @type {DataTemplate|null} */
    this._defaultTemplate = null;
  }

  /**
   * Register a template for a property value
   * @param {*} value
   * @param {DataTemplate} template
   * @returns {PropertyBasedTemplateSelector}
   */
  addTemplate(value, template) {
    this._templates.set(value, template);
    return this;
  }

  /**
   * Set default template
   * @param {DataTemplate} template
   * @returns {PropertyBasedTemplateSelector}
   */
  setDefault(template) {
    this._defaultTemplate = template;
    return this;
  }

  selectTemplate(item, container) {
    if (item == null) return this._defaultTemplate;

    const value = item[this.propertyName];
    return this._templates.get(value) || this._defaultTemplate;
  }
}

// ============================================================================
// Content Presenter
// ============================================================================

/**
 * Presents content within a control template
 */
export class ContentPresenter extends DependencyObject {
  constructor() {
    super();
    /** @type {DependencyObject|null} */
    this._child = null;
    /** @type {DependencyObject|null} */
    this._logicalParent = null;
    /** @type {DependencyObject|null} */
    this._templatedParent = null;
  }

  /**
   * Get the content
   * @returns {*}
   */
  get content() {
    return this.getValue(ContentPresenter.ContentProperty);
  }

  /**
   * Set the content
   * @param {*} value
   */
  set content(value) {
    this.setValue(ContentPresenter.ContentProperty, value);
  }

  /**
   * Get the content template
   * @returns {DataTemplate|null}
   */
  get contentTemplate() {
    return this.getValue(ContentPresenter.ContentTemplateProperty);
  }

  /**
   * Set the content template
   * @param {DataTemplate|null} value
   */
  set contentTemplate(value) {
    this.setValue(ContentPresenter.ContentTemplateProperty, value);
  }

  /**
   * Get the content template selector
   * @returns {DataTemplateSelector|null}
   */
  get contentTemplateSelector() {
    return this.getValue(ContentPresenter.ContentTemplateSelectorProperty);
  }

  /**
   * Set the content template selector
   * @param {DataTemplateSelector|null} value
   */
  set contentTemplateSelector(value) {
    this.setValue(ContentPresenter.ContentTemplateSelectorProperty, value);
  }

  /**
   * Update the visual child based on content
   */
  _updateChild() {
    const content = this.content;
    const template = this._selectTemplate(content);

    // Clear existing child
    this._child = null;

    if (content == null) return;

    if (template) {
      // Use template to create visual
      this._child = template.createInstanceWithData(content);
    } else if (content instanceof DependencyObject) {
      // Content is already a visual
      this._child = content;
    } else {
      // Create text representation
      this._child = this._createTextPresenter(content);
    }

    if (this._child) {
      this._child._logicalParent = this;
    }
  }

  /**
   * Select template for content
   * @param {*} content
   * @returns {DataTemplate|null}
   */
  _selectTemplate(content) {
    // Try template selector first
    const selector = this.contentTemplateSelector;
    if (selector) {
      const template = selector.selectTemplate(content, this);
      if (template) return template;
    }

    // Use explicit template
    const template = this.contentTemplate;
    if (template) return template;

    return null;
  }

  /**
   * Create a simple text presenter for non-visual content
   * @param {*} content
   * @returns {DependencyObject}
   */
  _createTextPresenter(content) {
    const textBlock = new TextPresenter();
    textBlock.text = String(content);
    return textBlock;
  }
}

// Register ContentPresenter properties
ContentPresenter.ContentProperty = DependencyProperty.register(
  'Content',
  ContentPresenter,
  {
    defaultValue: null,
    propertyChanged: (obj) => obj._updateChild()
  }
);

ContentPresenter.ContentTemplateProperty = DependencyProperty.register(
  'ContentTemplate',
  ContentPresenter,
  {
    defaultValue: null,
    propertyChanged: (obj) => obj._updateChild()
  }
);

ContentPresenter.ContentTemplateSelectorProperty = DependencyProperty.register(
  'ContentTemplateSelector',
  ContentPresenter,
  {
    defaultValue: null,
    propertyChanged: (obj) => obj._updateChild()
  }
);

/**
 * Simple text presenter
 */
export class TextPresenter extends DependencyObject {
  constructor() {
    super();
  }

  get text() {
    return this.getValue(TextPresenter.TextProperty);
  }

  set text(value) {
    this.setValue(TextPresenter.TextProperty, value);
  }
}

TextPresenter.TextProperty = DependencyProperty.register(
  'Text',
  TextPresenter,
  { defaultValue: '' }
);

// ============================================================================
// Items Control
// ============================================================================

/**
 * Generates containers for items
 */
export class ItemContainerGenerator {
  /**
   * @param {ItemsControl} owner
   */
  constructor(owner) {
    this._owner = owner;
    /** @type {Map<*, DependencyObject>} */
    this._containerMap = new Map();
    /** @type {DependencyObject[]} */
    this._recycledContainers = [];
  }

  /**
   * Generate a container for an item
   * @param {*} item
   * @param {number} index
   * @returns {DependencyObject}
   */
  generateContainer(item, index) {
    // Try to recycle a container
    let container = this._recycledContainers.pop();
    
    if (!container) {
      // Create new container
      container = this._owner._createItemContainer();
    }

    // Set up container
    this._prepareContainer(container, item, index);
    this._containerMap.set(item, container);

    return container;
  }

  /**
   * Prepare a container for an item
   * @param {DependencyObject} container
   * @param {*} item
   * @param {number} index
   */
  _prepareContainer(container, item, index) {
    // Set data context
    container._dataContext = item;
    container.dataContext = item;
    container._itemIndex = index;

    // Apply item template
    const template = this._owner._selectItemTemplate(item);
    if (template && container instanceof ContentPresenter) {
      container.contentTemplate = template;
      container.content = item;
    } else if (template) {
      container._itemTemplate = template;
      const content = template.createInstanceWithData(item);
      if (content) {
        container._child = content;
        content._logicalParent = container;
      }
    }

    // Apply item container style
    if (this._owner.itemContainerStyle) {
      this._owner.itemContainerStyle.apply(container);
    }
  }

  /**
   * Recycle a container
   * @param {*} item
   */
  recycleContainer(item) {
    const container = this._containerMap.get(item);
    if (container) {
      this._clearContainer(container);
      this._containerMap.delete(item);
      this._recycledContainers.push(container);
    }
  }

  /**
   * Clear a container for recycling
   * @param {DependencyObject} container
   */
  _clearContainer(container) {
    container._dataContext = null;
    container.dataContext = null;
    container._itemIndex = -1;
    container._child = null;
  }

  /**
   * Get container for item
   * @param {*} item
   * @returns {DependencyObject|null}
   */
  getContainer(item) {
    return this._containerMap.get(item) || null;
  }

  /**
   * Get item from container
   * @param {DependencyObject} container
   * @returns {*}
   */
  getItem(container) {
    return container._dataContext;
  }

  /**
   * Clear all containers
   */
  clear() {
    for (const container of this._containerMap.values()) {
      this._clearContainer(container);
      this._recycledContainers.push(container);
    }
    this._containerMap.clear();
  }
}

/**
 * Base class for controls that display a collection of items
 */
export class ItemsControl extends DependencyObject {
  constructor() {
    super();
    /** @type {DependencyObject|null} */
    this._logicalParent = null;
    /** @type {DependencyObject[]} */
    this._itemContainers = [];
    /** @type {ItemContainerGenerator} */
    this._containerGenerator = new ItemContainerGenerator(this);
    /** @type {Function|null} */
    this._collectionChangedHandler = null;
  }

  /**
   * Get items source
   * @returns {Array|ObservableCollection|null}
   */
  get itemsSource() {
    return this.getValue(ItemsControl.ItemsSourceProperty);
  }

  /**
   * Set items source
   * @param {Array|ObservableCollection|null} value
   */
  set itemsSource(value) {
    this.setValue(ItemsControl.ItemsSourceProperty, value);
  }

  /**
   * Get item template
   * @returns {DataTemplate|null}
   */
  get itemTemplate() {
    return this.getValue(ItemsControl.ItemTemplateProperty);
  }

  /**
   * Set item template
   * @param {DataTemplate|null} value
   */
  set itemTemplate(value) {
    this.setValue(ItemsControl.ItemTemplateProperty, value);
  }

  /**
   * Get item template selector
   * @returns {DataTemplateSelector|null}
   */
  get itemTemplateSelector() {
    return this.getValue(ItemsControl.ItemTemplateSelectorProperty);
  }

  /**
   * Set item template selector
   * @param {DataTemplateSelector|null} value
   */
  set itemTemplateSelector(value) {
    this.setValue(ItemsControl.ItemTemplateSelectorProperty, value);
  }

  /**
   * Get item container style
   * @returns {*}
   */
  get itemContainerStyle() {
    return this.getValue(ItemsControl.ItemContainerStyleProperty);
  }

  /**
   * Set item container style
   * @param {*} value
   */
  set itemContainerStyle(value) {
    this.setValue(ItemsControl.ItemContainerStyleProperty, value);
  }

  /**
   * Get items panel template
   * @returns {FrameworkTemplate|null}
   */
  get itemsPanel() {
    return this.getValue(ItemsControl.ItemsPanelProperty);
  }

  /**
   * Set items panel template
   * @param {FrameworkTemplate|null} value
   */
  set itemsPanel(value) {
    this.setValue(ItemsControl.ItemsPanelProperty, value);
  }

  /**
   * Get item containers
   * @returns {DependencyObject[]}
   */
  get itemContainers() {
    return [...this._itemContainers];
  }

  /**
   * Get item count
   * @returns {number}
   */
  get itemCount() {
    const source = this.itemsSource;
    if (!source) return 0;
    return source.length || 0;
  }

  /**
   * Handle items source change
   */
  _onItemsSourceChanged(oldValue, newValue) {
    // Unsubscribe from old collection
    if (oldValue instanceof ObservableCollection && this._collectionChangedHandler) {
      oldValue.removeCollectionChangedHandler(this._collectionChangedHandler);
    }

    // Clear existing containers
    this._containerGenerator.clear();
    this._itemContainers = [];

    // Subscribe to new collection
    if (newValue instanceof ObservableCollection) {
      this._collectionChangedHandler = (args) => this._onCollectionChanged(args);
      newValue.addCollectionChangedHandler(this._collectionChangedHandler);
    }

    // Generate containers for new items
    if (newValue) {
      this._generateAllContainers();
    }
  }

  /**
   * Handle collection changes
   * @param {Object} args
   */
  _onCollectionChanged(args) {
    switch (args.action) {
      case CollectionChangeAction.Add:
        this._onItemsAdded(args.newItems, args.newIndex);
        break;
      case CollectionChangeAction.Remove:
        this._onItemsRemoved(args.oldItems, args.newIndex);
        break;
      case CollectionChangeAction.Replace:
        this._onItemsReplaced(args.newItems, args.oldItems, args.newIndex);
        break;
      case CollectionChangeAction.Move:
        this._onItemsMoved(args.newItems, args.oldIndex, args.newIndex);
        break;
      case CollectionChangeAction.Reset:
        this._onItemsReset();
        break;
    }
  }

  /**
   * Generate all containers
   */
  _generateAllContainers() {
    const source = this.itemsSource;
    if (!source) return;

    const items = Array.isArray(source) ? source : source.toArray();
    
    for (let i = 0; i < items.length; i++) {
      const container = this._containerGenerator.generateContainer(items[i], i);
      this._itemContainers.push(container);
    }
  }

  /**
   * Handle items added
   * @param {Array} items
   * @param {number} index
   */
  _onItemsAdded(items, index) {
    for (let i = 0; i < items.length; i++) {
      const container = this._containerGenerator.generateContainer(items[i], index + i);
      this._itemContainers.splice(index + i, 0, container);
    }
    this._updateContainerIndices(index + items.length);
  }

  /**
   * Handle items removed
   * @param {Array} items
   * @param {number} index
   */
  _onItemsRemoved(items, index) {
    for (const item of items) {
      this._containerGenerator.recycleContainer(item);
    }
    this._itemContainers.splice(index, items.length);
    this._updateContainerIndices(index);
  }

  /**
   * Handle items replaced
   * @param {Array} newItems
   * @param {Array} oldItems
   * @param {number} index
   */
  _onItemsReplaced(newItems, oldItems, index) {
    for (const item of oldItems) {
      this._containerGenerator.recycleContainer(item);
    }
    
    for (let i = 0; i < newItems.length; i++) {
      const container = this._containerGenerator.generateContainer(newItems[i], index + i);
      this._itemContainers[index + i] = container;
    }
  }

  /**
   * Handle items moved
   * @param {Array} items
   * @param {number} oldIndex
   * @param {number} newIndex
   */
  _onItemsMoved(items, oldIndex, newIndex) {
    const containers = this._itemContainers.splice(oldIndex, items.length);
    this._itemContainers.splice(newIndex, 0, ...containers);
    this._updateContainerIndices(Math.min(oldIndex, newIndex));
  }

  /**
   * Handle items reset
   */
  _onItemsReset() {
    this._containerGenerator.clear();
    this._itemContainers = [];
    this._generateAllContainers();
  }

  /**
   * Update container indices
   * @param {number} startIndex
   */
  _updateContainerIndices(startIndex) {
    for (let i = startIndex; i < this._itemContainers.length; i++) {
      this._itemContainers[i]._itemIndex = i;
    }
  }

  /**
   * Create an item container
   * @returns {DependencyObject}
   */
  _createItemContainer() {
    return new ContentPresenter();
  }

  /**
   * Select template for item
   * @param {*} item
   * @returns {DataTemplate|null}
   */
  _selectItemTemplate(item) {
    // Try template selector first
    const selector = this.itemTemplateSelector;
    if (selector) {
      const template = selector.selectTemplate(item, this);
      if (template) return template;
    }

    // Use explicit template
    return this.itemTemplate;
  }

  /**
   * Get container at index
   * @param {number} index
   * @returns {DependencyObject|null}
   */
  getContainerAt(index) {
    return this._itemContainers[index] || null;
  }

  /**
   * Get item at index
   * @param {number} index
   * @returns {*}
   */
  getItemAt(index) {
    const source = this.itemsSource;
    if (!source) return null;
    
    if (Array.isArray(source)) {
      return source[index];
    }
    return source.get(index);
  }
}

// Register ItemsControl properties
ItemsControl.ItemsSourceProperty = DependencyProperty.register(
  'ItemsSource',
  ItemsControl,
  {
    defaultValue: null,
    propertyChanged: (obj, args) => obj._onItemsSourceChanged(args.oldValue, args.newValue)
  }
);

ItemsControl.ItemTemplateProperty = DependencyProperty.register(
  'ItemTemplate',
  ItemsControl,
  { defaultValue: null }
);

ItemsControl.ItemTemplateSelectorProperty = DependencyProperty.register(
  'ItemTemplateSelector',
  ItemsControl,
  { defaultValue: null }
);

ItemsControl.ItemContainerStyleProperty = DependencyProperty.register(
  'ItemContainerStyle',
  ItemsControl,
  { defaultValue: null }
);

ItemsControl.ItemsPanelProperty = DependencyProperty.register(
  'ItemsPanel',
  ItemsControl,
  { defaultValue: null }
);

// ============================================================================
// Items Presenter
// ============================================================================

/**
 * Presents items within a control template
 */
export class ItemsPresenter extends DependencyObject {
  constructor() {
    super();
    /** @type {DependencyObject|null} */
    this._panel = null;
    /** @type {DependencyObject|null} */
    this._templatedParent = null;
  }

  /**
   * Get the items panel
   * @returns {DependencyObject|null}
   */
  get panel() {
    return this._panel;
  }

  /**
   * Connect to ItemsControl
   * @param {ItemsControl} itemsControl
   */
  _connectToItemsControl(itemsControl) {
    // Create panel from items panel template
    const panelTemplate = itemsControl.itemsPanel;
    if (panelTemplate) {
      this._panel = panelTemplate.createInstance(itemsControl);
    } else {
      // Default panel
      this._panel = new StackPanelHost();
    }

    // Add item containers to panel
    if (this._panel && this._panel.children) {
      for (const container of itemsControl.itemContainers) {
        this._panel.children.push(container);
        container._logicalParent = this._panel;
      }
    }
  }
}

/**
 * Simple stack panel for hosting items
 */
class StackPanelHost extends DependencyObject {
  constructor() {
    super();
    this.children = [];
  }
}

// ============================================================================
// Virtualization
// ============================================================================

/**
 * Virtualization mode
 */
export const VirtualizationMode = {
  /** No virtualization */
  None: 'None',
  /** Standard virtualization - create/destroy containers */
  Standard: 'Standard',
  /** Recycling virtualization - reuse containers */
  Recycling: 'Recycling',
};

/**
 * Virtualized items control that only creates containers for visible items
 */
export class VirtualizingItemsControl extends ItemsControl {
  constructor() {
    super();
    /** @type {number} */
    this._viewportStartIndex = 0;
    /** @type {number} */
    this._viewportEndIndex = 0;
    /** @type {number} */
    this._estimatedItemHeight = 40;
    /** @type {Map<number, DependencyObject>} */
    this._realizedContainers = new Map();
  }

  /**
   * Get virtualization mode
   * @returns {string}
   */
  get virtualizationMode() {
    return this.getValue(VirtualizingItemsControl.VirtualizationModeProperty);
  }

  /**
   * Set virtualization mode
   * @param {string} value
   */
  set virtualizationMode(value) {
    this.setValue(VirtualizingItemsControl.VirtualizationModeProperty, value);
  }

  /**
   * Get estimated item height
   * @returns {number}
   */
  get estimatedItemHeight() {
    return this._estimatedItemHeight;
  }

  /**
   * Set estimated item height
   * @param {number} value
   */
  set estimatedItemHeight(value) {
    this._estimatedItemHeight = value;
  }

  /**
   * Update viewport (call when scroll position changes)
   * @param {number} scrollTop
   * @param {number} viewportHeight
   */
  updateViewport(scrollTop, viewportHeight) {
    if (this.virtualizationMode === VirtualizationMode.None) {
      return;
    }

    const itemCount = this.itemCount;
    if (itemCount === 0) return;

    // Calculate visible range
    const startIndex = Math.max(0, Math.floor(scrollTop / this._estimatedItemHeight) - 2);
    const endIndex = Math.min(
      itemCount - 1,
      Math.ceil((scrollTop + viewportHeight) / this._estimatedItemHeight) + 2
    );

    // Update if range changed
    if (startIndex !== this._viewportStartIndex || endIndex !== this._viewportEndIndex) {
      this._updateRealizedContainers(startIndex, endIndex);
      this._viewportStartIndex = startIndex;
      this._viewportEndIndex = endIndex;
    }
  }

  /**
   * Update realized containers for visible range
   * @param {number} startIndex
   * @param {number} endIndex
   */
  _updateRealizedContainers(startIndex, endIndex) {
    const source = this.itemsSource;
    if (!source) return;

    const items = Array.isArray(source) ? source : source.toArray();

    // Recycle containers outside new range
    for (const [index, container] of this._realizedContainers) {
      if (index < startIndex || index > endIndex) {
        this._containerGenerator.recycleContainer(items[index]);
        this._realizedContainers.delete(index);
      }
    }

    // Create containers for new items in range
    for (let i = startIndex; i <= endIndex; i++) {
      if (!this._realizedContainers.has(i)) {
        const container = this._containerGenerator.generateContainer(items[i], i);
        this._realizedContainers.set(i, container);
      }
    }
  }

  /**
   * Get realized containers
   * @returns {DependencyObject[]}
   */
  get realizedContainers() {
    return Array.from(this._realizedContainers.values());
  }

  /**
   * Get total height (for scroll container)
   * @returns {number}
   */
  get totalHeight() {
    return this.itemCount * this._estimatedItemHeight;
  }

  /**
   * Get offset for container at index
   * @param {number} index
   * @returns {number}
   */
  getContainerOffset(index) {
    return index * this._estimatedItemHeight;
  }

  /**
   * Override to not generate all containers
   */
  _generateAllContainers() {
    if (this.virtualizationMode === VirtualizationMode.None) {
      super._generateAllContainers();
    }
    // For virtualization, containers are generated on demand
  }

  /**
   * Override to handle item changes with virtualization
   */
  _onItemsReset() {
    this._realizedContainers.clear();
    this._containerGenerator.clear();
    this._itemContainers = [];
    
    if (this.virtualizationMode === VirtualizationMode.None) {
      this._generateAllContainers();
    }
    // For virtualization, containers will be re-realized when updateViewport is called
    // Reset viewport indices to force re-realization
    this._viewportStartIndex = -1;
    this._viewportEndIndex = -1;
  }
}

VirtualizingItemsControl.VirtualizationModeProperty = DependencyProperty.register(
  'VirtualizationMode',
  VirtualizingItemsControl,
  { defaultValue: VirtualizationMode.Recycling }
);

// ============================================================================
// Selector (ListBox-like)
// ============================================================================

/**
 * Selection mode
 */
export const SelectionMode = {
  /** Single item selection */
  Single: 'Single',
  /** Multiple item selection */
  Multiple: 'Multiple',
  /** Extended selection (shift/ctrl click) */
  Extended: 'Extended',
};

/**
 * Items control with selection support
 */
export class Selector extends ItemsControl {
  constructor() {
    super();
    /** @type {Set<*>} */
    this._selectedItems = new Set();
    /** @type {Set<Function>} */
    this._selectionChangedHandlers = new Set();
  }

  /**
   * Get selected item
   * @returns {*}
   */
  get selectedItem() {
    return this.getValue(Selector.SelectedItemProperty);
  }

  /**
   * Set selected item
   * @param {*} value
   */
  set selectedItem(value) {
    this.setValue(Selector.SelectedItemProperty, value);
  }

  /**
   * Get selected index
   * @returns {number}
   */
  get selectedIndex() {
    return this.getValue(Selector.SelectedIndexProperty);
  }

  /**
   * Set selected index
   * @param {number} value
   */
  set selectedIndex(value) {
    this.setValue(Selector.SelectedIndexProperty, value);
  }

  /**
   * Get selection mode
   * @returns {string}
   */
  get selectionMode() {
    return this.getValue(Selector.SelectionModeProperty);
  }

  /**
   * Set selection mode
   * @param {string} value
   */
  set selectionMode(value) {
    this.setValue(Selector.SelectionModeProperty, value);
  }

  /**
   * Get selected items
   * @returns {Array}
   */
  get selectedItems() {
    return Array.from(this._selectedItems);
  }

  /**
   * Select an item
   * @param {*} item
   */
  select(item) {
    if (this.selectionMode === SelectionMode.Single) {
      this._selectedItems.clear();
    }
    
    this._selectedItems.add(item);
    this._updateSelectedItem();
    this._notifySelectionChanged();
  }

  /**
   * Deselect an item
   * @param {*} item
   */
  deselect(item) {
    this._selectedItems.delete(item);
    this._updateSelectedItem();
    this._notifySelectionChanged();
  }

  /**
   * Toggle selection of an item
   * @param {*} item
   */
  toggleSelection(item) {
    if (this._selectedItems.has(item)) {
      this.deselect(item);
    } else {
      this.select(item);
    }
  }

  /**
   * Clear selection
   */
  clearSelection() {
    this._selectedItems.clear();
    this._updateSelectedItem();
    this._notifySelectionChanged();
  }

  /**
   * Check if item is selected
   * @param {*} item
   * @returns {boolean}
   */
  isSelected(item) {
    return this._selectedItems.has(item);
  }

  /**
   * Select item at index
   * @param {number} index
   */
  selectAt(index) {
    const item = this.getItemAt(index);
    if (item != null) {
      this.select(item);
    }
  }

  /**
   * Update selected item property
   */
  _updateSelectedItem() {
    const items = Array.from(this._selectedItems);
    const item = items.length > 0 ? items[0] : null;
    
    // Update without triggering handlers
    this._isUpdatingSelection = true;
    this.selectedItem = item;
    
    // Update index
    if (item != null) {
      const source = this.itemsSource;
      if (source) {
        const items = Array.isArray(source) ? source : source.toArray();
        this.selectedIndex = items.indexOf(item);
      }
    } else {
      this.selectedIndex = -1;
    }
    this._isUpdatingSelection = false;
  }

  /**
   * Handle selected item change
   */
  _onSelectedItemChanged(oldValue, newValue) {
    if (this._isUpdatingSelection) return;
    
    if (newValue != null) {
      this._selectedItems.clear();
      this._selectedItems.add(newValue);
    } else {
      this._selectedItems.clear();
    }
    this._notifySelectionChanged();
  }

  /**
   * Handle selected index change
   */
  _onSelectedIndexChanged(oldValue, newValue) {
    if (this._isUpdatingSelection) return;
    
    if (newValue >= 0) {
      const item = this.getItemAt(newValue);
      if (item != null) {
        this._selectedItems.clear();
        this._selectedItems.add(item);
        this.selectedItem = item;
      }
    } else {
      this._selectedItems.clear();
      this.selectedItem = null;
    }
    this._notifySelectionChanged();
  }

  /**
   * Add selection changed handler
   * @param {Function} handler
   */
  addSelectionChangedHandler(handler) {
    this._selectionChangedHandlers.add(handler);
  }

  /**
   * Remove selection changed handler
   * @param {Function} handler
   */
  removeSelectionChangedHandler(handler) {
    this._selectionChangedHandlers.delete(handler);
  }

  /**
   * Notify selection changed
   */
  _notifySelectionChanged() {
    const args = {
      selectedItems: this.selectedItems,
      selectedItem: this.selectedItem,
      selectedIndex: this.selectedIndex
    };
    
    for (const handler of this._selectionChangedHandlers) {
      handler(args);
    }
  }
}

Selector.SelectedItemProperty = DependencyProperty.register(
  'SelectedItem',
  Selector,
  {
    defaultValue: null,
    propertyChanged: (obj, args) => obj._onSelectedItemChanged(args.oldValue, args.newValue)
  }
);

Selector.SelectedIndexProperty = DependencyProperty.register(
  'SelectedIndex',
  Selector,
  {
    defaultValue: -1,
    propertyChanged: (obj, args) => obj._onSelectedIndexChanged(args.oldValue, args.newValue)
  }
);

Selector.SelectionModeProperty = DependencyProperty.register(
  'SelectionMode',
  Selector,
  { defaultValue: SelectionMode.Single }
);

// ============================================================================
// ListBox
// ============================================================================

/**
 * ListBox control
 */
export class ListBox extends Selector {
  constructor() {
    super();
  }

  _createItemContainer() {
    return new ListBoxItem();
  }
}

/**
 * ListBox item container
 */
export class ListBoxItem extends ContentPresenter {
  constructor() {
    super();
    /** @type {boolean} */
    this._isSelected = false;
  }

  get isSelected() {
    return this.getValue(ListBoxItem.IsSelectedProperty);
  }

  set isSelected(value) {
    this.setValue(ListBoxItem.IsSelectedProperty, value);
  }
}

ListBoxItem.IsSelectedProperty = DependencyProperty.register(
  'IsSelected',
  ListBoxItem,
  { defaultValue: false }
);

// ============================================================================
// ComboBox
// ============================================================================

/**
 * ComboBox control
 */
export class ComboBox extends Selector {
  constructor() {
    super();
    /** @type {boolean} */
    this._isDropDownOpen = false;
  }

  get isDropDownOpen() {
    return this.getValue(ComboBox.IsDropDownOpenProperty);
  }

  set isDropDownOpen(value) {
    this.setValue(ComboBox.IsDropDownOpenProperty, value);
  }

  get displayMemberPath() {
    return this.getValue(ComboBox.DisplayMemberPathProperty);
  }

  set displayMemberPath(value) {
    this.setValue(ComboBox.DisplayMemberPathProperty, value);
  }

  /**
   * Toggle dropdown
   */
  toggleDropDown() {
    this.isDropDownOpen = !this.isDropDownOpen;
  }

  /**
   * Get display text for selected item
   * @returns {string}
   */
  get displayText() {
    const item = this.selectedItem;
    if (item == null) return '';
    
    const path = this.displayMemberPath;
    if (path) {
      return item[path] ?? '';
    }
    return String(item);
  }

  _createItemContainer() {
    return new ComboBoxItem();
  }
}

ComboBox.IsDropDownOpenProperty = DependencyProperty.register(
  'IsDropDownOpen',
  ComboBox,
  { defaultValue: false }
);

ComboBox.DisplayMemberPathProperty = DependencyProperty.register(
  'DisplayMemberPath',
  ComboBox,
  { defaultValue: null }
);

/**
 * ComboBox item container
 */
export class ComboBoxItem extends ContentPresenter {
  constructor() {
    super();
  }
}

// ============================================================================
// TreeView
// ============================================================================

/**
 * TreeView control for hierarchical data
 */
export class TreeView extends ItemsControl {
  constructor() {
    super();
    /** @type {*} */
    this._selectedItem = null;
  }

  get selectedItem() {
    return this._selectedItem;
  }

  _createItemContainer() {
    return new TreeViewItem();
  }
}

/**
 * TreeView item container
 */
export class TreeViewItem extends ItemsControl {
  constructor() {
    super();
    /** @type {boolean} */
    this._isExpanded = false;
    /** @type {boolean} */
    this._isSelected = false;
  }

  get isExpanded() {
    return this.getValue(TreeViewItem.IsExpandedProperty);
  }

  set isExpanded(value) {
    this.setValue(TreeViewItem.IsExpandedProperty, value);
  }

  get isSelected() {
    return this.getValue(TreeViewItem.IsSelectedProperty);
  }

  set isSelected(value) {
    this.setValue(TreeViewItem.IsSelectedProperty, value);
  }

  get header() {
    return this.getValue(TreeViewItem.HeaderProperty);
  }

  set header(value) {
    this.setValue(TreeViewItem.HeaderProperty, value);
  }

  /**
   * Toggle expansion
   */
  toggle() {
    this.isExpanded = !this.isExpanded;
  }

  _createItemContainer() {
    return new TreeViewItem();
  }
}

TreeViewItem.IsExpandedProperty = DependencyProperty.register(
  'IsExpanded',
  TreeViewItem,
  { defaultValue: false }
);

TreeViewItem.IsSelectedProperty = DependencyProperty.register(
  'IsSelected',
  TreeViewItem,
  { defaultValue: false }
);

TreeViewItem.HeaderProperty = DependencyProperty.register(
  'Header',
  TreeViewItem,
  { defaultValue: null }
);

