/**
 * @fileoverview Hosting, Routing, and Lazy Loading for JsXaml
 * 
 * Provides:
 * - Mount API with hydration support
 * - Static prerender pipeline
 * - Router with history integration
 * - Lazy loading of components/namespaces
 * - Asset pipeline utilities
 */

// ============================================================================
// Visual Tree Helpers (internal)
// ============================================================================

/**
 * Helper functions for visual tree traversal
 * @internal
 */
const VisualTreeHelper = {
  /**
   * Get children of an element
   * @param {Object} element
   * @returns {Object[]}
   */
  getChildren(element) {
    if (!element) return [];
    // Try common child collection patterns
    if (element.visualChildren) return element.visualChildren;
    if (element.children) return Array.isArray(element.children) ? element.children : [];
    if (element._children) return Array.isArray(element._children) ? element._children : [];
    return [];
  },

  /**
   * Add a child to an element
   * @param {Object} parent
   * @param {Object} child
   */
  addChild(parent, child) {
    if (!parent || !child) return;
    if (typeof parent.addVisualChild === 'function') {
      parent.addVisualChild(child);
    } else if (parent.children && Array.isArray(parent.children)) {
      parent.children.push(child);
    } else if (parent._children && Array.isArray(parent._children)) {
      parent._children.push(child);
    }
  },

  /**
   * Remove a child from an element
   * @param {Object} parent
   * @param {Object} child
   */
  removeChild(parent, child) {
    if (!parent || !child) return;
    if (typeof parent.removeVisualChild === 'function') {
      parent.removeVisualChild(child);
    } else if (parent.children && Array.isArray(parent.children)) {
      const index = parent.children.indexOf(child);
      if (index > -1) parent.children.splice(index, 1);
    } else if (parent._children && Array.isArray(parent._children)) {
      const index = parent._children.indexOf(child);
      if (index > -1) parent._children.splice(index, 1);
    }
  }
};

// ============================================================================
// Mount Options
// ============================================================================

/**
 * @typedef {Object} MountOptions
 * @property {boolean} [hydrate=false] - Whether to hydrate existing DOM
 * @property {Object} [dataContext] - Initial data context
 * @property {Object} [resources] - Initial resources
 * @property {Function} [onMounted] - Callback when mounted
 * @property {Function} [onError] - Error handler
 * @property {boolean} [useShadowRoot=false] - Whether to use shadow DOM
 */

/**
 * Hydration mode enumeration
 */
export const HydrationMode = Object.freeze({
  /** No hydration, create fresh DOM */
  None: 'none',
  /** Full hydration, reuse all DOM nodes */
  Full: 'full',
  /** Partial hydration, only hydrate marked regions */
  Partial: 'partial'
});

// ============================================================================
// Mount Context
// ============================================================================

/**
 * Context for a mounted application
 */
export class MountContext {
  /**
   * @param {Element} container - DOM container
   * @param {DependencyObject} root - Root element
   * @param {MountOptions} options - Mount options
   */
  constructor(container, root, options = {}) {
    /** @type {Element} */
    this.container = container;
    
    /** @type {DependencyObject} */
    this.root = root;
    
    /** @type {MountOptions} */
    this.options = options;
    
    /** @type {boolean} */
    this._mounted = false;
    
    /** @type {Map<string, any>} */
    this._services = new Map();
    
    /** @type {Function[]} */
    this._cleanupHandlers = [];
    
    /** @type {Router|null} */
    this._router = null;
  }

  /**
   * Whether the context is currently mounted
   * @type {boolean}
   */
  get isMounted() {
    return this._mounted;
  }

  /**
   * Register a service
   * @param {string} name - Service name
   * @param {any} service - Service instance
   * @returns {MountContext}
   */
  registerService(name, service) {
    this._services.set(name, service);
    return this;
  }

  /**
   * Get a registered service
   * @param {string} name - Service name
   * @returns {any}
   */
  getService(name) {
    return this._services.get(name) ?? null;
  }

  /**
   * Add cleanup handler
   * @param {Function} handler - Cleanup function
   * @returns {MountContext}
   */
  onCleanup(handler) {
    this._cleanupHandlers.push(handler);
    return this;
  }

  /**
   * Set the router for this context
   * @param {Router} router - Router instance
   * @returns {MountContext}
   */
  setRouter(router) {
    this._router = router;
    return this;
  }

  /**
   * Get the router
   * @returns {Router|null}
   */
  get router() {
    return this._router;
  }

  /**
   * Unmount and cleanup
   */
  unmount() {
    if (!this._mounted) return;
    
    // Run cleanup handlers
    for (const handler of this._cleanupHandlers) {
      try {
        handler();
      } catch (e) {
        console.error('Cleanup error:', e);
      }
    }
    
    // Clear router
    if (this._router) {
      this._router.dispose();
      this._router = null;
    }
    
    // Clear container
    if (this.container) {
      this.container.innerHTML = '';
    }
    
    this._mounted = false;
    this._services.clear();
    this._cleanupHandlers = [];
  }
}

// ============================================================================
// Hydration Engine
// ============================================================================

/**
 * Hydration utilities for reusing prerendered DOM
 */
export class HydrationEngine {
  /**
   * Data attribute name for hydration IDs
   */
  static DATA_ID_ATTR = 'data-jsxaml-id';

  /**
   * Data attribute for component type
   */
  static DATA_TYPE_ATTR = 'data-jsxaml-type';

  /**
   * Data attribute for hydration state
   */
  static DATA_STATE_ATTR = 'data-jsxaml-state';

  /**
   * Generate a unique hydration ID
   * @returns {string}
   */
  static generateId() {
    return `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }

  /**
   * Mark a DOM element for hydration
   * @param {Element} element - DOM element
   * @param {string} id - Hydration ID
   * @param {string} [type] - Component type name
   */
  static markForHydration(element, id, type) {
    element.setAttribute(HydrationEngine.DATA_ID_ATTR, id);
    if (type) {
      element.setAttribute(HydrationEngine.DATA_TYPE_ATTR, type);
    }
  }

  /**
   * Find element by hydration ID
   * @param {Element} container - Container to search
   * @param {string} id - Hydration ID
   * @returns {Element|null}
   */
  static findById(container, id) {
    return container.querySelector(`[${HydrationEngine.DATA_ID_ATTR}="${id}"]`);
  }

  /**
   * Get all hydration markers in container
   * @param {Element} container - Container to search
   * @returns {Element[]}
   */
  static getAllMarkers(container) {
    return Array.from(container.querySelectorAll(`[${HydrationEngine.DATA_ID_ATTR}]`));
  }

  /**
   * Extract hydration data from element
   * @param {Element} element - DOM element
   * @returns {{id: string, type: string|null, state: string|null}|null}
   */
  static extractData(element) {
    const id = element.getAttribute(HydrationEngine.DATA_ID_ATTR);
    if (!id) return null;
    
    return {
      id,
      type: element.getAttribute(HydrationEngine.DATA_TYPE_ATTR),
      state: element.getAttribute(HydrationEngine.DATA_STATE_ATTR)
    };
  }

  /**
   * Hydrate a component tree from existing DOM
   * @param {Element} container - DOM container
   * @param {DependencyObject} root - Root component
   * @param {Object} [options] - Hydration options
   * @returns {boolean} - Whether hydration succeeded
   */
  static hydrate(container, root, options = {}) {
    const markers = HydrationEngine.getAllMarkers(container);
    
    if (markers.length === 0) {
      // No markers, need fresh render
      return false;
    }

    const visited = new Set();
    
    // Walk component tree and match with DOM
    const walk = (component, parent) => {
      if (!component) return true;
      
      // Find matching DOM element
      const hydrationId = component._hydrationId;
      if (hydrationId) {
        const domElement = HydrationEngine.findById(container, hydrationId);
        if (domElement) {
          // Attach component to existing DOM
          component._domElement = domElement;
          visited.add(hydrationId);
          
          // Mark as hydrated
          domElement.setAttribute(HydrationEngine.DATA_STATE_ATTR, 'hydrated');
        }
      }
      
      // Process children
      const children = VisualTreeHelper.getChildren(component);
      for (const child of children) {
        if (!walk(child, component)) {
          return false;
        }
      }
      
      return true;
    };

    const success = walk(root, null);
    
    // Remove unvisited markers (stale DOM)
    if (options.removeStale !== false) {
      for (const marker of markers) {
        const data = HydrationEngine.extractData(marker);
        if (data && !visited.has(data.id)) {
          marker.remove();
        }
      }
    }

    return success;
  }

  /**
   * Check if container has hydration markers
   * @param {Element} container - Container to check
   * @returns {boolean}
   */
  static canHydrate(container) {
    return container.querySelector(`[${HydrationEngine.DATA_ID_ATTR}]`) !== null;
  }
}

// ============================================================================
// Prerender Engine
// ============================================================================

/**
 * Static prerendering for SSR/SSG scenarios
 */
export class PrerenderEngine {
  constructor() {
    /** @type {Map<string, string>} */
    this._cache = new Map();
    
    /** @type {Set<string>} */
    this._pendingAssets = new Set();
  }

  /**
   * Prerender a component to HTML string
   * @param {DependencyObject} component - Component to render
   * @param {Object} [options] - Render options
   * @returns {string} - HTML string
   */
  render(component, options = {}) {
    const html = [];
    const idCounter = { value: 0 };
    
    this._renderNode(component, html, idCounter, options);
    
    return html.join('');
  }

  /**
   * Render a node to HTML
   * @private
   */
  _renderNode(node, html, idCounter, options) {
    if (!node) return;

    const hydrationId = `p${idCounter.value++}`;
    node._hydrationId = hydrationId;
    
    const typeName = node.constructor.name;
    const tagName = this._getTagName(node);
    
    // Open tag with hydration markers
    html.push(`<${tagName}`);
    html.push(` ${HydrationEngine.DATA_ID_ATTR}="${hydrationId}"`);
    html.push(` ${HydrationEngine.DATA_TYPE_ATTR}="${typeName}"`);
    
    // Add attributes
    const attrs = this._getAttributes(node);
    for (const [name, value] of Object.entries(attrs)) {
      if (value != null) {
        html.push(` ${name}="${this._escapeAttr(value)}"`);
      }
    }
    
    html.push('>');
    
    // Content
    const content = this._getContent(node);
    if (content) {
      html.push(this._escapeHtml(content));
    }
    
    // Children
    const children = VisualTreeHelper.getChildren(node);
    for (const child of children) {
      this._renderNode(child, html, idCounter, options);
    }
    
    // Close tag (if not void)
    if (!this._isVoidTag(tagName)) {
      html.push(`</${tagName}>`);
    }
  }

  /**
   * Get HTML tag name for component
   * @private
   */
  _getTagName(node) {
    // Map component types to HTML tags
    const typeMap = {
      'Button': 'button',
      'TextBlock': 'span',
      'TextBox': 'input',
      'Border': 'div',
      'StackPanel': 'div',
      'Grid': 'div',
      'Canvas': 'div',
      'Image': 'img',
      'ContentControl': 'div',
      'ItemsControl': 'div',
      'ListBox': 'div',
      'ComboBox': 'select'
    };
    
    return typeMap[node.constructor.name] || 'div';
  }

  /**
   * Get HTML attributes for component
   * @private
   */
  _getAttributes(node) {
    const attrs = {};
    
    // Add class based on type
    attrs.class = `jsxaml-${node.constructor.name.toLowerCase()}`;
    
    // Add style from inline properties
    const style = this._buildStyle(node);
    if (style) {
      attrs.style = style;
    }
    
    // Add name if present
    if (node._name) {
      attrs['data-name'] = node._name;
    }
    
    return attrs;
  }

  /**
   * Build inline style string
   * @private
   */
  _buildStyle(node) {
    const styles = [];
    
    if (node.width != null && node.width !== 'Auto') {
      styles.push(`width: ${typeof node.width === 'number' ? node.width + 'px' : node.width}`);
    }
    if (node.height != null && node.height !== 'Auto') {
      styles.push(`height: ${typeof node.height === 'number' ? node.height + 'px' : node.height}`);
    }
    if (node.background) {
      styles.push(`background: ${node.background}`);
    }
    if (node.opacity != null && node.opacity !== 1) {
      styles.push(`opacity: ${node.opacity}`);
    }
    
    return styles.join('; ');
  }

  /**
   * Get text content for component
   * @private
   */
  _getContent(node) {
    // TextBlock, Run, etc.
    if (node.text != null) return node.text;
    if (node.content != null && typeof node.content === 'string') return node.content;
    return null;
  }

  /**
   * Check if tag is void (self-closing)
   * @private
   */
  _isVoidTag(tagName) {
    return ['img', 'input', 'br', 'hr', 'meta', 'link'].includes(tagName);
  }

  /**
   * Escape HTML entities
   * @private
   */
  _escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /**
   * Escape attribute value
   * @private
   */
  _escapeAttr(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Generate full HTML document
   * @param {DependencyObject} component - Root component
   * @param {Object} options - Document options
   * @returns {string}
   */
  renderDocument(component, options = {}) {
    const {
      title = 'JsXaml App',
      scripts = [],
      styles = [],
      meta = {},
      bodyClass = ''
    } = options;

    const content = this.render(component);
    
    const metaTags = Object.entries(meta)
      .map(([name, content]) => `<meta name="${name}" content="${this._escapeAttr(content)}">`)
      .join('\n    ');
    
    const styleTags = styles
      .map(href => `<link rel="stylesheet" href="${href}">`)
      .join('\n    ');
    
    const scriptTags = scripts
      .map(src => `<script src="${src}" defer></script>`)
      .join('\n    ');

    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    ${metaTags}
    <title>${this._escapeHtml(title)}</title>
    ${styleTags}
  </head>
  <body class="${bodyClass}">
    <div id="app">${content}</div>
    ${scriptTags}
  </body>
</html>`;
  }
}

// ============================================================================
// Router
// ============================================================================

/**
 * Route definition
 * @typedef {Object} RouteDefinition
 * @property {string} path - Route path pattern
 * @property {string} [name] - Route name
 * @property {Function|Promise} component - Component or lazy loader
 * @property {RouteDefinition[]} [children] - Child routes
 * @property {Object} [meta] - Route metadata
 * @property {Function} [beforeEnter] - Guard before entering
 * @property {string} [redirect] - Redirect path
 */

/**
 * Route match result
 */
export class RouteMatch {
  /**
   * @param {RouteDefinition} route - Matched route
   * @param {Object} params - Route parameters
   * @param {Object} query - Query parameters
   * @param {string} path - Matched path
   */
  constructor(route, params, query, path) {
    /** @type {RouteDefinition} */
    this.route = route;
    
    /** @type {Object} */
    this.params = params;
    
    /** @type {Object} */
    this.query = query;
    
    /** @type {string} */
    this.path = path;
    
    /** @type {string} */
    this.fullPath = path + (Object.keys(query).length > 0 
      ? '?' + new URLSearchParams(query).toString() 
      : '');
  }

  /**
   * Get route name
   * @type {string|null}
   */
  get name() {
    return this.route.name ?? null;
  }

  /**
   * Get route meta
   * @type {Object}
   */
  get meta() {
    return this.route.meta ?? {};
  }
}

/**
 * Navigation guard result
 */
export const NavigationResult = Object.freeze({
  /** Allow navigation */
  Allow: 'allow',
  /** Cancel navigation */
  Cancel: 'cancel',
  /** Redirect to another route */
  Redirect: 'redirect'
});

/**
 * Router for SPA navigation
 */
export class Router {
  /**
   * @param {RouteDefinition[]} routes - Route definitions
   * @param {Object} [options] - Router options
   */
  constructor(routes = [], options = {}) {
    /** @type {RouteDefinition[]} */
    this._routes = routes;
    
    /** @type {Object} */
    this._options = {
      mode: options.mode ?? 'history', // 'history' | 'hash'
      base: options.base ?? '/',
      ...options
    };
    
    /** @type {RouteMatch|null} */
    this._currentRoute = null;
    
    /** @type {RouteMatch|null} */
    this._previousRoute = null;
    
    /** @type {Function[]} */
    this._beforeEachGuards = [];
    
    /** @type {Function[]} */
    this._afterEachHooks = [];
    
    /** @type {Function[]} */
    this._errorHandlers = [];
    
    /** @type {Function[]} */
    this._listeners = [];
    
    /** @type {Map<string, RouteDefinition>} */
    this._namedRoutes = new Map();
    
    /** @type {boolean} */
    this._initialized = false;
    
    // Build named routes map
    this._buildNamedRoutes(routes);
    
    // Bind popstate handler
    this._onPopState = this._onPopState.bind(this);
  }

  /**
   * Build named routes map
   * @private
   */
  _buildNamedRoutes(routes, prefix = '') {
    for (const route of routes) {
      const fullPath = prefix + route.path;
      if (route.name) {
        this._namedRoutes.set(route.name, { ...route, path: fullPath });
      }
      if (route.children) {
        this._buildNamedRoutes(route.children, fullPath);
      }
    }
  }

  /**
   * Current route match
   * @type {RouteMatch|null}
   */
  get currentRoute() {
    return this._currentRoute;
  }

  /**
   * Previous route match
   * @type {RouteMatch|null}
   */
  get previousRoute() {
    return this._previousRoute;
  }

  /**
   * Initialize router and start listening
   * @returns {Router}
   */
  init() {
    if (this._initialized) return this;
    
    if (typeof window !== 'undefined') {
      window.addEventListener('popstate', this._onPopState);
      
      // Handle initial route
      const path = this._getCurrentPath();
      this._handleNavigation(path, false);
    }
    
    this._initialized = true;
    return this;
  }

  /**
   * Dispose router
   */
  dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('popstate', this._onPopState);
    }
    this._listeners = [];
    this._beforeEachGuards = [];
    this._afterEachHooks = [];
    this._initialized = false;
  }

  /**
   * Get current path from URL
   * @private
   */
  _getCurrentPath() {
    if (typeof window === 'undefined') return '/';
    
    if (this._options.mode === 'hash') {
      return window.location.hash.slice(1) || '/';
    }
    
    let path = window.location.pathname;
    if (this._options.base !== '/') {
      path = path.replace(new RegExp(`^${this._options.base}`), '') || '/';
    }
    return path;
  }

  /**
   * Handle popstate event
   * @private
   */
  _onPopState() {
    const path = this._getCurrentPath();
    this._handleNavigation(path, false);
  }

  /**
   * Add before each navigation guard
   * @param {Function} guard - Guard function (to, from) => NavigationResult|string
   * @returns {Function} - Unregister function
   */
  beforeEach(guard) {
    this._beforeEachGuards.push(guard);
    return () => {
      const index = this._beforeEachGuards.indexOf(guard);
      if (index > -1) this._beforeEachGuards.splice(index, 1);
    };
  }

  /**
   * Add after each navigation hook
   * @param {Function} hook - Hook function (to, from) => void
   * @returns {Function} - Unregister function
   */
  afterEach(hook) {
    this._afterEachHooks.push(hook);
    return () => {
      const index = this._afterEachHooks.indexOf(hook);
      if (index > -1) this._afterEachHooks.splice(index, 1);
    };
  }

  /**
   * Add error handler
   * @param {Function} handler - Error handler
   * @returns {Function} - Unregister function
   */
  onError(handler) {
    this._errorHandlers.push(handler);
    return () => {
      const index = this._errorHandlers.indexOf(handler);
      if (index > -1) this._errorHandlers.splice(index, 1);
    };
  }

  /**
   * Subscribe to route changes
   * @param {Function} listener - Listener function (route) => void
   * @returns {Function} - Unsubscribe function
   */
  subscribe(listener) {
    this._listeners.push(listener);
    return () => {
      const index = this._listeners.indexOf(listener);
      if (index > -1) this._listeners.splice(index, 1);
    };
  }

  /**
   * Navigate to a path
   * @param {string|Object} to - Path string or location object
   * @returns {Promise<boolean>} - Whether navigation succeeded
   */
  async push(to) {
    const path = this._resolvePath(to);
    return this._handleNavigation(path, true);
  }

  /**
   * Replace current route
   * @param {string|Object} to - Path string or location object
   * @returns {Promise<boolean>}
   */
  async replace(to) {
    const path = this._resolvePath(to);
    return this._handleNavigation(path, true, true);
  }

  /**
   * Go back in history
   * @param {number} [n=1] - Number of steps
   */
  back(n = 1) {
    if (typeof window !== 'undefined') {
      window.history.go(-n);
    }
  }

  /**
   * Go forward in history
   * @param {number} [n=1] - Number of steps
   */
  forward(n = 1) {
    if (typeof window !== 'undefined') {
      window.history.go(n);
    }
  }

  /**
   * Resolve path from location object
   * @private
   */
  _resolvePath(to) {
    if (typeof to === 'string') return to;
    
    // Resolve named route
    if (to.name) {
      const route = this._namedRoutes.get(to.name);
      if (!route) {
        throw new Error(`Route not found: ${to.name}`);
      }
      
      let path = route.path;
      
      // Replace params
      if (to.params) {
        for (const [key, value] of Object.entries(to.params)) {
          path = path.replace(`:${key}`, encodeURIComponent(value));
        }
      }
      
      // Add query
      if (to.query && Object.keys(to.query).length > 0) {
        path += '?' + new URLSearchParams(to.query).toString();
      }
      
      return path;
    }
    
    return to.path ?? '/';
  }

  /**
   * Handle navigation
   * @private
   */
  async _handleNavigation(path, pushState = true, replace = false) {
    try {
      // Parse path and query
      const [pathname, queryString] = path.split('?');
      const query = queryString 
        ? Object.fromEntries(new URLSearchParams(queryString))
        : {};

      // Match route
      const match = this._matchRoute(pathname, query);
      
      if (!match) {
        // 404 - no matching route
        const error = new Error(`No route matches path: ${pathname}`);
        this._notifyError(error);
        return false;
      }

      // Handle redirect
      if (match.route.redirect) {
        return this.replace(match.route.redirect);
      }

      // Run guards
      const guardResult = await this._runGuards(match, this._currentRoute);
      
      if (guardResult === NavigationResult.Cancel) {
        return false;
      }
      
      if (typeof guardResult === 'string') {
        // Redirect
        return this.replace(guardResult);
      }

      // Update history
      if (pushState && typeof window !== 'undefined') {
        const url = this._options.mode === 'hash' 
          ? `#${path}`
          : this._options.base + path.replace(/^\//, '');
        
        if (replace) {
          window.history.replaceState({ path }, '', url);
        } else {
          window.history.pushState({ path }, '', url);
        }
      }

      // Update current route
      this._previousRoute = this._currentRoute;
      this._currentRoute = match;

      // Notify listeners
      this._notifyListeners(match);

      // Run after hooks
      for (const hook of this._afterEachHooks) {
        try {
          hook(match, this._previousRoute);
        } catch (e) {
          console.error('After hook error:', e);
        }
      }

      return true;
    } catch (error) {
      this._notifyError(error);
      return false;
    }
  }

  /**
   * Match a route
   * @private
   */
  _matchRoute(path, query, routes = this._routes, prefix = '') {
    for (const route of routes) {
      const fullPattern = prefix + route.path;
      const match = this._matchPath(path, fullPattern);
      
      if (match) {
        // Check children for more specific match
        if (route.children) {
          const childMatch = this._matchRoute(
            path, 
            query, 
            route.children, 
            fullPattern.replace(/\/$/, '')
          );
          if (childMatch) return childMatch;
        }
        
        return new RouteMatch(route, match.params, query, path);
      }
    }
    
    return null;
  }

  /**
   * Match path against pattern
   * @private
   */
  _matchPath(path, pattern) {
    // Convert pattern to regex
    // :param -> named capture group
    // * -> wildcard
    const paramNames = [];
    const regexPattern = pattern
      .replace(/:[^/]+/g, (match) => {
        paramNames.push(match.slice(1));
        return '([^/]+)';
      })
      .replace(/\*/g, '.*');
    
    const regex = new RegExp(`^${regexPattern}$`);
    const match = path.match(regex);
    
    if (!match) return null;
    
    const params = {};
    paramNames.forEach((name, i) => {
      params[name] = decodeURIComponent(match[i + 1]);
    });
    
    return { params };
  }

  /**
   * Run navigation guards
   * @private
   */
  async _runGuards(to, from) {
    // Global guards
    for (const guard of this._beforeEachGuards) {
      const result = await guard(to, from);
      if (result !== NavigationResult.Allow && result !== true && result !== undefined) {
        return result;
      }
    }

    // Route-specific guard
    if (to.route.beforeEnter) {
      const result = await to.route.beforeEnter(to, from);
      if (result !== NavigationResult.Allow && result !== true && result !== undefined) {
        return result;
      }
    }

    return NavigationResult.Allow;
  }

  /**
   * Notify route change listeners
   * @private
   */
  _notifyListeners(route) {
    for (const listener of this._listeners) {
      try {
        listener(route);
      } catch (e) {
        console.error('Route listener error:', e);
      }
    }
  }

  /**
   * Notify error handlers
   * @private
   */
  _notifyError(error) {
    for (const handler of this._errorHandlers) {
      try {
        handler(error);
      } catch (e) {
        console.error('Error handler error:', e);
      }
    }
  }

  /**
   * Generate route path
   * @param {string} name - Route name
   * @param {Object} [params] - Route parameters
   * @returns {string}
   */
  resolve(name, params = {}) {
    const route = this._namedRoutes.get(name);
    if (!route) {
      throw new Error(`Route not found: ${name}`);
    }
    
    let path = route.path;
    for (const [key, value] of Object.entries(params)) {
      path = path.replace(`:${key}`, encodeURIComponent(value));
    }
    
    return path;
  }

  /**
   * Check if route is active
   * @param {string} path - Path to check
   * @param {boolean} [exact=false] - Require exact match
   * @returns {boolean}
   */
  isActive(path, exact = false) {
    if (!this._currentRoute) return false;
    
    if (exact) {
      return this._currentRoute.path === path;
    }
    
    return this._currentRoute.path.startsWith(path);
  }

  /**
   * Add routes dynamically
   * @param {RouteDefinition[]} routes - Routes to add
   * @param {string} [parentName] - Parent route name
   */
  addRoutes(routes, parentName) {
    if (parentName) {
      const parent = this._namedRoutes.get(parentName);
      if (parent) {
        parent.children = parent.children || [];
        parent.children.push(...routes);
        this._buildNamedRoutes(routes, parent.path);
      }
    } else {
      this._routes.push(...routes);
      this._buildNamedRoutes(routes);
    }
  }
}

// ============================================================================
// Lazy Loading
// ============================================================================

/**
 * Loading state for lazy components
 */
export const LoadingState = Object.freeze({
  Idle: 'idle',
  Loading: 'loading',
  Loaded: 'loaded',
  Error: 'error'
});

/**
 * Lazy component loader
 */
export class LazyLoader {
  constructor() {
    /** @type {Map<string, Promise>} */
    this._loadPromises = new Map();
    
    /** @type {Map<string, any>} */
    this._loadedModules = new Map();
    
    /** @type {Map<string, LoadingState>} */
    this._loadingStates = new Map();
    
    /** @type {Map<string, Error>} */
    this._errors = new Map();
    
    /** @type {Function[]} */
    this._stateListeners = [];
  }

  /**
   * Define a lazy component
   * @param {string} name - Component name
   * @param {Function} loader - Async loader function
   * @returns {Object} - Lazy component definition
   */
  define(name, loader) {
    return {
      name,
      loader,
      _lazy: true,
      
      load: () => this.load(name, loader)
    };
  }

  /**
   * Load a lazy component
   * @param {string} name - Component name
   * @param {Function} loader - Async loader function
   * @returns {Promise<any>}
   */
  async load(name, loader) {
    // Already loaded
    if (this._loadedModules.has(name)) {
      return this._loadedModules.get(name);
    }

    // Already loading
    if (this._loadPromises.has(name)) {
      return this._loadPromises.get(name);
    }

    // Start loading
    this._setLoadingState(name, LoadingState.Loading);
    
    const loadPromise = (async () => {
      try {
        const module = await loader();
        const component = module.default ?? module;
        
        this._loadedModules.set(name, component);
        this._setLoadingState(name, LoadingState.Loaded);
        
        return component;
      } catch (error) {
        this._errors.set(name, error);
        this._setLoadingState(name, LoadingState.Error);
        throw error;
      } finally {
        this._loadPromises.delete(name);
      }
    })();

    this._loadPromises.set(name, loadPromise);
    return loadPromise;
  }

  /**
   * Get loading state
   * @param {string} name - Component name
   * @returns {LoadingState}
   */
  getState(name) {
    return this._loadingStates.get(name) ?? LoadingState.Idle;
  }

  /**
   * Get loading error
   * @param {string} name - Component name
   * @returns {Error|null}
   */
  getError(name) {
    return this._errors.get(name) ?? null;
  }

  /**
   * Check if component is loaded
   * @param {string} name - Component name
   * @returns {boolean}
   */
  isLoaded(name) {
    return this._loadedModules.has(name);
  }

  /**
   * Get loaded component
   * @param {string} name - Component name
   * @returns {any|null}
   */
  getComponent(name) {
    return this._loadedModules.get(name) ?? null;
  }

  /**
   * Preload components
   * @param {string[]} names - Component names to preload
   * @param {Object<string, Function>} loaders - Name to loader map
   */
  preload(names, loaders) {
    const promises = names
      .filter(name => !this._loadedModules.has(name) && loaders[name])
      .map(name => this.load(name, loaders[name]).catch(() => {}));
    
    return Promise.all(promises);
  }

  /**
   * Set loading state and notify
   * @private
   */
  _setLoadingState(name, state) {
    this._loadingStates.set(name, state);
    this._notifyStateChange(name, state);
  }

  /**
   * Subscribe to state changes
   * @param {Function} listener - (name, state) => void
   * @returns {Function} - Unsubscribe function
   */
  onStateChange(listener) {
    this._stateListeners.push(listener);
    return () => {
      const index = this._stateListeners.indexOf(listener);
      if (index > -1) this._stateListeners.splice(index, 1);
    };
  }

  /**
   * Notify state change
   * @private
   */
  _notifyStateChange(name, state) {
    for (const listener of this._stateListeners) {
      try {
        listener(name, state);
      } catch (e) {
        console.error('State listener error:', e);
      }
    }
  }

  /**
   * Clear cache for a component
   * @param {string} name - Component name
   */
  invalidate(name) {
    this._loadedModules.delete(name);
    this._loadingStates.delete(name);
    this._errors.delete(name);
  }

  /**
   * Clear all cache
   */
  clearAll() {
    this._loadedModules.clear();
    this._loadingStates.clear();
    this._errors.clear();
    this._loadPromises.clear();
  }
}

// ============================================================================
// Route View Component
// ============================================================================

/**
 * Component that renders the current route's component
 */
export class RouterView {
  constructor() {
    /** @type {Router|null} */
    this._router = null;
    
    /** @type {Function|null} */
    this._unsubscribe = null;
    
    /** @type {Object|null} */
    this._currentComponent = null;
    
    /** @type {LazyLoader} */
    this._loader = new LazyLoader();
    
    /** @type {Object|null} */
    this._loadingComponent = null;
    
    /** @type {Object|null} */
    this._errorComponent = null;
    
    /** @type {Object[]} */
    this.children = [];
  }

  /**
   * Set loading component to show while lazy loading
   * @param {Object} component - Loading component
   * @returns {RouterView}
   */
  setLoadingComponent(component) {
    this._loadingComponent = component;
    return this;
  }

  /**
   * Set error component to show on load failure
   * @param {Object} component - Error component
   * @returns {RouterView}
   */
  setErrorComponent(component) {
    this._errorComponent = component;
    return this;
  }

  /**
   * Connect to router
   * @param {Router} router - Router instance
   */
  connect(router) {
    if (this._unsubscribe) {
      this._unsubscribe();
    }
    
    this._router = router;
    this._unsubscribe = router.subscribe(route => this._onRouteChange(route));
    
    // Handle current route
    if (router.currentRoute) {
      this._onRouteChange(router.currentRoute);
    }
  }

  /**
   * Handle route change
   * @private
   */
  async _onRouteChange(route) {
    if (!route?.route?.component) {
      this._setCurrentComponent(null);
      return;
    }

    const componentDef = route.route.component;

    // Check if lazy component
    if (componentDef._lazy) {
      // Show loading
      if (this._loadingComponent) {
        this._setCurrentComponent(this._loadingComponent);
      }

      try {
        const Component = await componentDef.load();
        this._setCurrentComponent(new Component());
      } catch (error) {
        if (this._errorComponent) {
          this._setCurrentComponent(this._errorComponent);
        }
      }
    } else if (typeof componentDef === 'function') {
      // Direct component class
      this._setCurrentComponent(new componentDef());
    } else {
      // Component instance
      this._setCurrentComponent(componentDef);
    }
  }

  /**
   * Set current component
   * @private
   */
  _setCurrentComponent(component) {
    // Clean up old component
    if (this._currentComponent) {
      VisualTreeHelper.removeChild(this, this._currentComponent);
    }

    this._currentComponent = component;

    // Add new component
    if (component) {
      VisualTreeHelper.addChild(this, component);
    }
  }

  /**
   * Disconnect from router
   */
  disconnect() {
    if (this._unsubscribe) {
      this._unsubscribe();
      this._unsubscribe = null;
    }
    this._router = null;
    this._setCurrentComponent(null);
  }
}

// ============================================================================
// Asset Pipeline
// ============================================================================

/**
 * Asset manifest entry
 * @typedef {Object} AssetEntry
 * @property {string} src - Source path
 * @property {string} output - Output path
 * @property {string} type - Asset type ('js' | 'css' | 'html')
 * @property {string} [hash] - Content hash
 */

/**
 * Asset pipeline for bundling and optimization
 */
export class AssetPipeline {
  constructor() {
    /** @type {AssetEntry[]} */
    this._assets = [];
    
    /** @type {Map<string, string>} */
    this._cssVariables = new Map();
    
    /** @type {string[]} */
    this._cssSheets = [];
    
    /** @type {Map<string, string>} */
    this._generatedFiles = new Map();
  }

  /**
   * Add an asset
   * @param {AssetEntry} entry - Asset entry
   * @returns {AssetPipeline}
   */
  addAsset(entry) {
    this._assets.push(entry);
    return this;
  }

  /**
   * Add CSS variable
   * @param {string} name - Variable name (without --)
   * @param {string} value - Variable value
   * @returns {AssetPipeline}
   */
  addCssVariable(name, value) {
    this._cssVariables.set(name, value);
    return this;
  }

  /**
   * Add CSS stylesheet content
   * @param {string} css - CSS content
   * @returns {AssetPipeline}
   */
  addCssSheet(css) {
    this._cssSheets.push(css);
    return this;
  }

  /**
   * Generate CSS variables sheet
   * @returns {string}
   */
  generateCssVariables() {
    if (this._cssVariables.size === 0) return '';
    
    const vars = Array.from(this._cssVariables.entries())
      .map(([name, value]) => `  --${name}: ${value};`)
      .join('\n');
    
    return `:root {\n${vars}\n}`;
  }

  /**
   * Generate combined CSS output
   * @returns {string}
   */
  generateCss() {
    const parts = [];
    
    // Add CSS variables
    const variables = this.generateCssVariables();
    if (variables) {
      parts.push(variables);
    }
    
    // Add all sheets
    parts.push(...this._cssSheets);
    
    return parts.join('\n\n');
  }

  /**
   * Generate manifest
   * @returns {Object}
   */
  generateManifest() {
    return {
      version: Date.now(),
      assets: this._assets.map(a => ({
        src: a.src,
        output: a.output,
        type: a.type,
        hash: a.hash
      }))
    };
  }

  /**
   * Get asset by source path
   * @param {string} src - Source path
   * @returns {AssetEntry|null}
   */
  getAsset(src) {
    return this._assets.find(a => a.src === src) ?? null;
  }

  /**
   * Get all assets of a type
   * @param {string} type - Asset type
   * @returns {AssetEntry[]}
   */
  getAssetsByType(type) {
    return this._assets.filter(a => a.type === type);
  }

  /**
   * Set generated file content
   * @param {string} path - File path
   * @param {string} content - File content
   */
  setGeneratedFile(path, content) {
    this._generatedFiles.set(path, content);
  }

  /**
   * Get generated file content
   * @param {string} path - File path
   * @returns {string|null}
   */
  getGeneratedFile(path) {
    return this._generatedFiles.get(path) ?? null;
  }

  /**
   * Get all generated files
   * @returns {Map<string, string>}
   */
  getAllGeneratedFiles() {
    return new Map(this._generatedFiles);
  }

  /**
   * Clear all assets and generated files
   */
  clear() {
    this._assets = [];
    this._cssVariables.clear();
    this._cssSheets = [];
    this._generatedFiles.clear();
  }
}

// ============================================================================
// Mount API
// ============================================================================

/**
 * JsXaml mounting utilities
 */
export const jsxaml = {
  /**
   * Mount a component to a DOM element
   * @param {DependencyObject|Function} component - Component to mount
   * @param {Element|string} container - DOM element or selector
   * @param {MountOptions} [options] - Mount options
   * @returns {MountContext}
   */
  mount(component, container, options = {}) {
    // Resolve container
    const containerEl = typeof container === 'string'
      ? document.querySelector(container)
      : container;
    
    if (!containerEl) {
      throw new Error(`Container not found: ${container}`);
    }

    // Create component instance if function
    const root = typeof component === 'function'
      ? new component()
      : component;

    // Create mount context
    const context = new MountContext(containerEl, root, options);

    // Set data context if provided
    if (options.dataContext) {
      root.dataContext = options.dataContext;
    }

    // Apply resources if provided
    if (options.resources) {
      root.resources = options.resources;
    }

    // Check for hydration
    const shouldHydrate = options.hydrate && HydrationEngine.canHydrate(containerEl);
    
    if (shouldHydrate) {
      // Hydrate existing DOM
      const success = HydrationEngine.hydrate(containerEl, root, options);
      if (!success) {
        // Fall back to fresh render
        containerEl.innerHTML = '';
        renderToContainer(containerEl, root, options);
      }
    } else {
      // Fresh render
      containerEl.innerHTML = '';
      renderToContainer(containerEl, root, options);
    }

    context._mounted = true;

    // Call mounted callback
    if (options.onMounted) {
      try {
        options.onMounted(context);
      } catch (e) {
        if (options.onError) {
          options.onError(e);
        } else {
          console.error('Mount callback error:', e);
        }
      }
    }

    return context;
  },

  /**
   * Create a router
   * @param {RouteDefinition[]} routes - Route definitions
   * @param {Object} [options] - Router options
   * @returns {Router}
   */
  createRouter(routes, options) {
    return new Router(routes, options);
  },

  /**
   * Create a lazy component loader
   * @returns {LazyLoader}
   */
  createLazyLoader() {
    return new LazyLoader();
  },

  /**
   * Define a lazy component
   * @param {Function} loader - Async loader function
   * @returns {Object}
   */
  lazy(loader) {
    const name = `lazy_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    return new LazyLoader().define(name, loader);
  },

  /**
   * Prerender a component
   * @param {DependencyObject} component - Component to prerender
   * @param {Object} [options] - Prerender options
   * @returns {string}
   */
  prerender(component, options) {
    const engine = new PrerenderEngine();
    return options?.document 
      ? engine.renderDocument(component, options)
      : engine.render(component, options);
  },

  /**
   * Create an asset pipeline
   * @returns {AssetPipeline}
   */
  createAssetPipeline() {
    return new AssetPipeline();
  }
};

/**
 * Render component to container (placeholder - actual implementation in reconciler)
 * @private
 */
function renderToContainer(container, root, options) {
  // Basic render - create element and append
  const element = document.createElement('div');
  element.className = 'jsxaml-root';
  
  // Mark with hydration data
  const hydrationId = HydrationEngine.generateId();
  root._hydrationId = hydrationId;
  HydrationEngine.markForHydration(element, hydrationId, root.constructor.name);
  
  // Store reference
  root._domElement = element;
  
  if (options.useShadowRoot) {
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.appendChild(element);
  } else {
    container.appendChild(element);
  }
}

// ============================================================================
// Global Instances
// ============================================================================

/**
 * Global lazy loader instance
 */
export const lazyLoader = new LazyLoader();

/**
 * Global asset pipeline instance
 */
export const assetPipeline = new AssetPipeline();
