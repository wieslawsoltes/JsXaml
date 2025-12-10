
/**
 * @typedef {Object} ResourceReference
 * @property {string} type - "StaticResource" | "DynamicResource"
 * @property {string} key
 */

/**
 * Resource dictionary for storing keyed resources
 */
export class ResourceDictionary {
  /** @type {Map<string, *>} */
  #resources = new Map();

  /** @type {ResourceDictionary[]} */
  #mergedDictionaries = [];

  /** @type {ResourceDictionary|null} */
  #parent = null;

  /** @type {Set<function(string, *): void>} */
  #changeListeners = new Set();

  /**
   * Get a resource by key
   * @param {string} key
   * @returns {*}
   */
  get(key) {
    // Check local resources
    if (this.#resources.has(key)) {
      return this.#resources.get(key);
    }

    // Check merged dictionaries (reverse order - last wins)
    for (let i = this.#mergedDictionaries.length - 1; i >= 0; i--) {
      const value = this.#mergedDictionaries[i].get(key);
      if (value !== undefined) {
        return value;
      }
    }

    // Check parent
    if (this.#parent) {
      return this.#parent.get(key);
    }

    return undefined;
  }

  /**
   * Set a resource
   * @param {string} key
   * @param {*} value
   */
  set(key, value) {
    const oldValue = this.#resources.get(key);
    this.#resources.set(key, value);
    this.#notifyChange(key, value, oldValue);
  }

  /**
   * Check if a resource exists
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    return this.get(key) !== undefined;
  }

  /**
   * Remove a resource
   * @param {string} key
   * @returns {boolean}
   */
  delete(key) {
    const oldValue = this.#resources.get(key);
    const result = this.#resources.delete(key);
    if (result) {
      this.#notifyChange(key, undefined, oldValue);
    }
    return result;
  }

  /**
   * Clear all resources
   */
  clear() {
    const keys = [...this.#resources.keys()];
    this.#resources.clear();
    for (const key of keys) {
      this.#notifyChange(key, undefined, undefined);
    }
  }

  /**
   * Get all local resource keys
   * @returns {string[]}
   */
  keys() {
    return [...this.#resources.keys()];
  }

  /**
   * Get all local resource entries
   * @returns {[string, *][]}
   */
  entries() {
    return [...this.#resources.entries()];
  }

  /**
   * Get the number of local resources
   * @returns {number}
   */
  get size() {
    return this.#resources.size;
  }

  /**
   * Get merged dictionaries
   * @returns {ResourceDictionary[]}
   */
  get mergedDictionaries() {
    return this.#mergedDictionaries;
  }

  /**
   * Add a merged dictionary
   * @param {ResourceDictionary} dictionary
   */
  addMergedDictionary(dictionary) {
    this.#mergedDictionaries.push(dictionary);
    dictionary.#parent = this;
  }

  /**
   * Remove a merged dictionary
   * @param {ResourceDictionary} dictionary
   * @returns {boolean}
   */
  removeMergedDictionary(dictionary) {
    const index = this.#mergedDictionaries.indexOf(dictionary);
    if (index === -1) return false;
    this.#mergedDictionaries.splice(index, 1);
    dictionary.#parent = null;
    return true;
  }

  /**
   * Set the parent dictionary
   * @param {ResourceDictionary|null} parent
   */
  setParent(parent) {
    this.#parent = parent;
  }

  /**
   * Get the parent dictionary
   * @returns {ResourceDictionary|null}
   */
  getParent() {
    return this.#parent;
  }

  /**
   * Add a change listener for DynamicResource support
   * @param {function(string, *): void} listener
   */
  addChangeListener(listener) {
    this.#changeListeners.add(listener);
  }

  /**
   * Remove a change listener
   * @param {function(string, *): void} listener
   */
  removeChangeListener(listener) {
    this.#changeListeners.delete(listener);
  }

  /**
   * @param {string} key
   * @param {*} newValue
   * @param {*} oldValue
   */
  #notifyChange(key, newValue, oldValue) {
    for (const listener of this.#changeListeners) {
      listener(key, newValue, oldValue);
    }
  }
}

/**
 * Application-level resource dictionary
 */
export class ApplicationResources extends ResourceDictionary {
  /** @type {ApplicationResources|null} */
  static #instance = null;

  /**
   * Get the singleton instance
   * @returns {ApplicationResources}
   */
  static get instance() {
    if (!ApplicationResources.#instance) {
      ApplicationResources.#instance = new ApplicationResources();
    }
    return ApplicationResources.#instance;
  }

  /**
   * Reset the instance (for testing)
   */
  static reset() {
    ApplicationResources.#instance = null;
  }
}

/**
 * Theme dictionary for theme-aware resources
 */
export class ThemeDictionary extends ResourceDictionary {
  /** @type {string} */
  #themeName;

  /**
   * @param {string} themeName
   */
  constructor(themeName) {
    super();
    this.#themeName = themeName;
  }

  get themeName() {
    return this.#themeName;
  }
}

/**
 * Theme manager for switching themes
 */
export class ThemeManager {
  /** @type {Map<string, ThemeDictionary>} */
  #themes = new Map();

  /** @type {string|null} */
  #currentTheme = null;

  /** @type {Set<function(string, string): void>} */
  #themeChangeListeners = new Set();

  /**
   * Register a theme
   * @param {ThemeDictionary} theme
   */
  registerTheme(theme) {
    this.#themes.set(theme.themeName, theme);
  }

  /**
   * Get a theme by name
   * @param {string} name
   * @returns {ThemeDictionary|null}
   */
  getTheme(name) {
    return this.#themes.get(name) ?? null;
  }

  /**
   * Get the current theme
   * @returns {ThemeDictionary|null}
   */
  getCurrentTheme() {
    if (!this.#currentTheme) return null;
    return this.#themes.get(this.#currentTheme) ?? null;
  }

  /**
   * Get the current theme name
   * @returns {string|null}
   */
  get currentThemeName() {
    return this.#currentTheme;
  }

  /**
   * Switch to a theme
   * @param {string} themeName
   */
  setTheme(themeName) {
    if (!this.#themes.has(themeName)) {
      throw new Error(`Theme '${themeName}' not registered`);
    }

    const oldTheme = this.#currentTheme;
    this.#currentTheme = themeName;
    this.#notifyThemeChange(oldTheme, themeName);
  }

  /**
   * Add a theme change listener
   * @param {function(string, string): void} listener
   */
  addThemeChangeListener(listener) {
    this.#themeChangeListeners.add(listener);
  }

  /**
   * Remove a theme change listener
   * @param {function(string, string): void} listener
   */
  removeThemeChangeListener(listener) {
    this.#themeChangeListeners.delete(listener);
  }

  /**
   * @param {string|null} oldTheme
   * @param {string} newTheme
   */
  #notifyThemeChange(oldTheme, newTheme) {
    for (const listener of this.#themeChangeListeners) {
      listener(oldTheme ?? "", newTheme);
    }
  }
}

/**
 * Global theme manager instance
 */
export const themeManager = new ThemeManager();

/**
 * StaticResource markup extension resolver
 */
export class StaticResourceExtension {
  /**
   * Resolve a static resource
   * @param {string} key
   * @param {import("./logical-tree.js").FrameworkElement} element
   * @returns {*}
   */
  static resolve(key, element) {
    // Search up the tree for resources
    let current = element;
    while (current) {
      const value = current.resources?.get(key);
      if (value !== undefined) {
        return value;
      }
      current = current.logicalParent;
    }

    // Check application resources
    const appValue = ApplicationResources.instance.get(key);
    if (appValue !== undefined) {
      return appValue;
    }

    // Check current theme
    const theme = themeManager.getCurrentTheme();
    if (theme) {
      const themeValue = theme.get(key);
      if (themeValue !== undefined) {
        return themeValue;
      }
    }

    throw new Error(`StaticResource '${key}' not found`);
  }

  /**
   * Try to resolve a static resource
   * @param {string} key
   * @param {import("./logical-tree.js").FrameworkElement} element
   * @returns {{ found: boolean, value: * }}
   */
  static tryResolve(key, element) {
    try {
      const value = StaticResourceExtension.resolve(key, element);
      return { found: true, value };
    } catch {
      return { found: false, value: undefined };
    }
  }
}

/**
 * DynamicResource markup extension resolver with subscription
 */
export class DynamicResourceExtension {
  /** @type {Map<string, Set<DynamicResourceSubscription>>} */
  static #subscriptions = new Map();

  /**
   * Resolve and subscribe to a dynamic resource
   * @param {string} key
   * @param {import("./logical-tree.js").FrameworkElement} element
   * @param {function(*): void} callback
   * @returns {DynamicResourceSubscription}
   */
  static subscribe(key, element, callback) {
    const subscription = new DynamicResourceSubscription(key, element, callback);

    if (!DynamicResourceExtension.#subscriptions.has(key)) {
      DynamicResourceExtension.#subscriptions.set(key, new Set());
    }
    DynamicResourceExtension.#subscriptions.get(key).add(subscription);

    // Initial resolution
    const { found, value } = StaticResourceExtension.tryResolve(key, element);
    if (found) {
      callback(value);
    }

    return subscription;
  }

  /**
   * Unsubscribe from a dynamic resource
   * @param {DynamicResourceSubscription} subscription
   */
  static unsubscribe(subscription) {
    const subscriptions = DynamicResourceExtension.#subscriptions.get(subscription.key);
    if (subscriptions) {
      subscriptions.delete(subscription);
    }
  }

  /**
   * Notify subscribers of a resource change
   * @param {string} key
   * @param {*} value
   */
  static notifyChange(key, value) {
    const subscriptions = DynamicResourceExtension.#subscriptions.get(key);
    if (!subscriptions) return;

    for (const subscription of subscriptions) {
      subscription.callback(value);
    }
  }

  /**
   * Clear all subscriptions (for testing)
   */
  static clearSubscriptions() {
    DynamicResourceExtension.#subscriptions.clear();
  }
}

/**
 * Represents a subscription to a dynamic resource
 */
export class DynamicResourceSubscription {
  /** @type {string} */
  key;
  /** @type {import("./logical-tree.js").FrameworkElement} */
  element;
  /** @type {function(*): void} */
  callback;

  /**
   * @param {string} key
   * @param {import("./logical-tree.js").FrameworkElement} element
   * @param {function(*): void} callback
   */
  constructor(key, element, callback) {
    this.key = key;
    this.element = element;
    this.callback = callback;
  }

  /**
   * Unsubscribe
   */
  dispose() {
    DynamicResourceExtension.unsubscribe(this);
  }
}
