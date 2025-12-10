/**
 * @fileoverview Tests for hosting, routing, and lazy loading
 */

import { describe, it, expect, vi } from 'vitest';
import {
  HydrationMode,
  MountContext,
  HydrationEngine,
  PrerenderEngine,
  RouteMatch,
  NavigationResult,
  Router,
  LoadingState,
  LazyLoader,
  RouterView,
  AssetPipeline,
  jsxaml,
  lazyLoader,
  assetPipeline
} from '../src/hosting.js';

// Test Helpers
class TestElement {
  constructor() {
    this._name = null;
    this.children = [];
    this.text = '';
    this.width = null;
    this.height = null;
    this.background = null;
    this.opacity = 1;
    this._hydrationId = null;
    this._domElement = null;
  }
  get visualChildren() { return this.children; }
}

class TestPage {
  constructor(name = 'TestPage') {
    this._name = name;
    this.children = [];
    this._hydrationId = null;
  }
  get visualChildren() { return this.children; }
}

describe('HydrationMode', () => {
  it('should have correct values', () => {
    expect(HydrationMode.None).toBe('none');
    expect(HydrationMode.Full).toBe('full');
    expect(HydrationMode.Partial).toBe('partial');
  });
});

describe('MountContext', () => {
  it('should store container and root', () => {
    const container = { innerHTML: '' };
    const root = new TestElement();
    const context = new MountContext(container, root);
    expect(context.container).toBe(container);
    expect(context.root).toBe(root);
  });

  it('should track mounted state', () => {
    const context = new MountContext({}, new TestElement());
    expect(context.isMounted).toBe(false);
    context._mounted = true;
    expect(context.isMounted).toBe(true);
  });

  it('should register and get services', () => {
    const context = new MountContext({}, new TestElement());
    const service = { name: 'test' };
    context.registerService('test', service);
    expect(context.getService('test')).toBe(service);
    expect(context.getService('unknown')).toBeNull();
  });

  it('should unmount and run cleanup', () => {
    const handler = vi.fn();
    const container = { innerHTML: '' };
    const context = new MountContext(container, new TestElement());
    context.onCleanup(handler);
    context._mounted = true;
    context.unmount();
    expect(handler).toHaveBeenCalled();
    expect(context.isMounted).toBe(false);
  });
});

describe('HydrationEngine', () => {
  it('should generate unique IDs', () => {
    const id1 = HydrationEngine.generateId();
    const id2 = HydrationEngine.generateId();
    expect(id1).toMatch(/^h[a-z0-9]+$/);
    expect(id1).not.toBe(id2);
  });

  it('should mark element for hydration', () => {
    const element = { setAttribute: vi.fn() };
    HydrationEngine.markForHydration(element, 'test-id', 'TestComponent');
    expect(element.setAttribute).toHaveBeenCalledWith('data-jsxaml-id', 'test-id');
    expect(element.setAttribute).toHaveBeenCalledWith('data-jsxaml-type', 'TestComponent');
  });

  it('should check if container can hydrate', () => {
    const canHydrate = { querySelector: vi.fn().mockReturnValue({}) };
    const cannotHydrate = { querySelector: vi.fn().mockReturnValue(null) };
    expect(HydrationEngine.canHydrate(canHydrate)).toBe(true);
    expect(HydrationEngine.canHydrate(cannotHydrate)).toBe(false);
  });
});

describe('PrerenderEngine', () => {
  it('should render component to HTML', () => {
    const engine = new PrerenderEngine();
    const component = new TestElement();
    component.text = 'Hello';
    const html = engine.render(component);
    expect(html).toContain('data-jsxaml-id=');
    expect(html).toContain('Hello');
  });

  it('should render full HTML document', () => {
    const engine = new PrerenderEngine();
    const component = new TestElement();
    const html = engine.renderDocument(component, { title: 'Test App' });
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('<title>Test App</title>');
  });
});

describe('RouteMatch', () => {
  it('should store route data', () => {
    const route = { path: '/users/:id', name: 'user' };
    const match = new RouteMatch(route, { id: '123' }, { tab: 'profile' }, '/users/123');
    expect(match.route).toBe(route);
    expect(match.params).toEqual({ id: '123' });
    expect(match.query).toEqual({ tab: 'profile' });
    expect(match.path).toBe('/users/123');
  });

  it('should compute fullPath', () => {
    const match = new RouteMatch({}, { id: '123' }, { tab: 'profile' }, '/users/123');
    expect(match.fullPath).toBe('/users/123?tab=profile');
  });
});

describe('NavigationResult', () => {
  it('should have correct values', () => {
    expect(NavigationResult.Allow).toBe('allow');
    expect(NavigationResult.Cancel).toBe('cancel');
    expect(NavigationResult.Redirect).toBe('redirect');
  });
});

describe('Router', () => {
  it('should create router with routes', () => {
    const router = new Router([{ path: '/', name: 'home', component: TestPage }]);
    expect(router._routes.length).toBe(1);
    router.dispose();
  });

  it('should match simple path', () => {
    const router = new Router([{ path: '/about', name: 'about', component: TestPage }]);
    const match = router._matchRoute('/about', {});
    expect(match).not.toBeNull();
    expect(match.route.name).toBe('about');
    router.dispose();
  });

  it('should match path with params', () => {
    const router = new Router([{ path: '/users/:id', name: 'user', component: TestPage }]);
    const match = router._matchRoute('/users/456', {});
    expect(match).not.toBeNull();
    expect(match.params).toEqual({ id: '456' });
    router.dispose();
  });

  it('should add and remove guards', () => {
    const router = new Router([]);
    const guard = vi.fn();
    const unsubscribe = router.beforeEach(guard);
    expect(router._beforeEachGuards).toContain(guard);
    unsubscribe();
    expect(router._beforeEachGuards).not.toContain(guard);
    router.dispose();
  });
});

describe('LoadingState', () => {
  it('should have correct values', () => {
    expect(LoadingState.Idle).toBe('idle');
    expect(LoadingState.Loading).toBe('loading');
    expect(LoadingState.Loaded).toBe('loaded');
    expect(LoadingState.Error).toBe('error');
  });
});

describe('LazyLoader', () => {
  it('should define lazy component', () => {
    const loader = new LazyLoader();
    const loaderFn = async () => ({ default: TestPage });
    const lazy = loader.define('TestPage', loaderFn);
    expect(lazy.name).toBe('TestPage');
    expect(lazy._lazy).toBe(true);
  });

  it('should load component', async () => {
    const loader = new LazyLoader();
    const Component = class MyComponent {};
    const result = await loader.load('test', async () => ({ default: Component }));
    expect(result).toBe(Component);
    expect(loader.isLoaded('test')).toBe(true);
  });

  it('should invalidate component', async () => {
    const loader = new LazyLoader();
    await loader.load('invalidate', async () => ({ default: class {} }));
    loader.invalidate('invalidate');
    expect(loader.isLoaded('invalidate')).toBe(false);
  });
});

describe('RouterView', () => {
  it('should connect to router', () => {
    const view = new RouterView();
    const router = new Router([]);
    view.connect(router);
    expect(view._router).toBe(router);
    view.disconnect();
    router.dispose();
  });

  it('should set loading component', () => {
    const view = new RouterView();
    const loading = new TestElement();
    const result = view.setLoadingComponent(loading);
    expect(result).toBe(view);
    expect(view._loadingComponent).toBe(loading);
  });
});

describe('AssetPipeline', () => {
  it('should add assets', () => {
    const pipeline = new AssetPipeline();
    pipeline.addAsset({ src: 'src/app.js', output: 'dist/app.js', type: 'js' });
    expect(pipeline._assets.length).toBe(1);
  });

  it('should add CSS variables', () => {
    const pipeline = new AssetPipeline();
    pipeline.addCssVariable('primary-color', '#007bff');
    const css = pipeline.generateCssVariables();
    expect(css).toContain('--primary-color: #007bff');
  });

  it('should generate manifest', () => {
    const pipeline = new AssetPipeline();
    pipeline.addAsset({ src: 'a.js', output: 'a.min.js', type: 'js' });
    const manifest = pipeline.generateManifest();
    expect(manifest.assets.length).toBe(1);
  });
});

describe('jsxaml', () => {
  it('should have mount function', () => {
    expect(typeof jsxaml.mount).toBe('function');
  });

  it('should create router', () => {
    const router = jsxaml.createRouter([]);
    expect(router).toBeInstanceOf(Router);
    router.dispose();
  });

  it('should create lazy loader', () => {
    const loader = jsxaml.createLazyLoader();
    expect(loader).toBeInstanceOf(LazyLoader);
  });

  it('should prerender component', () => {
    const component = new TestElement();
    component.text = 'Test';
    const html = jsxaml.prerender(component);
    expect(html).toContain('Test');
  });

  it('should create asset pipeline', () => {
    const pipeline = jsxaml.createAssetPipeline();
    expect(pipeline).toBeInstanceOf(AssetPipeline);
  });
});

describe('Global Instances', () => {
  it('should export lazyLoader instance', () => {
    expect(lazyLoader).toBeInstanceOf(LazyLoader);
  });

  it('should export assetPipeline instance', () => {
    expect(assetPipeline).toBeInstanceOf(AssetPipeline);
  });
});
