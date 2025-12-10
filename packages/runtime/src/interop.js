/**
 * Phase 11 - Interop and Extensibility
 * 
 * Provides:
 * - Web Component adapter to wrap external custom elements as XAML controls
 * - React/Vue adapter via proxy control hosting a child root
 * - Attached behaviors system for DOM APIs (focus, resize observer, intersection observer)
 * - JS interop services for fetch/storage injected through service locator
 */

import { DependencyProperty, DependencyObject } from "./dependency-property.js";
import { FrameworkElement, Control, ContentControl } from "./logical-tree.js";

// ============================================================================
// Service Locator
// ============================================================================

/**
 * Service registration options
 * @typedef {Object} ServiceOptions
 * @property {boolean} [singleton=true] - Whether to use singleton pattern
 * @property {Function} [factory] - Factory function to create the service
 */

/**
 * Service locator for dependency injection
 */
export class ServiceLocator {
  /** @type {Map<string|symbol, { instance: *, factory: Function|null, singleton: boolean }>} */
  #services = new Map();

  /** @type {ServiceLocator|null} */
  #parent = null;

  /**
   * @param {ServiceLocator|null} parent - Parent service locator for hierarchical lookup
   */
  constructor(parent = null) {
    this.#parent = parent;
  }

  /**
   * Register a service instance
   * @param {string|symbol} key - Service key
   * @param {*} instance - Service instance
   */
  registerInstance(key, instance) {
    this.#services.set(key, { instance, factory: null, singleton: true });
  }

  /**
   * Register a service factory
   * @param {string|symbol} key - Service key
   * @param {Function} factory - Factory function
   * @param {boolean} [singleton=true] - Whether to cache the instance
   */
  registerFactory(key, factory, singleton = true) {
    this.#services.set(key, { instance: null, factory, singleton });
  }

  /**
   * Get a service by key
   * @template T
   * @param {string|symbol} key - Service key
   * @returns {T|null}
   */
  get(key) {
    const entry = this.#services.get(key);
    
    if (entry) {
      if (entry.instance !== null) {
        return entry.instance;
      }
      if (entry.factory) {
        const instance = entry.factory(this);
        if (entry.singleton) {
          entry.instance = instance;
        }
        return instance;
      }
    }

    // Try parent
    if (this.#parent) {
      return this.#parent.get(key);
    }

    return null;
  }

  /**
   * Check if a service is registered
   * @param {string|symbol} key - Service key
   * @returns {boolean}
   */
  has(key) {
    if (this.#services.has(key)) return true;
    if (this.#parent) return this.#parent.has(key);
    return false;
  }

  /**
   * Remove a service registration
   * @param {string|symbol} key - Service key
   * @returns {boolean}
   */
  unregister(key) {
    return this.#services.delete(key);
  }

  /**
   * Create a child service locator
   * @returns {ServiceLocator}
   */
  createChild() {
    return new ServiceLocator(this);
  }

  /**
   * Clear all registrations
   */
  clear() {
    this.#services.clear();
  }
}

/**
 * Global service locator instance
 */
export const serviceLocator = new ServiceLocator();

// Well-known service keys
export const ServiceKeys = {
  HttpClient: Symbol("HttpClient"),
  Storage: Symbol("Storage"),
  Logger: Symbol("Logger"),
  Router: Symbol("Router"),
  EventBus: Symbol("EventBus"),
};

// ============================================================================
// Built-in Services
// ============================================================================

/**
 * HTTP client service interface
 * @typedef {Object} IHttpClient
 * @property {function(string, Object=): Promise<Response>} get
 * @property {function(string, *, Object=): Promise<Response>} post
 * @property {function(string, *, Object=): Promise<Response>} put
 * @property {function(string, Object=): Promise<Response>} delete
 */

/**
 * Default HTTP client implementation using fetch
 */
export class HttpClient {
  /** @type {string} */
  #baseUrl = "";

  /** @type {Object} */
  #defaultHeaders = {};

  /** @type {function(Request): Request} */
  #requestInterceptor = null;

  /** @type {function(Response): Response} */
  #responseInterceptor = null;

  /**
   * @param {Object} options
   * @param {string} [options.baseUrl]
   * @param {Object} [options.headers]
   */
  constructor(options = {}) {
    this.#baseUrl = options.baseUrl || "";
    this.#defaultHeaders = options.headers || {};
  }

  /**
   * Set base URL for all requests
   * @param {string} url
   */
  setBaseUrl(url) {
    this.#baseUrl = url;
  }

  /**
   * Set default headers
   * @param {Object} headers
   */
  setDefaultHeaders(headers) {
    this.#defaultHeaders = { ...this.#defaultHeaders, ...headers };
  }

  /**
   * Set request interceptor
   * @param {function(Request): Request} interceptor
   */
  setRequestInterceptor(interceptor) {
    this.#requestInterceptor = interceptor;
  }

  /**
   * Set response interceptor
   * @param {function(Response): Response} interceptor
   */
  setResponseInterceptor(interceptor) {
    this.#responseInterceptor = interceptor;
  }

  /**
   * Make a GET request
   * @param {string} url
   * @param {Object} [options]
   * @returns {Promise<Response>}
   */
  async get(url, options = {}) {
    return this.#fetch(url, { ...options, method: "GET" });
  }

  /**
   * Make a POST request
   * @param {string} url
   * @param {*} body
   * @param {Object} [options]
   * @returns {Promise<Response>}
   */
  async post(url, body, options = {}) {
    return this.#fetch(url, {
      ...options,
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  }

  /**
   * Make a PUT request
   * @param {string} url
   * @param {*} body
   * @param {Object} [options]
   * @returns {Promise<Response>}
   */
  async put(url, body, options = {}) {
    return this.#fetch(url, {
      ...options,
      method: "PUT",
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  }

  /**
   * Make a PATCH request
   * @param {string} url
   * @param {*} body
   * @param {Object} [options]
   * @returns {Promise<Response>}
   */
  async patch(url, body, options = {}) {
    return this.#fetch(url, {
      ...options,
      method: "PATCH",
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  }

  /**
   * Make a DELETE request
   * @param {string} url
   * @param {Object} [options]
   * @returns {Promise<Response>}
   */
  async delete(url, options = {}) {
    return this.#fetch(url, { ...options, method: "DELETE" });
  }

  /**
   * @param {string} url
   * @param {Object} options
   * @returns {Promise<Response>}
   */
  async #fetch(url, options) {
    const fullUrl = this.#baseUrl ? `${this.#baseUrl}${url}` : url;
    
    const headers = {
      "Content-Type": "application/json",
      ...this.#defaultHeaders,
      ...options.headers,
    };

    let request = new Request(fullUrl, { ...options, headers });

    if (this.#requestInterceptor) {
      request = this.#requestInterceptor(request);
    }

    let response = await fetch(request);

    if (this.#responseInterceptor) {
      response = this.#responseInterceptor(response);
    }

    return response;
  }
}

/**
 * Storage service interface
 * @typedef {Object} IStorage
 * @property {function(string): *} get
 * @property {function(string, *): void} set
 * @property {function(string): boolean} remove
 * @property {function(): void} clear
 */

/**
 * Storage service wrapping localStorage/sessionStorage
 */
export class StorageService {
  /** @type {Storage} */
  #storage;

  /** @type {string} */
  #prefix;

  /**
   * @param {"local"|"session"} type
   * @param {string} [prefix] - Key prefix for namespacing
   */
  constructor(type = "local", prefix = "") {
    this.#storage = type === "session" ? sessionStorage : localStorage;
    this.#prefix = prefix;
  }

  /**
   * Get the full key with prefix
   * @param {string} key
   * @returns {string}
   */
  #getKey(key) {
    return this.#prefix ? `${this.#prefix}:${key}` : key;
  }

  /**
   * Get a value from storage
   * @template T
   * @param {string} key
   * @param {T} [defaultValue]
   * @returns {T|null}
   */
  get(key, defaultValue = null) {
    try {
      const item = this.#storage.getItem(this.#getKey(key));
      if (item === null) return defaultValue;
      return JSON.parse(item);
    } catch {
      return defaultValue;
    }
  }

  /**
   * Set a value in storage
   * @param {string} key
   * @param {*} value
   */
  set(key, value) {
    this.#storage.setItem(this.#getKey(key), JSON.stringify(value));
  }

  /**
   * Remove a value from storage
   * @param {string} key
   * @returns {boolean}
   */
  remove(key) {
    const fullKey = this.#getKey(key);
    const exists = this.#storage.getItem(fullKey) !== null;
    this.#storage.removeItem(fullKey);
    return exists;
  }

  /**
   * Clear all values with the prefix
   */
  clear() {
    if (this.#prefix) {
      const keysToRemove = [];
      for (let i = 0; i < this.#storage.length; i++) {
        const key = this.#storage.key(i);
        if (key && key.startsWith(this.#prefix + ":")) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(key => this.#storage.removeItem(key));
    } else {
      this.#storage.clear();
    }
  }

  /**
   * Get all keys
   * @returns {string[]}
   */
  keys() {
    const result = [];
    for (let i = 0; i < this.#storage.length; i++) {
      const key = this.#storage.key(i);
      if (key) {
        if (this.#prefix) {
          if (key.startsWith(this.#prefix + ":")) {
            result.push(key.slice(this.#prefix.length + 1));
          }
        } else {
          result.push(key);
        }
      }
    }
    return result;
  }
}

/**
 * Event bus for application-wide messaging
 */
export class EventBus {
  /** @type {Map<string, Set<Function>>} */
  #listeners = new Map();

  /**
   * Subscribe to an event
   * @param {string} event
   * @param {Function} handler
   * @returns {function(): void} Unsubscribe function
   */
  on(event, handler) {
    if (!this.#listeners.has(event)) {
      this.#listeners.set(event, new Set());
    }
    this.#listeners.get(event).add(handler);
    return () => this.off(event, handler);
  }

  /**
   * Subscribe to an event once
   * @param {string} event
   * @param {Function} handler
   * @returns {function(): void} Unsubscribe function
   */
  once(event, handler) {
    const wrapper = (...args) => {
      this.off(event, wrapper);
      handler(...args);
    };
    return this.on(event, wrapper);
  }

  /**
   * Unsubscribe from an event
   * @param {string} event
   * @param {Function} handler
   */
  off(event, handler) {
    const handlers = this.#listeners.get(event);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  /**
   * Emit an event
   * @param {string} event
   * @param {...*} args
   */
  emit(event, ...args) {
    const handlers = this.#listeners.get(event);
    if (handlers) {
      for (const handler of handlers) {
        try {
          handler(...args);
        } catch (e) {
          console.error(`Error in event handler for '${event}':`, e);
        }
      }
    }
  }

  /**
   * Clear all listeners for an event or all events
   * @param {string} [event]
   */
  clear(event) {
    if (event) {
      this.#listeners.delete(event);
    } else {
      this.#listeners.clear();
    }
  }
}

/**
 * Logger service
 */
export class Logger {
  /** @type {"debug"|"info"|"warn"|"error"|"none"} */
  #level = "info";

  /** @type {string} */
  #prefix = "";

  static Levels = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
    none: 4,
  };

  /**
   * @param {Object} options
   * @param {"debug"|"info"|"warn"|"error"|"none"} [options.level]
   * @param {string} [options.prefix]
   */
  constructor(options = {}) {
    this.#level = options.level || "info";
    this.#prefix = options.prefix || "";
  }

  /**
   * Set the log level
   * @param {"debug"|"info"|"warn"|"error"|"none"} level
   */
  setLevel(level) {
    this.#level = level;
  }

  /**
   * @param {"debug"|"info"|"warn"|"error"} level
   * @returns {boolean}
   */
  #shouldLog(level) {
    return Logger.Levels[level] >= Logger.Levels[this.#level];
  }

  /**
   * @param {string} message
   * @returns {string}
   */
  #formatMessage(message) {
    return this.#prefix ? `[${this.#prefix}] ${message}` : message;
  }

  debug(message, ...args) {
    if (this.#shouldLog("debug")) {
      console.debug(this.#formatMessage(message), ...args);
    }
  }

  info(message, ...args) {
    if (this.#shouldLog("info")) {
      console.info(this.#formatMessage(message), ...args);
    }
  }

  warn(message, ...args) {
    if (this.#shouldLog("warn")) {
      console.warn(this.#formatMessage(message), ...args);
    }
  }

  error(message, ...args) {
    if (this.#shouldLog("error")) {
      console.error(this.#formatMessage(message), ...args);
    }
  }

  /**
   * Create a child logger with a different prefix
   * @param {string} prefix
   * @returns {Logger}
   */
  createChild(prefix) {
    const childPrefix = this.#prefix ? `${this.#prefix}:${prefix}` : prefix;
    const child = new Logger({ level: this.#level, prefix: childPrefix });
    return child;
  }
}

// ============================================================================
// Attached Behaviors
// ============================================================================

/**
 * Base class for attached behaviors
 */
export class Behavior {
  /** @type {FrameworkElement|null} */
  #associatedObject = null;

  /** @type {boolean} */
  #isAttached = false;

  /**
   * Get the associated object
   * @returns {FrameworkElement|null}
   */
  get associatedObject() {
    return this.#associatedObject;
  }

  /**
   * Check if behavior is attached
   * @returns {boolean}
   */
  get isAttached() {
    return this.#isAttached;
  }

  /**
   * Attach the behavior to an element
   * @param {FrameworkElement} element
   */
  attach(element) {
    if (this.#isAttached) {
      throw new Error("Behavior is already attached");
    }
    this.#associatedObject = element;
    this.#isAttached = true;
    this.onAttached();
  }

  /**
   * Detach the behavior from the element
   */
  detach() {
    if (!this.#isAttached) return;
    this.onDetaching();
    this.#associatedObject = null;
    this.#isAttached = false;
  }

  /**
   * Called when the behavior is attached
   * Override in subclasses
   */
  onAttached() {}

  /**
   * Called when the behavior is being detached
   * Override in subclasses
   */
  onDetaching() {}
}

/**
 * Behavior that integrates with DOM element
 */
export class DomBehavior extends Behavior {
  /** @type {HTMLElement|null} */
  #domElement = null;

  /**
   * Get the DOM element
   * @returns {HTMLElement|null}
   */
  get domElement() {
    return this.#domElement;
  }

  /**
   * Set the DOM element
   * @param {HTMLElement|null} element
   */
  setDomElement(element) {
    const previous = this.#domElement;
    this.#domElement = element;
    if (this.isAttached) {
      this.onDomElementChanged(previous, element);
    }
  }

  /**
   * Called when DOM element changes
   * @param {HTMLElement|null} oldElement
   * @param {HTMLElement|null} newElement
   */
  onDomElementChanged(oldElement, newElement) {
    void oldElement;
    void newElement;
  }
}

/**
 * Focus management behavior
 */
export class FocusBehavior extends DomBehavior {
  /** @type {boolean} */
  #focusOnAttach = false;

  /** @type {function(FocusEvent): void} */
  #onFocusHandler = null;

  /** @type {function(FocusEvent): void} */
  #onBlurHandler = null;

  /** @type {function(FocusEvent): void} */
  #focusCallback = null;

  /** @type {function(FocusEvent): void} */
  #blurCallback = null;

  /**
   * @param {Object} options
   * @param {boolean} [options.focusOnAttach]
   * @param {function(FocusEvent): void} [options.onFocus]
   * @param {function(FocusEvent): void} [options.onBlur]
   */
  constructor(options = {}) {
    super();
    this.#focusOnAttach = options.focusOnAttach || false;
    this.#focusCallback = options.onFocus || null;
    this.#blurCallback = options.onBlur || null;
  }

  onAttached() {
    this.#onFocusHandler = (e) => this.#handleFocus(e);
    this.#onBlurHandler = (e) => this.#handleBlur(e);
  }

  onDetaching() {
    if (this.domElement) {
      this.domElement.removeEventListener("focus", this.#onFocusHandler);
      this.domElement.removeEventListener("blur", this.#onBlurHandler);
    }
  }

  onDomElementChanged(oldElement, newElement) {
    if (oldElement) {
      oldElement.removeEventListener("focus", this.#onFocusHandler);
      oldElement.removeEventListener("blur", this.#onBlurHandler);
    }
    if (newElement) {
      newElement.addEventListener("focus", this.#onFocusHandler);
      newElement.addEventListener("blur", this.#onBlurHandler);
      if (this.#focusOnAttach) {
        newElement.focus();
      }
    }
  }

  /**
   * Focus the element
   */
  focus() {
    this.domElement?.focus();
  }

  /**
   * Blur the element
   */
  blur() {
    this.domElement?.blur();
  }

  #handleFocus(e) {
    this.#focusCallback?.(e);
  }

  #handleBlur(e) {
    this.#blurCallback?.(e);
  }
}

/**
 * ResizeObserver behavior
 */
export class ResizeObserverBehavior extends DomBehavior {
  /** @type {ResizeObserver|null} */
  #observer = null;

  /** @type {function(ResizeObserverEntry): void} */
  #callback = null;

  /** @type {ResizeObserverOptions} */
  #options = {};

  /**
   * @param {function(ResizeObserverEntry): void} callback
   * @param {ResizeObserverOptions} [options]
   */
  constructor(callback, options = {}) {
    super();
    this.#callback = callback;
    this.#options = options;
  }

  onAttached() {
    this.#observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        this.#callback?.(entry);
      }
    });
  }

  onDetaching() {
    this.#observer?.disconnect();
    this.#observer = null;
  }

  onDomElementChanged(oldElement, newElement) {
    if (oldElement && this.#observer) {
      this.#observer.unobserve(oldElement);
    }
    if (newElement && this.#observer) {
      this.#observer.observe(newElement, this.#options);
    }
  }
}

/**
 * IntersectionObserver behavior for visibility detection
 */
export class IntersectionObserverBehavior extends DomBehavior {
  /** @type {IntersectionObserver|null} */
  #observer = null;

  /** @type {function(IntersectionObserverEntry): void} */
  #callback = null;

  /** @type {IntersectionObserverInit} */
  #options = {};

  /** @type {boolean} */
  #isIntersecting = false;

  /**
   * @param {function(IntersectionObserverEntry): void} callback
   * @param {IntersectionObserverInit} [options]
   */
  constructor(callback, options = {}) {
    super();
    this.#callback = callback;
    this.#options = options;
  }

  /**
   * Check if element is currently intersecting
   * @returns {boolean}
   */
  get isIntersecting() {
    return this.#isIntersecting;
  }

  onAttached() {
    this.#observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        this.#isIntersecting = entry.isIntersecting;
        this.#callback?.(entry);
      }
    }, this.#options);
  }

  onDetaching() {
    this.#observer?.disconnect();
    this.#observer = null;
  }

  onDomElementChanged(oldElement, newElement) {
    if (oldElement && this.#observer) {
      this.#observer.unobserve(oldElement);
    }
    if (newElement && this.#observer) {
      this.#observer.observe(newElement);
    }
  }
}

/**
 * MutationObserver behavior
 */
export class MutationObserverBehavior extends DomBehavior {
  /** @type {MutationObserver|null} */
  #observer = null;

  /** @type {function(MutationRecord[]): void} */
  #callback = null;

  /** @type {MutationObserverInit} */
  #options = {};

  /**
   * @param {function(MutationRecord[]): void} callback
   * @param {MutationObserverInit} [options]
   */
  constructor(callback, options = {}) {
    super();
    this.#callback = callback;
    this.#options = {
      childList: true,
      subtree: false,
      attributes: false,
      ...options,
    };
  }

  onAttached() {
    this.#observer = new MutationObserver((mutations) => {
      this.#callback?.(mutations);
    });
  }

  onDetaching() {
    this.#observer?.disconnect();
    this.#observer = null;
  }

  onDomElementChanged(oldElement, newElement) {
    if (oldElement && this.#observer) {
      this.#observer.disconnect();
    }
    if (newElement && this.#observer) {
      this.#observer.observe(newElement, this.#options);
    }
  }
}

/**
 * Drag and drop behavior
 */
export class DragDropBehavior extends DomBehavior {
  /** @type {boolean} */
  #isDragging = false;

  /** @type {Object} */
  #callbacks = {};

  /** @type {Object} */
  #handlers = {};

  /**
   * @param {Object} callbacks
   * @param {function(DragEvent): void} [callbacks.onDragStart]
   * @param {function(DragEvent): void} [callbacks.onDrag]
   * @param {function(DragEvent): void} [callbacks.onDragEnd]
   * @param {function(DragEvent): void} [callbacks.onDragOver]
   * @param {function(DragEvent): void} [callbacks.onDragEnter]
   * @param {function(DragEvent): void} [callbacks.onDragLeave]
   * @param {function(DragEvent): void} [callbacks.onDrop]
   */
  constructor(callbacks = {}) {
    super();
    this.#callbacks = callbacks;
  }

  get isDragging() {
    return this.#isDragging;
  }

  onAttached() {
    this.#handlers = {
      dragstart: (e) => this.#handleDragStart(e),
      drag: (e) => this.#handleDrag(e),
      dragend: (e) => this.#handleDragEnd(e),
      dragover: (e) => this.#handleDragOver(e),
      dragenter: (e) => this.#handleDragEnter(e),
      dragleave: (e) => this.#handleDragLeave(e),
      drop: (e) => this.#handleDrop(e),
    };
  }

  onDetaching() {
    if (this.domElement) {
      for (const [event, handler] of Object.entries(this.#handlers)) {
        this.domElement.removeEventListener(event, handler);
      }
    }
  }

  onDomElementChanged(oldElement, newElement) {
    if (oldElement) {
      for (const [event, handler] of Object.entries(this.#handlers)) {
        oldElement.removeEventListener(event, handler);
      }
    }
    if (newElement) {
      for (const [event, handler] of Object.entries(this.#handlers)) {
        newElement.addEventListener(event, handler);
      }
    }
  }

  /**
   * Enable dragging on the element
   * @param {boolean} enabled
   */
  setDraggable(enabled) {
    if (this.domElement) {
      this.domElement.draggable = enabled;
    }
  }

  #handleDragStart(e) {
    this.#isDragging = true;
    this.#callbacks.onDragStart?.(e);
  }

  #handleDrag(e) {
    this.#callbacks.onDrag?.(e);
  }

  #handleDragEnd(e) {
    this.#isDragging = false;
    this.#callbacks.onDragEnd?.(e);
  }

  #handleDragOver(e) {
    e.preventDefault();
    this.#callbacks.onDragOver?.(e);
  }

  #handleDragEnter(e) {
    this.#callbacks.onDragEnter?.(e);
  }

  #handleDragLeave(e) {
    this.#callbacks.onDragLeave?.(e);
  }

  #handleDrop(e) {
    e.preventDefault();
    this.#callbacks.onDrop?.(e);
  }
}

/**
 * Clipboard behavior
 */
export class ClipboardBehavior extends Behavior {
  /**
   * Copy text to clipboard
   * @param {string} text
   * @returns {Promise<void>}
   */
  async copyText(text) {
    await navigator.clipboard.writeText(text);
  }

  /**
   * Read text from clipboard
   * @returns {Promise<string>}
   */
  async readText() {
    return navigator.clipboard.readText();
  }

  /**
   * Copy data to clipboard
   * @param {ClipboardItem[]} items
   * @returns {Promise<void>}
   */
  async write(items) {
    await navigator.clipboard.write(items);
  }

  /**
   * Read data from clipboard
   * @returns {Promise<ClipboardItem[]>}
   */
  async read() {
    return navigator.clipboard.read();
  }
}

/**
 * Manages attached behaviors for elements
 */
export class BehaviorCollection {
  /** @type {FrameworkElement} */
  #owner;

  /** @type {Behavior[]} */
  #behaviors = [];

  /**
   * @param {FrameworkElement} owner
   */
  constructor(owner) {
    this.#owner = owner;
  }

  /**
   * Add a behavior
   * @param {Behavior} behavior
   */
  add(behavior) {
    this.#behaviors.push(behavior);
    behavior.attach(this.#owner);
  }

  /**
   * Remove a behavior
   * @param {Behavior} behavior
   * @returns {boolean}
   */
  remove(behavior) {
    const index = this.#behaviors.indexOf(behavior);
    if (index === -1) return false;
    behavior.detach();
    this.#behaviors.splice(index, 1);
    return true;
  }

  /**
   * Get behavior by type
   * @template {Behavior} T
   * @param {new (...args: any[]) => T} type
   * @returns {T|null}
   */
  get(type) {
    return this.#behaviors.find(b => b instanceof type) || null;
  }

  /**
   * Get all behaviors
   * @returns {Behavior[]}
   */
  getAll() {
    return [...this.#behaviors];
  }

  /**
   * Clear all behaviors
   */
  clear() {
    for (const behavior of this.#behaviors) {
      behavior.detach();
    }
    this.#behaviors = [];
  }

  /**
   * Update DOM element for all DOM behaviors
   * @param {HTMLElement|null} element
   */
  updateDomElement(element) {
    for (const behavior of this.#behaviors) {
      if (behavior instanceof DomBehavior) {
        behavior.setDomElement(element);
      }
    }
  }
}

// Attached property for behaviors
export const BehaviorsProperty = DependencyProperty.registerAttached(
  "Behaviors",
  Behavior,
  { defaultValue: null }
);

/**
 * Get behaviors collection for an element
 * @param {FrameworkElement} element
 * @returns {BehaviorCollection}
 */
export function getBehaviors(element) {
  let behaviors = element.getValue(BehaviorsProperty);
  if (!behaviors) {
    behaviors = new BehaviorCollection(element);
    element.setValue(BehaviorsProperty, behaviors);
  }
  return behaviors;
}

// ============================================================================
// Web Component Adapter
// ============================================================================

/**
 * Wraps a Web Component (custom element) as a XAML control
 */
export class WebComponentAdapter extends Control {
  /** @type {string} */
  #tagName;

  /** @type {HTMLElement|null} */
  #customElement = null;

  /** @type {Map<string, string>} */
  #attributeMap = new Map();

  /** @type {Map<string, string>} */
  #eventMap = new Map();

  /** @type {Map<string, Function>} */
  #eventHandlers = new Map();

  /** @type {ShadowRoot|null} */
  #shadowRoot = null;

  // Dependency Properties
  static TagNameProperty = DependencyProperty.register("TagName", WebComponentAdapter, {
    defaultValue: null,
    propertyChanged: (obj, args) => {
      if (obj instanceof WebComponentAdapter) {
        obj.#onTagNameChanged(args.newValue);
      }
    },
  });

  static AttributesProperty = DependencyProperty.register("Attributes", WebComponentAdapter, {
    defaultValue: {},
    propertyChanged: (obj, args) => {
      if (obj instanceof WebComponentAdapter) {
        obj.#syncAttributes(args.newValue);
      }
    },
  });

  /**
   * @param {string} tagName - The custom element tag name
   * @param {Object} [options]
   * @param {Object} [options.attributeMap] - Map XAML properties to custom element attributes
   * @param {Object} [options.eventMap] - Map XAML events to custom element events
   */
  constructor(tagName, options = {}) {
    super();
    this.#tagName = tagName;
    
    if (options.attributeMap) {
      for (const [xaml, attr] of Object.entries(options.attributeMap)) {
        this.#attributeMap.set(xaml, attr);
      }
    }
    
    if (options.eventMap) {
      for (const [xaml, evt] of Object.entries(options.eventMap)) {
        this.#eventMap.set(xaml, evt);
      }
    }
  }

  get tagName() {
    return this.#tagName;
  }

  get customElement() {
    return this.#customElement;
  }

  /**
   * Create the custom element instance
   * @param {HTMLElement} hostElement
   * @returns {HTMLElement}
   */
  createElement(hostElement) {
    // Create shadow root for isolation
    this.#shadowRoot = hostElement.attachShadow({ mode: "open" });
    
    // Create the custom element
    this.#customElement = document.createElement(this.#tagName);
    this.#shadowRoot.appendChild(this.#customElement);
    
    // Set up event forwarding
    this.#setupEventForwarding();
    
    // Sync initial attributes
    this.#syncAttributes(this.getValue(WebComponentAdapter.AttributesProperty));
    
    return this.#customElement;
  }

  /**
   * Set an attribute on the custom element
   * @param {string} name
   * @param {*} value
   */
  setAttribute(name, value) {
    const attrName = this.#attributeMap.get(name) || name;
    if (this.#customElement) {
      if (value === null || value === undefined) {
        this.#customElement.removeAttribute(attrName);
      } else {
        this.#customElement.setAttribute(attrName, String(value));
      }
    }
  }

  /**
   * Get an attribute from the custom element
   * @param {string} name
   * @returns {string|null}
   */
  getAttribute(name) {
    const attrName = this.#attributeMap.get(name) || name;
    return this.#customElement?.getAttribute(attrName) || null;
  }

  /**
   * Set a property on the custom element
   * @param {string} name
   * @param {*} value
   */
  setProperty(name, value) {
    if (this.#customElement) {
      this.#customElement[name] = value;
    }
  }

  /**
   * Get a property from the custom element
   * @param {string} name
   * @returns {*}
   */
  getProperty(name) {
    return this.#customElement?.[name];
  }

  /**
   * Add an event listener to the custom element
   * @param {string} xamlEvent
   * @param {Function} handler
   */
  addEventHandler(xamlEvent, handler) {
    const eventName = this.#eventMap.get(xamlEvent) || xamlEvent;
    if (this.#customElement) {
      this.#customElement.addEventListener(eventName, handler);
    }
    this.#eventHandlers.set(xamlEvent, handler);
  }

  /**
   * Remove an event listener from the custom element
   * @param {string} xamlEvent
   */
  removeEventHandler(xamlEvent) {
    const eventName = this.#eventMap.get(xamlEvent) || xamlEvent;
    const handler = this.#eventHandlers.get(xamlEvent);
    if (this.#customElement && handler) {
      this.#customElement.removeEventListener(eventName, handler);
    }
    this.#eventHandlers.delete(xamlEvent);
  }

  /**
   * Invoke a method on the custom element
   * @param {string} methodName
   * @param {...*} args
   * @returns {*}
   */
  invokeMethod(methodName, ...args) {
    if (this.#customElement && typeof this.#customElement[methodName] === "function") {
      return this.#customElement[methodName](...args);
    }
    return undefined;
  }

  /**
   * Destroy the custom element
   */
  destroy() {
    // Remove all event handlers
    for (const [xamlEvent] of this.#eventHandlers) {
      this.removeEventHandler(xamlEvent);
    }
    
    if (this.#customElement) {
      this.#customElement.remove();
      this.#customElement = null;
    }
    
    this.#shadowRoot = null;
  }

  #onTagNameChanged(newTagName) {
    this.#tagName = newTagName;
    // Re-create element if already mounted
    // This would be handled by the reconciler
  }

  #syncAttributes(attributes) {
    if (!this.#customElement || !attributes) return;
    
    for (const [name, value] of Object.entries(attributes)) {
      this.setAttribute(name, value);
    }
  }

  #setupEventForwarding() {
    // Forward common events from custom element to XAML routed events
    if (!this.#customElement) return;

    const forwardEvent = (domEvent, routedEventName) => {
      this.#customElement.addEventListener(domEvent, (e) => {
        this.raiseEvent(routedEventName, { originalEvent: e });
      });
    };

    forwardEvent("click", "Click");
    forwardEvent("input", "Input");
    forwardEvent("change", "Change");
  }
}

/**
 * Factory for creating WebComponentAdapter instances
 */
export class WebComponentAdapterFactory {
  /** @type {Map<string, { attributeMap: Object, eventMap: Object, propertyMap: Object }>} */
  #registrations = new Map();

  /**
   * Register a web component for use in XAML
   * @param {string} tagName - Custom element tag name
   * @param {string} xamlName - Name to use in XAML
   * @param {Object} [options]
   * @param {Object} [options.attributeMap]
   * @param {Object} [options.eventMap]
   * @param {Object} [options.propertyMap]
   */
  register(tagName, xamlName, options = {}) {
    this.#registrations.set(xamlName, {
      tagName,
      attributeMap: options.attributeMap || {},
      eventMap: options.eventMap || {},
      propertyMap: options.propertyMap || {},
    });
  }

  /**
   * Create an adapter instance
   * @param {string} xamlName
   * @returns {WebComponentAdapter|null}
   */
  create(xamlName) {
    const reg = this.#registrations.get(xamlName);
    if (!reg) return null;

    return new WebComponentAdapter(reg.tagName, {
      attributeMap: reg.attributeMap,
      eventMap: reg.eventMap,
    });
  }

  /**
   * Check if a name is registered
   * @param {string} xamlName
   * @returns {boolean}
   */
  isRegistered(xamlName) {
    return this.#registrations.has(xamlName);
  }
}

export const webComponentAdapterFactory = new WebComponentAdapterFactory();

// ============================================================================
// Framework Adapter (React/Vue)
// ============================================================================

/**
 * Base class for framework adapters (React, Vue, etc.)
 */
export class FrameworkAdapter extends ContentControl {
  /** @type {HTMLElement|null} */
  #mountPoint = null;

  /** @type {*} */
  #frameworkRoot = null;

  /** @type {string} */
  #framework;

  // Dependency Properties
  static ComponentProperty = DependencyProperty.register("Component", FrameworkAdapter, {
    defaultValue: null,
    propertyChanged: (obj, args) => {
      if (obj instanceof FrameworkAdapter) {
        obj.#onComponentChanged(args.oldValue, args.newValue);
      }
    },
  });

  static PropsProperty = DependencyProperty.register("Props", FrameworkAdapter, {
    defaultValue: {},
    propertyChanged: (obj, args) => {
      if (obj instanceof FrameworkAdapter) {
        obj.#onPropsChanged(args.newValue);
      }
    },
  });

  /**
   * @param {string} framework - "react" or "vue"
   */
  constructor(framework) {
    super();
    this.#framework = framework;
  }

  get component() {
    return this.getValue(FrameworkAdapter.ComponentProperty);
  }
  set component(v) {
    this.setValue(FrameworkAdapter.ComponentProperty, v);
  }

  get props() {
    return this.getValue(FrameworkAdapter.PropsProperty);
  }
  set props(v) {
    this.setValue(FrameworkAdapter.PropsProperty, v);
  }

  get mountPoint() {
    return this.#mountPoint;
  }

  get frameworkRoot() {
    return this.#frameworkRoot;
  }

  /**
   * Initialize the mount point
   * @param {HTMLElement} hostElement
   */
  initialize(hostElement) {
    this.#mountPoint = document.createElement("div");
    this.#mountPoint.style.display = "contents";
    hostElement.appendChild(this.#mountPoint);
  }

  /**
   * Mount the framework component
   * Override in subclasses
   * @param {*} component
   * @param {Object} props
   */
  mount(component, props) {
    void component;
    void props;
    throw new Error("mount() must be implemented in subclass");
  }

  /**
   * Update props on the mounted component
   * Override in subclasses
   * @param {Object} props
   */
  updateProps(props) {
    void props;
    throw new Error("updateProps() must be implemented in subclass");
  }

  /**
   * Unmount the framework component
   * Override in subclasses
   */
  unmount() {
    throw new Error("unmount() must be implemented in subclass");
  }

  /**
   * Destroy the adapter
   */
  destroy() {
    this.unmount();
    if (this.#mountPoint) {
      this.#mountPoint.remove();
      this.#mountPoint = null;
    }
  }

  #onComponentChanged(oldComponent, newComponent) {
    if (oldComponent) {
      this.unmount();
    }
    if (newComponent && this.#mountPoint) {
      this.mount(newComponent, this.props);
    }
  }

  #onPropsChanged(newProps) {
    if (this.#frameworkRoot) {
      this.updateProps(newProps);
    }
  }

  /**
   * Set the framework root
   * @protected
   * @param {*} root
   */
  _setFrameworkRoot(root) {
    this.#frameworkRoot = root;
  }
}

/**
 * React adapter for hosting React components in XAML
 */
export class ReactAdapter extends FrameworkAdapter {
  /** @type {Object|null} */
  #react = null;

  /** @type {Object|null} */
  #reactDom = null;

  constructor() {
    super("react");
  }

  /**
   * Configure the React adapter with React and ReactDOM
   * @param {Object} react - React module
   * @param {Object} reactDom - ReactDOM module (or react-dom/client)
   */
  configure(react, reactDom) {
    this.#react = react;
    this.#reactDom = reactDom;
  }

  mount(component, props) {
    if (!this.#react || !this.#reactDom || !this.mountPoint) {
      console.error("ReactAdapter: React/ReactDOM not configured or no mount point");
      return;
    }

    // React 18+ createRoot API
    if (this.#reactDom.createRoot) {
      const root = this.#reactDom.createRoot(this.mountPoint);
      root.render(this.#react.createElement(component, props));
      this._setFrameworkRoot(root);
    } else {
      // React 17 and below
      this.#reactDom.render(
        this.#react.createElement(component, props),
        this.mountPoint
      );
      this._setFrameworkRoot(this.mountPoint);
    }
  }

  updateProps(props) {
    // Re-render with new props
    const component = this.component;
    if (component && this.frameworkRoot && this.#react) {
      if (this.frameworkRoot.render) {
        // React 18+
        this.frameworkRoot.render(this.#react.createElement(component, props));
      } else if (this.#reactDom) {
        // React 17
        this.#reactDom.render(
          this.#react.createElement(component, props),
          this.mountPoint
        );
      }
    }
  }

  unmount() {
    if (this.frameworkRoot) {
      if (this.frameworkRoot.unmount) {
        // React 18+
        this.frameworkRoot.unmount();
      } else if (this.#reactDom && this.mountPoint) {
        // React 17
        this.#reactDom.unmountComponentAtNode(this.mountPoint);
      }
      this._setFrameworkRoot(null);
    }
  }
}

/**
 * Vue adapter for hosting Vue components in XAML
 */
export class VueAdapter extends FrameworkAdapter {
  /** @type {Object|null} */
  #vue = null;

  constructor() {
    super("vue");
  }

  /**
   * Configure the Vue adapter with Vue
   * @param {Object} vue - Vue module
   */
  configure(vue) {
    this.#vue = vue;
  }

  mount(component, props) {
    if (!this.#vue || !this.mountPoint) {
      console.error("VueAdapter: Vue not configured or no mount point");
      return;
    }

    // Vue 3 createApp API
    if (this.#vue.createApp) {
      const app = this.#vue.createApp(component, props);
      app.mount(this.mountPoint);
      this._setFrameworkRoot(app);
    } else {
      // Vue 2
      const Vue = this.#vue;
      const vm = new Vue({
        render: h => h(component, { props }),
      }).$mount(this.mountPoint);
      this._setFrameworkRoot(vm);
    }
  }

  updateProps(props) {
    // In Vue, props are typically reactive
    // For Vue 3, we might need to recreate the app
    if (this.frameworkRoot && this.component) {
      this.unmount();
      this.mount(this.component, props);
    }
  }

  unmount() {
    if (this.frameworkRoot) {
      if (this.frameworkRoot.unmount) {
        // Vue 3
        this.frameworkRoot.unmount();
      } else if (this.frameworkRoot.$destroy) {
        // Vue 2
        this.frameworkRoot.$destroy();
      }
      this._setFrameworkRoot(null);
    }
  }
}

// ============================================================================
// Service Registration Helpers
// ============================================================================

/**
 * Register default services
 * @param {ServiceLocator} locator
 * @param {Object} [options]
 */
export function registerDefaultServices(locator = serviceLocator, options = {}) {
  // HTTP Client
  locator.registerFactory(ServiceKeys.HttpClient, () => {
    return new HttpClient(options.httpClient || {});
  });

  // Storage
  locator.registerFactory(ServiceKeys.Storage, () => {
    return new StorageService(
      options.storageType || "local",
      options.storagePrefix || ""
    );
  });

  // Logger
  locator.registerFactory(ServiceKeys.Logger, () => {
    return new Logger(options.logger || {});
  });

  // Event Bus
  locator.registerInstance(ServiceKeys.EventBus, new EventBus());
}

/**
 * Get a service from the global service locator
 * @template T
 * @param {string|symbol} key
 * @returns {T|null}
 */
export function getService(key) {
  return serviceLocator.get(key);
}

// ============================================================================
// DataContext Service Integration
// ============================================================================

/**
 * Mixin to add service locator support to a view model
 * @param {Object} viewModel
 * @param {ServiceLocator} [locator]
 * @returns {Object}
 */
export function withServices(viewModel, locator = serviceLocator) {
  return {
    ...viewModel,
    $services: locator,
    $getService(key) {
      return locator.get(key);
    },
    $http: locator.get(ServiceKeys.HttpClient),
    $storage: locator.get(ServiceKeys.Storage),
    $logger: locator.get(ServiceKeys.Logger),
    $eventBus: locator.get(ServiceKeys.EventBus),
  };
}

/**
 * Create a view model with service injection
 * @param {function(Object): Object} factory - Factory function receiving services
 * @param {ServiceLocator} [locator]
 * @returns {Object}
 */
export function createViewModel(factory, locator = serviceLocator) {
  const services = {
    http: locator.get(ServiceKeys.HttpClient),
    storage: locator.get(ServiceKeys.Storage),
    logger: locator.get(ServiceKeys.Logger),
    eventBus: locator.get(ServiceKeys.EventBus),
    getService: (key) => locator.get(key),
  };
  
  return factory(services);
}
