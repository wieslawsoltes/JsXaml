/**
 * Devtools and Diagnostics Tests
 * 
 * Tests for Phase 12: Devtools overlay, profiler hooks, and diagnostic tools.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  Profiler,
  TreeInspector,
  BindingDiagnostics,
  LayoutPassTracker,
  DevtoolsOverlay,
  Devtools,
  profiler,
  treeInspector,
  bindingDiagnostics,
  layoutPassTracker,
  attachDevtools,
  devtools,
} from "../src/index.js";

// ============================================================================
// Profiler Tests
// ============================================================================

describe("Profiler", () => {
  /** @type {Profiler} */
  let prof;

  beforeEach(() => {
    prof = new Profiler();
  });

  describe("constructor", () => {
    it("should create a profiler instance", () => {
      expect(prof).toBeInstanceOf(Profiler);
    });

    it("should start disabled by default", () => {
      expect(prof.isEnabled).toBe(false);
    });
  });

  describe("enable/disable", () => {
    it("should enable profiling", () => {
      prof.enable();
      expect(prof.isEnabled).toBe(true);
    });

    it("should disable profiling", () => {
      prof.enable();
      prof.disable();
      expect(prof.isEnabled).toBe(false);
    });
  });

  describe("mark/measure", () => {
    it("should return mark ID when enabled", () => {
      prof.enable();
      const id = prof.mark("test-mark");
      expect(id).toBeDefined();
      expect(typeof id).toBe("string");
    });

    it("should return null when disabled", () => {
      const id = prof.mark("test-mark");
      expect(id).toBeNull();
    });

    it("should measure between mark and measure", () => {
      prof.enable();
      const id = prof.mark("operation", "render");
      const entry = prof.measure(id);
      
      expect(entry).toBeDefined();
      expect(entry.type).toBe("render");
      expect(entry.name).toBe("operation");
      expect(typeof entry.duration).toBe("number");
    });

    it("should handle missing marks gracefully", () => {
      prof.enable();
      const entry = prof.measure("nonexistent-id");
      expect(entry).toBeNull();
    });
  });

  describe("time", () => {
    it("should time a sync function", () => {
      prof.enable();
      let executed = false;
      const result = prof.time("operation", "custom", () => {
        executed = true;
        return 42;
      });
      
      expect(executed).toBe(true);
      expect(result).toBe(42);
    });
  });

  describe("record", () => {
    it("should record a complete entry", () => {
      prof.enable();
      prof.record("render", "component", 5.5, { componentName: "Button" });
      
      const entries = prof.getEntries("render");
      expect(entries.length).toBe(1);
      expect(entries[0].name).toBe("component");
      expect(entries[0].duration).toBe(5.5);
    });
  });

  describe("getEntries", () => {
    it("should return all entries", () => {
      prof.enable();
      prof.record("render", "a", 1);
      prof.record("layout", "b", 2);
      
      expect(prof.getEntries().length).toBe(2);
    });

    it("should filter by type", () => {
      prof.enable();
      prof.record("render", "a", 1);
      prof.record("layout", "b", 2);
      
      expect(prof.getEntries("render").length).toBe(1);
      expect(prof.getEntries("layout").length).toBe(1);
    });
  });

  describe("getStats", () => {
    it("should return statistics", () => {
      prof.enable();
      prof.record("render", "a", 10);
      prof.record("render", "b", 20);
      
      const stats = prof.getStats("render");
      expect(stats.count).toBe(2);
      expect(stats.total).toBe(30);
      expect(stats.avg).toBe(15);
      expect(stats.min).toBe(10);
      expect(stats.max).toBe(20);
    });

    it("should handle empty entries", () => {
      const stats = prof.getStats();
      expect(stats.count).toBe(0);
      expect(stats.total).toBe(0);
    });
  });

  describe("exportJSON", () => {
    it("should export to JSON string", () => {
      prof.enable();
      prof.record("test", "op", 5);
      
      const json = prof.exportJSON();
      expect(typeof json).toBe("string");
      
      const parsed = JSON.parse(json);
      expect(parsed.entries).toBeDefined();
      expect(parsed.stats).toBeDefined();
      expect(parsed.timestamp).toBeDefined();
    });
  });

  describe("clear", () => {
    it("should clear all entries", () => {
      prof.enable();
      prof.record("test", "op", 5);
      prof.clear();
      
      expect(prof.getEntries().length).toBe(0);
    });
  });

  describe("subscribe", () => {
    it("should notify listeners on new entry", () => {
      prof.enable();
      const listener = vi.fn();
      prof.subscribe(listener);
      
      prof.record("test", "op", 5);
      
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("should return unsubscribe function", () => {
      prof.enable();
      const listener = vi.fn();
      const unsubscribe = prof.subscribe(listener);
      
      unsubscribe();
      prof.record("test", "op", 5);
      
      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe("global instance", () => {
    it("should export a global profiler instance", () => {
      expect(profiler).toBeInstanceOf(Profiler);
    });
  });
});

// ============================================================================
// TreeInspector Tests
// ============================================================================

describe("TreeInspector", () => {
  /** @type {TreeInspector} */
  let inspector;

  beforeEach(() => {
    inspector = new TreeInspector();
  });

  describe("constructor", () => {
    it("should create a tree inspector instance", () => {
      expect(inspector).toBeInstanceOf(TreeInspector);
    });
  });

  describe("inspectElement", () => {
    it("should return tree node for an element", () => {
      const element = { 
        name: "myButton",
        id: "btn-1",
        constructor: { name: "Button" },
      };
      
      const node = inspector.inspectElement(element);
      
      expect(node).toBeDefined();
      expect(node.type).toBe("Button");
      expect(node.name).toBe("myButton");
      expect(node.id).toBe("btn-1");
    });

    it("should include children", () => {
      const child = { 
        id: "child-1",
        constructor: { name: "TextBlock" },
        logicalChildren: [],
      };
      const parent = { 
        id: "parent-1",
        constructor: { name: "StackPanel" },
        logicalChildren: [child],
      };
      
      const node = inspector.inspectElement(parent);
      
      expect(node.children).toHaveLength(1);
      expect(node.children[0].type).toBe("TextBlock");
    });
  });

  describe("findById", () => {
    it("should find element by ID in tree", () => {
      const child = {
        id: "txt-1",
        constructor: { name: "TextBlock" },
        logicalChildren: [],
      };
      const root = {
        id: "panel-1",
        constructor: { name: "StackPanel" },
        logicalChildren: [child],
      };
      
      const found = inspector.findById(root, "txt-1");
      expect(found).toBe(child);
    });

    it("should return null if not found", () => {
      const root = {
        id: "panel-1",
        constructor: { name: "StackPanel" },
        logicalChildren: [],
      };
      
      expect(inspector.findById(root, "nonexistent")).toBeNull();
    });
  });

  describe("findByType", () => {
    it("should find all elements of a type", () => {
      const btn1 = { constructor: { name: "Button" }, logicalChildren: [] };
      const btn2 = { constructor: { name: "Button" }, logicalChildren: [] };
      const txt = { constructor: { name: "TextBlock" }, logicalChildren: [] };
      const root = {
        constructor: { name: "StackPanel" },
        logicalChildren: [btn1, btn2, txt],
      };
      
      const buttons = inspector.findByType(root, "Button");
      
      expect(buttons).toHaveLength(2);
      expect(buttons).toContain(btn1);
      expect(buttons).toContain(btn2);
    });
  });

  describe("findByName", () => {
    it("should find element by name", () => {
      const target = {
        name: "submitButton",
        constructor: { name: "Button" },
        logicalChildren: [],
      };
      const root = {
        constructor: { name: "StackPanel" },
        logicalChildren: [target],
      };
      
      const found = inspector.findByName(root, "submitButton");
      expect(found).toBe(target);
    });
  });

  describe("global instance", () => {
    it("should export a global treeInspector instance", () => {
      expect(treeInspector).toBeInstanceOf(TreeInspector);
    });
  });
});

// ============================================================================
// BindingDiagnostics Tests
// ============================================================================

describe("BindingDiagnostics", () => {
  /** @type {BindingDiagnostics} */
  let diagnostics;

  beforeEach(() => {
    diagnostics = new BindingDiagnostics();
  });

  describe("constructor", () => {
    it("should create a binding diagnostics instance", () => {
      expect(diagnostics).toBeInstanceOf(BindingDiagnostics);
    });

    it("should start disabled", () => {
      expect(diagnostics.isEnabled).toBe(false);
    });
  });

  describe("enable/disable", () => {
    it("should enable diagnostics", () => {
      diagnostics.enable();
      expect(diagnostics.isEnabled).toBe(true);
    });

    it("should disable diagnostics", () => {
      diagnostics.enable();
      diagnostics.disable();
      expect(diagnostics.isEnabled).toBe(false);
    });
  });

  describe("reportError", () => {
    it("should record binding errors when enabled", () => {
      diagnostics.enable();
      diagnostics.reportError({ path: "Name", message: "Source is null" });
      
      const errors = diagnostics.getDiagnostics("error");
      expect(errors).toHaveLength(1);
      expect(errors[0].path).toBe("Name");
      expect(errors[0].message).toBe("Source is null");
    });

    it("should not record when disabled", () => {
      diagnostics.reportError({ path: "Name", message: "Error" });
      expect(diagnostics.getDiagnostics("error")).toHaveLength(0);
    });

    it("should include timestamp", () => {
      diagnostics.enable();
      diagnostics.reportError({ path: "Test", message: "Error" });
      
      const errors = diagnostics.getDiagnostics("error");
      expect(typeof errors[0].timestamp).toBe("number");
    });
  });

  describe("reportWarning", () => {
    it("should record binding warnings", () => {
      diagnostics.enable();
      diagnostics.reportWarning({ path: "Items", message: "Collection may not update" });
      
      const warnings = diagnostics.getDiagnostics("warning");
      expect(warnings).toHaveLength(1);
      expect(warnings[0].message).toBe("Collection may not update");
    });
  });

  describe("getDiagnostics", () => {
    it("should return all diagnostics without filter", () => {
      diagnostics.enable();
      diagnostics.reportError({ path: "A", message: "Error 1" });
      diagnostics.reportWarning({ path: "B", message: "Warning 1" });
      
      const all = diagnostics.getDiagnostics();
      expect(all).toHaveLength(2);
    });

    it("should filter by severity", () => {
      diagnostics.enable();
      diagnostics.reportError({ path: "A", message: "Error 1" });
      diagnostics.reportWarning({ path: "B", message: "Warning 1" });
      
      expect(diagnostics.getDiagnostics("error")).toHaveLength(1);
      expect(diagnostics.getDiagnostics("warning")).toHaveLength(1);
    });
  });

  describe("errorCount/warningCount", () => {
    it("should count errors and warnings", () => {
      diagnostics.enable();
      diagnostics.reportError({ path: "A", message: "Error" });
      diagnostics.reportError({ path: "B", message: "Error 2" });
      diagnostics.reportWarning({ path: "C", message: "Warning" });
      
      expect(diagnostics.errorCount).toBe(2);
      expect(diagnostics.warningCount).toBe(1);
    });
  });

  describe("clear", () => {
    it("should clear all diagnostics", () => {
      diagnostics.enable();
      diagnostics.reportError({ path: "A", message: "Error" });
      diagnostics.reportWarning({ path: "B", message: "Warning" });
      
      diagnostics.clear();
      
      expect(diagnostics.getDiagnostics()).toHaveLength(0);
      expect(diagnostics.errorCount).toBe(0);
      expect(diagnostics.warningCount).toBe(0);
    });
  });

  describe("subscribe", () => {
    it("should call listeners on new diagnostic", () => {
      diagnostics.enable();
      const listener = vi.fn();
      diagnostics.subscribe(listener);
      
      diagnostics.reportError({ path: "Test", message: "Error" });
      
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("should return unsubscribe function", () => {
      diagnostics.enable();
      const listener = vi.fn();
      const unsubscribe = diagnostics.subscribe(listener);
      
      unsubscribe();
      diagnostics.reportError({ path: "Test", message: "Error" });
      
      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe("global instance", () => {
    it("should export a global bindingDiagnostics instance", () => {
      expect(bindingDiagnostics).toBeInstanceOf(BindingDiagnostics);
    });
  });
});

// ============================================================================
// LayoutPassTracker Tests
// ============================================================================

describe("LayoutPassTracker", () => {
  /** @type {LayoutPassTracker} */
  let tracker;

  beforeEach(() => {
    tracker = new LayoutPassTracker();
  });

  describe("constructor", () => {
    it("should create a layout pass tracker", () => {
      expect(tracker).toBeInstanceOf(LayoutPassTracker);
    });

    it("should start disabled", () => {
      expect(tracker.isEnabled).toBe(false);
    });
  });

  describe("enable/disable", () => {
    it("should enable tracking", () => {
      tracker.enable();
      expect(tracker.isEnabled).toBe(true);
    });

    it("should disable tracking", () => {
      tracker.enable();
      tracker.disable();
      expect(tracker.isEnabled).toBe(false);
    });
  });

  describe("recordMeasure", () => {
    it("should record measure passes when enabled", () => {
      tracker.enable();
      tracker.recordMeasure({ elementCount: 10, duration: 5 });
      
      const passes = tracker.getPasses("measure");
      expect(passes).toHaveLength(1);
      expect(passes[0].elementCount).toBe(10);
      expect(passes[0].duration).toBe(5);
    });

    it("should not record when disabled", () => {
      tracker.recordMeasure({ elementCount: 10, duration: 5 });
      expect(tracker.getPasses("measure")).toHaveLength(0);
    });
  });

  describe("recordArrange", () => {
    it("should record arrange passes", () => {
      tracker.enable();
      tracker.recordArrange({ elementCount: 8, duration: 3 });
      
      const passes = tracker.getPasses("arrange");
      expect(passes).toHaveLength(1);
      expect(passes[0].elementCount).toBe(8);
      expect(passes[0].duration).toBe(3);
    });
  });

  describe("getStats", () => {
    it("should calculate statistics", () => {
      tracker.enable();
      tracker.recordMeasure({ elementCount: 10, duration: 5 });
      tracker.recordMeasure({ elementCount: 20, duration: 10 });
      tracker.recordArrange({ elementCount: 15, duration: 3 });
      
      const stats = tracker.getStats();
      expect(stats.measure.count).toBe(2);
      expect(stats.arrange.count).toBe(1);
      expect(stats.total.count).toBe(3);
      expect(stats.total.totalDuration).toBe(18);
    });
  });

  describe("clear", () => {
    it("should clear all passes", () => {
      tracker.enable();
      tracker.recordMeasure({ elementCount: 10, duration: 5 });
      tracker.recordArrange({ elementCount: 8, duration: 3 });
      
      tracker.clear();
      
      expect(tracker.getPasses()).toHaveLength(0);
    });
  });

  describe("subscribe", () => {
    it("should notify listeners on new pass", () => {
      tracker.enable();
      const listener = vi.fn();
      tracker.subscribe(listener);
      
      tracker.recordMeasure({ elementCount: 10, duration: 5 });
      
      expect(listener).toHaveBeenCalledTimes(1);
    });
  });

  describe("global instance", () => {
    it("should export a global layoutPassTracker instance", () => {
      expect(layoutPassTracker).toBeInstanceOf(LayoutPassTracker);
    });
  });
});

// ============================================================================
// DevtoolsOverlay Tests
// ============================================================================

describe("DevtoolsOverlay", () => {
  describe("constructor", () => {
    it("should create a devtools overlay instance", () => {
      const overlay = new DevtoolsOverlay();
      expect(overlay).toBeInstanceOf(DevtoolsOverlay);
    });
  });

  describe("show/hide", () => {
    it("should track visibility state", () => {
      const overlay = new DevtoolsOverlay();
      
      // Starts not visible (no DOM in test environment)
      expect(overlay.isVisible).toBe(false);
      
      overlay.show();
      // In Node.js, show doesn't change isVisible since there's no container
      // This is expected behavior for Node.js environment
    });

    it("should toggle visibility", () => {
      const overlay = new DevtoolsOverlay();
      overlay.toggle();
      overlay.toggle();
      // Just verify no errors thrown
    });
  });

  describe("selectElement", () => {
    it("should not throw when selecting element", () => {
      const overlay = new DevtoolsOverlay();
      const element = { id: "test-1", constructor: { name: "Button" } };
      
      expect(() => overlay.selectElement(element)).not.toThrow();
    });
  });

  describe("attachToRoot", () => {
    it("should not throw when attaching to root", () => {
      const overlay = new DevtoolsOverlay();
      const root = { id: "root", constructor: { name: "Window" }, logicalChildren: [] };
      
      expect(() => overlay.attachToRoot(root)).not.toThrow();
    });
  });

  describe("showPanel", () => {
    it("should not throw when showing panel", () => {
      const overlay = new DevtoolsOverlay();
      expect(() => overlay.showPanel("tree")).not.toThrow();
      expect(() => overlay.showPanel("properties")).not.toThrow();
      expect(() => overlay.showPanel("bindings")).not.toThrow();
      expect(() => overlay.showPanel("profiler")).not.toThrow();
      expect(() => overlay.showPanel("layout")).not.toThrow();
    });
  });
});

// ============================================================================
// Devtools Integration Tests
// ============================================================================

describe("Devtools", () => {
  describe("constructor", () => {
    it("should create a devtools instance", () => {
      const dt = new Devtools();
      expect(dt).toBeInstanceOf(Devtools);
    });

    it("should have profiler", () => {
      const dt = new Devtools();
      expect(dt.profiler).toBeInstanceOf(Profiler);
    });

    it("should have tree inspector", () => {
      const dt = new Devtools();
      expect(dt.treeInspector).toBeInstanceOf(TreeInspector);
    });

    it("should have binding diagnostics", () => {
      const dt = new Devtools();
      expect(dt.bindingDiagnostics).toBeInstanceOf(BindingDiagnostics);
    });

    it("should have layout pass tracker", () => {
      const dt = new Devtools();
      expect(dt.layoutPassTracker).toBeInstanceOf(LayoutPassTracker);
    });

    it("should have overlay", () => {
      const dt = new Devtools();
      expect(dt.overlay).toBeInstanceOf(DevtoolsOverlay);
    });
  });

  describe("initialize", () => {
    it("should initialize without errors", () => {
      const dt = new Devtools();
      expect(() => dt.initialize()).not.toThrow();
    });

    it("should enable profiler when configured", () => {
      const dt = new Devtools();
      dt.initialize({ enableProfiler: true });
      expect(dt.profiler.isEnabled).toBe(true);
    });
  });

  describe("attach", () => {
    it("should attach to root element", () => {
      const dt = new Devtools();
      dt.initialize();
      const root = { id: "root", constructor: { name: "Window" }, logicalChildren: [] };
      
      expect(() => dt.attach(root)).not.toThrow();
    });
  });

  describe("show/hide/toggle", () => {
    it("should not throw", () => {
      const dt = new Devtools();
      dt.initialize();
      
      expect(() => dt.show()).not.toThrow();
      expect(() => dt.hide()).not.toThrow();
      expect(() => dt.toggle()).not.toThrow();
    });
  });

  describe("exportProfileData", () => {
    it("should return JSON string", () => {
      const dt = new Devtools();
      dt.initialize({ enableProfiler: true });
      dt.profiler.record("test", "op", 5);
      
      const json = dt.exportProfileData();
      expect(typeof json).toBe("string");
      
      const parsed = JSON.parse(json);
      expect(parsed.entries).toBeDefined();
    });
  });

  describe("getDiagnosticsSummary", () => {
    it("should return summary object", () => {
      const dt = new Devtools();
      dt.initialize();
      
      const summary = dt.getDiagnosticsSummary();
      
      expect(summary).toHaveProperty("binding");
      expect(summary).toHaveProperty("layout");
      expect(summary).toHaveProperty("profiler");
    });
  });

  describe("destroy", () => {
    it("should clean up", () => {
      const dt = new Devtools();
      dt.initialize({ enableProfiler: true });
      dt.profiler.record("test", "op", 5);
      
      dt.destroy();
      
      expect(dt.profiler.getEntries()).toHaveLength(0);
    });
  });
});

// ============================================================================
// attachDevtools Helper Tests
// ============================================================================

describe("attachDevtools", () => {
  it("should be a function", () => {
    expect(typeof attachDevtools).toBe("function");
  });

  it("should return the devtools instance", () => {
    const target = { id: "win-1", constructor: { name: "Window" }, logicalChildren: [] };
    const result = attachDevtools(target);
    
    // attachDevtools returns the global devtools instance
    expect(result).toBe(devtools);
  });

  it("should accept config options", () => {
    const target = { id: "win-1", constructor: { name: "Window" }, logicalChildren: [] };
    // Just verify it doesn't throw
    expect(() => attachDevtools(target, { enableProfiler: true })).not.toThrow();
  });
});

// ============================================================================
// Profiler Output Shape Tests (Required by spec)
// ============================================================================

describe("Profiler Output Shape", () => {
  it("should have correct entry shape", () => {
    const prof = new Profiler();
    prof.enable();
    prof.record("render", "component", 5.5, { name: "Button" });
    
    const entries = prof.getEntries();
    
    for (const entry of entries) {
      expect(entry).toHaveProperty("type");
      expect(entry).toHaveProperty("name");
      expect(entry).toHaveProperty("startTime");
      expect(entry).toHaveProperty("duration");
      expect(typeof entry.type).toBe("string");
      expect(typeof entry.name).toBe("string");
      expect(typeof entry.startTime).toBe("number");
      expect(typeof entry.duration).toBe("number");
    }
  });

  it("should have correct stats shape", () => {
    const prof = new Profiler();
    prof.enable();
    prof.record("render", "a", 10);
    prof.record("render", "b", 20);
    
    const stats = prof.getStats();
    
    expect(stats).toHaveProperty("count");
    expect(stats).toHaveProperty("total");
    expect(stats).toHaveProperty("avg");
    expect(stats).toHaveProperty("min");
    expect(stats).toHaveProperty("max");
  });

  it("should export valid JSON", () => {
    const prof = new Profiler();
    prof.enable();
    prof.record("test", "operation", 5);
    
    const json = prof.exportJSON();
    
    // Should not throw
    const parsed = JSON.parse(json);
    expect(parsed.entries).toBeDefined();
    expect(parsed.stats).toBeDefined();
    expect(parsed.timestamp).toBeDefined();
    expect(parsed.config).toBeDefined();
  });
});

// ============================================================================
// Overlay Smoke Tests (Required by spec)
// ============================================================================

describe("Overlay Smoke Tests", () => {
  it("should create overlay without errors", () => {
    expect(() => new DevtoolsOverlay()).not.toThrow();
  });

  it("should show/hide without errors", () => {
    const overlay = new DevtoolsOverlay();
    expect(() => overlay.show()).not.toThrow();
    expect(() => overlay.hide()).not.toThrow();
  });

  it("should select element without errors", () => {
    const overlay = new DevtoolsOverlay();
    const element = { id: "test" };
    expect(() => overlay.selectElement(element)).not.toThrow();
  });

  it("should handle null/undefined gracefully", () => {
    const overlay = new DevtoolsOverlay();
    // Should not throw
    expect(() => overlay.selectElement(null)).not.toThrow();
    expect(() => overlay.attachToRoot(null)).not.toThrow();
  });

  it("should initialize without errors", () => {
    const overlay = new DevtoolsOverlay();
    expect(() => overlay.initialize()).not.toThrow();
    expect(() => overlay.initialize({ theme: "dark" })).not.toThrow();
  });

  it("should toggle without errors", () => {
    const overlay = new DevtoolsOverlay();
    expect(() => overlay.toggle()).not.toThrow();
    expect(() => overlay.toggle()).not.toThrow();
  });

  it("should destroy without errors", () => {
    const overlay = new DevtoolsOverlay();
    overlay.initialize();
    expect(() => overlay.destroy()).not.toThrow();
  });
});
