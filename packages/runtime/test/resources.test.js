import { describe, it, expect, beforeEach } from "vitest";
import {
  ResourceDictionary,
  ApplicationResources,
  ThemeDictionary,
  ThemeManager,
  themeManager,
  StaticResourceExtension,
  DynamicResourceExtension,
} from "../src/resources.js";
import { FrameworkElement } from "../src/logical-tree.js";
import { DependencyPropertyRegistry } from "../src/dependency-property.js";

describe("ResourceDictionary", () => {
  let dict;

  beforeEach(() => {
    dict = new ResourceDictionary();
    DependencyPropertyRegistry.clear();
  });

  it("stores and retrieves resources", () => {
    dict.set("color", "#ff0000");
    expect(dict.get("color")).toBe("#ff0000");
    expect(dict.has("color")).toBe(true);
  });

  it("returns undefined for missing resources", () => {
    expect(dict.get("missing")).toBeUndefined();
    expect(dict.has("missing")).toBe(false);
  });

  it("deletes resources", () => {
    dict.set("temp", "value");
    expect(dict.delete("temp")).toBe(true);
    expect(dict.has("temp")).toBe(false);
    expect(dict.delete("temp")).toBe(false);
  });

  it("clears all resources", () => {
    dict.set("a", 1);
    dict.set("b", 2);
    dict.clear();
    expect(dict.size).toBe(0);
  });

  it("lists keys and entries", () => {
    dict.set("x", 10);
    dict.set("y", 20);
    expect(dict.keys()).toContain("x");
    expect(dict.keys()).toContain("y");
    expect(dict.entries()).toContainEqual(["x", 10]);
  });

  describe("merged dictionaries", () => {
    it("searches merged dictionaries", () => {
      const merged = new ResourceDictionary();
      merged.set("fromMerged", "value");
      dict.addMergedDictionary(merged);

      expect(dict.get("fromMerged")).toBe("value");
    });

    it("local resources override merged", () => {
      const merged = new ResourceDictionary();
      merged.set("key", "merged");
      dict.addMergedDictionary(merged);
      dict.set("key", "local");

      expect(dict.get("key")).toBe("local");
    });

    it("later merged dictionaries win", () => {
      const merged1 = new ResourceDictionary();
      const merged2 = new ResourceDictionary();
      merged1.set("key", "first");
      merged2.set("key", "second");

      dict.addMergedDictionary(merged1);
      dict.addMergedDictionary(merged2);

      expect(dict.get("key")).toBe("second");
    });

    it("removes merged dictionaries", () => {
      const merged = new ResourceDictionary();
      merged.set("key", "value");
      dict.addMergedDictionary(merged);

      expect(dict.removeMergedDictionary(merged)).toBe(true);
      expect(dict.get("key")).toBeUndefined();
    });
  });

  describe("parent chain", () => {
    it("searches parent dictionary", () => {
      const parent = new ResourceDictionary();
      parent.set("inherited", "fromParent");
      dict.setParent(parent);

      expect(dict.get("inherited")).toBe("fromParent");
    });

    it("local overrides parent", () => {
      const parent = new ResourceDictionary();
      parent.set("key", "parent");
      dict.setParent(parent);
      dict.set("key", "local");

      expect(dict.get("key")).toBe("local");
    });
  });

  describe("change notifications", () => {
    it("notifies on resource changes", () => {
      const changes = [];
      dict.addChangeListener((key, newVal) => changes.push({ key, newVal }));

      dict.set("a", 1);
      dict.set("a", 2);

      expect(changes).toEqual([
        { key: "a", newVal: 1 },
        { key: "a", newVal: 2 },
      ]);
    });
  });
});

describe("ApplicationResources", () => {
  beforeEach(() => {
    ApplicationResources.reset();
    DependencyPropertyRegistry.clear();
  });

  it("provides singleton instance", () => {
    const instance1 = ApplicationResources.instance;
    const instance2 = ApplicationResources.instance;
    expect(instance1).toBe(instance2);
  });

  it("stores application-level resources", () => {
    ApplicationResources.instance.set("appColor", "blue");
    expect(ApplicationResources.instance.get("appColor")).toBe("blue");
  });
});

describe("ThemeDictionary and ThemeManager", () => {
  let manager;

  beforeEach(() => {
    manager = new ThemeManager();
  });

  it("registers and retrieves themes", () => {
    const lightTheme = new ThemeDictionary("light");
    lightTheme.set("background", "#ffffff");

    manager.registerTheme(lightTheme);
    expect(manager.getTheme("light")).toBe(lightTheme);
  });

  it("switches themes", () => {
    const light = new ThemeDictionary("light");
    const dark = new ThemeDictionary("dark");
    light.set("bg", "white");
    dark.set("bg", "black");

    manager.registerTheme(light);
    manager.registerTheme(dark);

    manager.setTheme("light");
    expect(manager.currentThemeName).toBe("light");
    expect(manager.getCurrentTheme().get("bg")).toBe("white");

    manager.setTheme("dark");
    expect(manager.currentThemeName).toBe("dark");
    expect(manager.getCurrentTheme().get("bg")).toBe("black");
  });

  it("throws for unregistered theme", () => {
    expect(() => manager.setTheme("missing")).toThrow();
  });

  it("notifies on theme change", () => {
    const light = new ThemeDictionary("light");
    const dark = new ThemeDictionary("dark");
    manager.registerTheme(light);
    manager.registerTheme(dark);

    const changes = [];
    manager.addThemeChangeListener((old, next) => changes.push({ old, next }));

    manager.setTheme("light");
    manager.setTheme("dark");

    expect(changes).toEqual([
      { old: "", next: "light" },
      { old: "light", next: "dark" },
    ]);
  });
});

describe("StaticResourceExtension", () => {
  beforeEach(() => {
    ApplicationResources.reset();
    DependencyPropertyRegistry.clear();
  });

  it("resolves resource from element tree", () => {
    const parent = new FrameworkElement();
    const child = new FrameworkElement();
    parent.addLogicalChild(child);
    parent.resources.set("myKey", "myValue");

    const value = StaticResourceExtension.resolve("myKey", child);
    expect(value).toBe("myValue");
  });

  it("resolves from application resources", () => {
    ApplicationResources.instance.set("appKey", "appValue");
    const element = new FrameworkElement();

    const value = StaticResourceExtension.resolve("appKey", element);
    expect(value).toBe("appValue");
  });

  it("throws for missing resource", () => {
    const element = new FrameworkElement();
    expect(() => StaticResourceExtension.resolve("missing", element)).toThrow();
  });

  it("tryResolve returns found status", () => {
    const element = new FrameworkElement();
    element.resources.set("exists", 42);

    const found = StaticResourceExtension.tryResolve("exists", element);
    const missing = StaticResourceExtension.tryResolve("missing", element);

    expect(found).toEqual({ found: true, value: 42 });
    expect(missing).toEqual({ found: false, value: undefined });
  });
});

describe("DynamicResourceExtension", () => {
  beforeEach(() => {
    DynamicResourceExtension.clearSubscriptions();
    ApplicationResources.reset();
    DependencyPropertyRegistry.clear();
  });

  it("subscribes to resource updates", () => {
    const element = new FrameworkElement();
    element.resources.set("dynamic", "initial");

    let lastValue = null;
    const subscription = DynamicResourceExtension.subscribe("dynamic", element, (v) => {
      lastValue = v;
    });

    expect(lastValue).toBe("initial");

    DynamicResourceExtension.notifyChange("dynamic", "updated");
    expect(lastValue).toBe("updated");

    subscription.dispose();
  });

  it("handles missing initial value", () => {
    const element = new FrameworkElement();
    let callCount = 0;

    DynamicResourceExtension.subscribe("missing", element, () => {
      callCount++;
    });

    // Should not call callback for missing resource
    expect(callCount).toBe(0);
  });
});
