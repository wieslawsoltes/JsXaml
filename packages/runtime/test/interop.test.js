import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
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
} from "../src/interop.js";
import { FrameworkElement } from "../src/logical-tree.js";

// ============================================================================
// Service Locator Tests
// ============================================================================

describe("ServiceLocator", () => {
  let locator;

  beforeEach(() => {
    locator = new ServiceLocator();
  });

  it("should register and retrieve an instance", () => {
    const service = { name: "test" };
    locator.registerInstance("test", service);
    
    expect(locator.get("test")).toBe(service);
  });

  it("should register and retrieve via factory", () => {
    let callCount = 0;
    locator.registerFactory("test", () => {
      callCount++;
      return { value: callCount };
    });
    
    const first = locator.get("test");
    const second = locator.get("test");
    
    // Singleton by default
    expect(first).toBe(second);
    expect(callCount).toBe(1);
  });

  it("should support non-singleton factories", () => {
    let callCount = 0;
    locator.registerFactory("test", () => {
      callCount++;
      return { value: callCount };
    }, false);
    
    const first = locator.get("test");
    const second = locator.get("test");
    
    expect(first).not.toBe(second);
    expect(callCount).toBe(2);
  });

  it("should return null for unregistered services", () => {
    expect(locator.get("nonexistent")).toBeNull();
  });

  it("should check if service exists", () => {
    locator.registerInstance("exists", {});
    
    expect(locator.has("exists")).toBe(true);
    expect(locator.has("notexists")).toBe(false);
  });

  it("should unregister services", () => {
    locator.registerInstance("test", {});
    expect(locator.has("test")).toBe(true);
    
    locator.unregister("test");
    expect(locator.has("test")).toBe(false);
  });

  it("should support hierarchical lookup via parent", () => {
    const parent = new ServiceLocator();
    parent.registerInstance("parentService", { from: "parent" });
    
    const child = parent.createChild();
    child.registerInstance("childService", { from: "child" });
    
    expect(child.get("childService")).toEqual({ from: "child" });
    expect(child.get("parentService")).toEqual({ from: "parent" });
    expect(parent.get("childService")).toBeNull();
  });

  it("should clear all registrations", () => {
    locator.registerInstance("a", {});
    locator.registerInstance("b", {});
    
    locator.clear();
    
    expect(locator.has("a")).toBe(false);
    expect(locator.has("b")).toBe(false);
  });
});

// ============================================================================
// HttpClient Tests
// ============================================================================

describe("HttpClient", () => {
  let client;
  let fetchMock;

  beforeEach(() => {
    client = new HttpClient({ baseUrl: "https://api.example.com" });
    fetchMock = vi.fn().mockResolvedValue(new Response('{"ok": true}'));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should make GET requests", async () => {
    await client.get("/users");
    
    expect(fetchMock).toHaveBeenCalled();
    const request = fetchMock.mock.calls[0][0];
    expect(request.url).toBe("https://api.example.com/users");
    expect(request.method).toBe("GET");
  });

  it("should make POST requests with body", async () => {
    await client.post("/users", { name: "John" });
    
    const request = fetchMock.mock.calls[0][0];
    expect(request.url).toBe("https://api.example.com/users");
    expect(request.method).toBe("POST");
  });

  it("should make PUT requests", async () => {
    await client.put("/users/1", { name: "Jane" });
    
    const request = fetchMock.mock.calls[0][0];
    expect(request.method).toBe("PUT");
  });

  it("should make DELETE requests", async () => {
    await client.delete("/users/1");
    
    const request = fetchMock.mock.calls[0][0];
    expect(request.method).toBe("DELETE");
  });

  it("should apply default headers", async () => {
    client.setDefaultHeaders({ Authorization: "Bearer token" });
    await client.get("/protected");
    
    const request = fetchMock.mock.calls[0][0];
    expect(request.headers.get("Authorization")).toBe("Bearer token");
  });

  it("should apply request interceptor", async () => {
    client.setRequestInterceptor((req) => {
      return new Request(req.url + "?intercepted=true", req);
    });
    
    await client.get("/data");
    
    const request = fetchMock.mock.calls[0][0];
    expect(request.url).toContain("intercepted=true");
  });
});

// ============================================================================
// StorageService Tests
// ============================================================================

describe("StorageService", () => {
  let storage;
  let mockStorage;

  beforeEach(() => {
    mockStorage = new Map();
    const storageMock = {
      getItem: (k) => mockStorage.get(k) ?? null,
      setItem: (k, v) => mockStorage.set(k, v),
      removeItem: (k) => mockStorage.delete(k),
      clear: () => mockStorage.clear(),
      key: (i) => Array.from(mockStorage.keys())[i],
      get length() { return mockStorage.size; },
    };
    vi.stubGlobal("localStorage", storageMock);
    storage = new StorageService("local", "app");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should set and get values", () => {
    storage.set("user", { name: "John" });
    expect(storage.get("user")).toEqual({ name: "John" });
  });

  it("should return default value for missing keys", () => {
    expect(storage.get("missing", "default")).toBe("default");
  });

  it("should use prefix for keys", () => {
    storage.set("key", "value");
    expect(mockStorage.has("app:key")).toBe(true);
  });

  it("should remove values", () => {
    storage.set("key", "value");
    expect(storage.remove("key")).toBe(true);
    expect(storage.get("key")).toBeNull();
  });

  it("should list keys", () => {
    storage.set("a", 1);
    storage.set("b", 2);
    expect(storage.keys()).toEqual(["a", "b"]);
  });
});

// ============================================================================
// EventBus Tests
// ============================================================================

describe("EventBus", () => {
  let bus;

  beforeEach(() => {
    bus = new EventBus();
  });

  it("should subscribe and emit events", () => {
    const handler = vi.fn();
    bus.on("test", handler);
    
    bus.emit("test", "arg1", "arg2");
    
    expect(handler).toHaveBeenCalledWith("arg1", "arg2");
  });

  it("should unsubscribe from events", () => {
    const handler = vi.fn();
    bus.on("test", handler);
    bus.off("test", handler);
    
    bus.emit("test");
    
    expect(handler).not.toHaveBeenCalled();
  });

  it("should return unsubscribe function", () => {
    const handler = vi.fn();
    const unsubscribe = bus.on("test", handler);
    
    unsubscribe();
    bus.emit("test");
    
    expect(handler).not.toHaveBeenCalled();
  });

  it("should support once subscription", () => {
    const handler = vi.fn();
    bus.once("test", handler);
    
    bus.emit("test");
    bus.emit("test");
    
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("should clear specific event listeners", () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();
    bus.on("event1", handler1);
    bus.on("event2", handler2);
    
    bus.clear("event1");
    bus.emit("event1");
    bus.emit("event2");
    
    expect(handler1).not.toHaveBeenCalled();
    expect(handler2).toHaveBeenCalled();
  });

  it("should clear all listeners", () => {
    const handler = vi.fn();
    bus.on("event", handler);
    
    bus.clear();
    bus.emit("event");
    
    expect(handler).not.toHaveBeenCalled();
  });
});

// ============================================================================
// Logger Tests
// ============================================================================

describe("Logger", () => {
  let logger;
  let consoleMock;

  beforeEach(() => {
    consoleMock = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    vi.stubGlobal("console", { ...console, ...consoleMock });
    logger = new Logger({ level: "debug", prefix: "Test" });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should log with prefix", () => {
    logger.info("message");
    expect(consoleMock.info).toHaveBeenCalledWith("[Test] message");
  });

  it("should respect log level", () => {
    logger.setLevel("warn");
    
    logger.debug("debug");
    logger.info("info");
    logger.warn("warn");
    logger.error("error");
    
    expect(consoleMock.debug).not.toHaveBeenCalled();
    expect(consoleMock.info).not.toHaveBeenCalled();
    expect(consoleMock.warn).toHaveBeenCalled();
    expect(consoleMock.error).toHaveBeenCalled();
  });

  it("should create child logger", () => {
    const child = logger.createChild("Child");
    child.info("message");
    
    expect(consoleMock.info).toHaveBeenCalledWith("[Test:Child] message");
  });
});

// ============================================================================
// Behavior Tests
// ============================================================================

describe("Behavior", () => {
  it("should attach to element", () => {
    const element = new FrameworkElement();
    const behavior = new Behavior();
    
    behavior.attach(element);
    
    expect(behavior.isAttached).toBe(true);
    expect(behavior.associatedObject).toBe(element);
  });

  it("should detach from element", () => {
    const element = new FrameworkElement();
    const behavior = new Behavior();
    behavior.attach(element);
    
    behavior.detach();
    
    expect(behavior.isAttached).toBe(false);
    expect(behavior.associatedObject).toBeNull();
  });

  it("should throw if attached twice", () => {
    const element = new FrameworkElement();
    const behavior = new Behavior();
    behavior.attach(element);
    
    expect(() => behavior.attach(element)).toThrow();
  });

  it("should call lifecycle hooks", () => {
    const element = new FrameworkElement();
    
    class TestBehavior extends Behavior {
      attached = false;
      detaching = false;
      
      onAttached() {
        this.attached = true;
      }
      
      onDetaching() {
        this.detaching = true;
      }
    }
    
    const behavior = new TestBehavior();
    behavior.attach(element);
    expect(behavior.attached).toBe(true);
    
    behavior.detach();
    expect(behavior.detaching).toBe(true);
  });
});

describe("BehaviorCollection", () => {
  let element;
  let collection;

  beforeEach(() => {
    element = new FrameworkElement();
    collection = new BehaviorCollection(element);
  });

  it("should add behaviors", () => {
    const behavior = new Behavior();
    collection.add(behavior);
    
    expect(behavior.isAttached).toBe(true);
    expect(collection.getAll()).toContain(behavior);
  });

  it("should remove behaviors", () => {
    const behavior = new Behavior();
    collection.add(behavior);
    
    collection.remove(behavior);
    
    expect(behavior.isAttached).toBe(false);
    expect(collection.getAll()).not.toContain(behavior);
  });

  it("should get behavior by type", () => {
    class CustomBehavior extends Behavior {}
    
    const behavior = new CustomBehavior();
    collection.add(behavior);
    
    expect(collection.get(CustomBehavior)).toBe(behavior);
    expect(collection.get(FocusBehavior)).toBeNull();
  });

  it("should clear all behaviors", () => {
    collection.add(new Behavior());
    collection.add(new Behavior());
    
    collection.clear();
    
    expect(collection.getAll()).toHaveLength(0);
  });
});

describe("getBehaviors", () => {
  it("should return behavior collection for element", () => {
    const element = new FrameworkElement();
    
    const behaviors = getBehaviors(element);
    
    expect(behaviors).toBeInstanceOf(BehaviorCollection);
  });

  it("should return same collection on subsequent calls", () => {
    const element = new FrameworkElement();
    
    const first = getBehaviors(element);
    const second = getBehaviors(element);
    
    expect(first).toBe(second);
  });
});

// ============================================================================
// FocusBehavior Tests
// ============================================================================

describe("FocusBehavior", () => {
  it("should create with options", () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const behavior = new FocusBehavior({ onFocus, onBlur, focusOnAttach: true });
    
    expect(behavior).toBeInstanceOf(FocusBehavior);
  });

  it("should attach to element", () => {
    const behavior = new FocusBehavior({});
    const element = new FrameworkElement();
    
    behavior.attach(element);
    
    expect(behavior.isAttached).toBe(true);
    expect(behavior.associatedObject).toBe(element);
  });
});

// ============================================================================
// ResizeObserverBehavior Tests
// ============================================================================

describe("ResizeObserverBehavior", () => {
  let mockObserver;

  beforeEach(() => {
    mockObserver = {
      observe: vi.fn(),
      unobserve: vi.fn(),
      disconnect: vi.fn(),
    };
    vi.stubGlobal("ResizeObserver", vi.fn(() => mockObserver));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should create observer on attach", () => {
    const callback = vi.fn();
    const behavior = new ResizeObserverBehavior(callback);
    const element = new FrameworkElement();
    
    behavior.attach(element);
    
    expect(behavior.isAttached).toBe(true);
  });

  it("should disconnect on detach", () => {
    const behavior = new ResizeObserverBehavior(() => {});
    const element = new FrameworkElement();
    
    behavior.attach(element);
    behavior.detach();
    
    expect(mockObserver.disconnect).toHaveBeenCalled();
  });
});

// ============================================================================
// IntersectionObserverBehavior Tests
// ============================================================================

describe("IntersectionObserverBehavior", () => {
  let mockObserver;

  beforeEach(() => {
    mockObserver = {
      observe: vi.fn(),
      unobserve: vi.fn(),
      disconnect: vi.fn(),
    };
    vi.stubGlobal("IntersectionObserver", vi.fn(() => mockObserver));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should create observer on attach", () => {
    const callback = vi.fn();
    const behavior = new IntersectionObserverBehavior(callback);
    const element = new FrameworkElement();
    
    behavior.attach(element);
    
    expect(behavior.isAttached).toBe(true);
  });

  it("should track isIntersecting state", () => {
    const callback = vi.fn();
    const behavior = new IntersectionObserverBehavior(callback);
    
    expect(behavior.isIntersecting).toBe(false);
  });
});

// ============================================================================
// WebComponentAdapter Tests
// ============================================================================

describe("WebComponentAdapter", () => {
  it("should create with tag name", () => {
    const adapter = new WebComponentAdapter("my-element");
    expect(adapter.tagName).toBe("my-element");
  });

  it("should support attribute mapping", () => {
    const adapter = new WebComponentAdapter("my-element", {
      attributeMap: { IsEnabled: "disabled" },
    });
    
    expect(adapter.tagName).toBe("my-element");
  });

  it("should support event mapping", () => {
    const adapter = new WebComponentAdapter("my-element", {
      eventMap: { Click: "click" },
    });
    
    expect(adapter.tagName).toBe("my-element");
  });

  it("should have null customElement before creation", () => {
    const adapter = new WebComponentAdapter("my-element");
    expect(adapter.customElement).toBeNull();
  });
});

describe("WebComponentAdapterFactory", () => {
  let factory;

  beforeEach(() => {
    factory = new WebComponentAdapterFactory();
  });

  it("should register adapters", () => {
    factory.register("my-element", "MyElement", {
      attributeMap: { Text: "value" },
    });
    
    expect(factory.isRegistered("MyElement")).toBe(true);
  });

  it("should create registered adapters", () => {
    factory.register("my-element", "MyElement");
    
    const adapter = factory.create("MyElement");
    
    expect(adapter).toBeInstanceOf(WebComponentAdapter);
    expect(adapter.tagName).toBe("my-element");
  });

  it("should return null for unregistered", () => {
    expect(factory.create("Unknown")).toBeNull();
  });

  it("should check registration", () => {
    factory.register("my-element", "MyElement");
    
    expect(factory.isRegistered("MyElement")).toBe(true);
    expect(factory.isRegistered("Unknown")).toBe(false);
  });
});

// ============================================================================
// Framework Adapter Tests
// ============================================================================

describe("ReactAdapter", () => {
  let adapter;

  beforeEach(() => {
    adapter = new ReactAdapter();
  });

  it("should configure with React and ReactDOM", () => {
    const mockReact = { createElement: vi.fn() };
    const mockReactDom = { createRoot: vi.fn(() => ({ render: vi.fn() })) };
    
    adapter.configure(mockReact, mockReactDom);
    
    // No error should be thrown
    expect(true).toBe(true);
  });

  it("should set component property", () => {
    const component = () => null;
    adapter.component = component;
    
    expect(adapter.component).toBe(component);
  });

  it("should set props property", () => {
    const props = { value: 42 };
    adapter.props = props;
    
    expect(adapter.props).toBe(props);
  });
});

describe("VueAdapter", () => {
  let adapter;

  beforeEach(() => {
    adapter = new VueAdapter();
  });

  it("should configure with Vue", () => {
    const mockVue = { createApp: vi.fn(() => ({ mount: vi.fn() })) };
    
    adapter.configure(mockVue);
    
    // No error should be thrown
    expect(true).toBe(true);
  });

  it("should set component property", () => {
    const component = { template: "<div></div>" };
    adapter.component = component;
    
    expect(adapter.component).toBe(component);
  });
});

// ============================================================================
// Service Registration Tests
// ============================================================================

describe("registerDefaultServices", () => {
  let locator;

  beforeEach(() => {
    locator = new ServiceLocator();
    
    // Mock localStorage
    const mockStorage = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k) => mockStorage.get(k) ?? null,
      setItem: (k, v) => mockStorage.set(k, v),
      removeItem: (k) => mockStorage.delete(k),
      clear: () => mockStorage.clear(),
      key: (i) => Array.from(mockStorage.keys())[i],
      get length() { return mockStorage.size; },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should register all default services", () => {
    registerDefaultServices(locator);
    
    expect(locator.has(ServiceKeys.HttpClient)).toBe(true);
    expect(locator.has(ServiceKeys.Storage)).toBe(true);
    expect(locator.has(ServiceKeys.Logger)).toBe(true);
    expect(locator.has(ServiceKeys.EventBus)).toBe(true);
  });

  it("should create services with options", () => {
    registerDefaultServices(locator, {
      httpClient: { baseUrl: "https://api.example.com" },
      storagePrefix: "myapp",
      logger: { level: "warn" },
    });
    
    const http = locator.get(ServiceKeys.HttpClient);
    const storage = locator.get(ServiceKeys.Storage);
    const logger = locator.get(ServiceKeys.Logger);
    
    expect(http).toBeInstanceOf(HttpClient);
    expect(storage).toBeInstanceOf(StorageService);
    expect(logger).toBeInstanceOf(Logger);
  });
});

describe("withServices", () => {
  beforeEach(() => {
    // Mock localStorage
    const mockStorage = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k) => mockStorage.get(k) ?? null,
      setItem: (k, v) => mockStorage.set(k, v),
      removeItem: (k) => mockStorage.delete(k),
      clear: () => mockStorage.clear(),
      key: (i) => Array.from(mockStorage.keys())[i],
      get length() { return mockStorage.size; },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should add service accessors to view model", () => {
    const locator = new ServiceLocator();
    registerDefaultServices(locator);
    
    const viewModel = withServices({ name: "test" }, locator);
    
    expect(viewModel.name).toBe("test");
    expect(viewModel.$services).toBe(locator);
    expect(typeof viewModel.$getService).toBe("function");
    expect(viewModel.$http).toBeInstanceOf(HttpClient);
    expect(viewModel.$storage).toBeInstanceOf(StorageService);
    expect(viewModel.$logger).toBeInstanceOf(Logger);
    expect(viewModel.$eventBus).toBeInstanceOf(EventBus);
  });
});

describe("createViewModel", () => {
  beforeEach(() => {
    // Mock localStorage
    const mockStorage = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k) => mockStorage.get(k) ?? null,
      setItem: (k, v) => mockStorage.set(k, v),
      removeItem: (k) => mockStorage.delete(k),
      clear: () => mockStorage.clear(),
      key: (i) => Array.from(mockStorage.keys())[i],
      get length() { return mockStorage.size; },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should create view model with injected services", () => {
    const locator = new ServiceLocator();
    registerDefaultServices(locator);
    
    const viewModel = createViewModel(({ http, storage, logger }) => ({
      hasHttp: !!http,
      hasStorage: !!storage,
      hasLogger: !!logger,
    }), locator);
    
    expect(viewModel.hasHttp).toBe(true);
    expect(viewModel.hasStorage).toBe(true);
    expect(viewModel.hasLogger).toBe(true);
  });
});
