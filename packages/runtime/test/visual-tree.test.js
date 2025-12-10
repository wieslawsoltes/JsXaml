import { describe, it, expect, beforeEach } from "vitest";
import { Visual, UIElement, RoutedEvent, RoutingStrategy } from "../src/visual-tree.js";
import { DependencyPropertyRegistry } from "../src/dependency-property.js";

describe("Visual", () => {
  beforeEach(() => {
    DependencyPropertyRegistry.clear();
  });

  describe("visual tree structure", () => {
    it("adds and tracks visual children", () => {
      const parent = new Visual();
      const child1 = new Visual();
      const child2 = new Visual();

      parent.addVisualChild(child1);
      parent.addVisualChild(child2);

      expect(parent.visualChildrenCount).toBe(2);
      expect(parent.getVisualChild(0)).toBe(child1);
      expect(parent.getVisualChild(1)).toBe(child2);
      expect(child1.visualParent).toBe(parent);
    });

    it("removes visual children", () => {
      const parent = new Visual();
      const child = new Visual();

      parent.addVisualChild(child);
      expect(parent.visualChildrenCount).toBe(1);

      parent.removeVisualChild(child);
      expect(parent.visualChildrenCount).toBe(0);
      expect(child.visualParent).toBeNull();
    });

    it("moves child to new parent", () => {
      const parent1 = new Visual();
      const parent2 = new Visual();
      const child = new Visual();

      parent1.addVisualChild(child);
      parent2.addVisualChild(child);

      expect(parent1.visualChildrenCount).toBe(0);
      expect(parent2.visualChildrenCount).toBe(1);
      expect(child.visualParent).toBe(parent2);
    });

    it("inserts child at specific index", () => {
      const parent = new Visual();
      const child1 = new Visual();
      const child2 = new Visual();
      const child3 = new Visual();

      parent.addVisualChild(child1);
      parent.addVisualChild(child3);
      parent.insertVisualChild(1, child2);

      expect(parent.getVisualChild(0)).toBe(child1);
      expect(parent.getVisualChild(1)).toBe(child2);
      expect(parent.getVisualChild(2)).toBe(child3);
    });
  });

  describe("tree traversal", () => {
    it("finds element by name", () => {
      const root = new Visual();
      const child = new Visual();
      const grandchild = new Visual();

      child.name = "target";
      root.addVisualChild(child);
      child.addVisualChild(grandchild);

      expect(root.findName("target")).toBe(child);
      expect(root.findName("missing")).toBeNull();
    });

    it("walks visual tree depth-first", () => {
      const root = new Visual();
      const child1 = new Visual();
      const child2 = new Visual();
      const grandchild = new Visual();

      root.addVisualChild(child1);
      root.addVisualChild(child2);
      child1.addVisualChild(grandchild);

      const visited = [];
      root.walkVisualTree((v) => {
        visited.push(v);
      });

      expect(visited).toEqual([root, child1, grandchild, child2]);
    });

    it("gets ancestor path", () => {
      const root = new Visual();
      const child = new Visual();
      const grandchild = new Visual();

      root.addVisualChild(child);
      child.addVisualChild(grandchild);

      const path = grandchild.getAncestorPath();
      expect(path).toEqual([root, child, grandchild]);
    });

    it("finds ancestor by type", () => {
      class CustomVisual extends Visual {}
      const root = new CustomVisual();
      const child = new Visual();
      const grandchild = new Visual();

      root.addVisualChild(child);
      child.addVisualChild(grandchild);

      expect(grandchild.findAncestor(CustomVisual)).toBe(root);
      expect(grandchild.findAncestor(UIElement)).toBeNull();
    });
  });

  describe("routed events", () => {
    it("invokes direct event handlers", () => {
      const DirectEvent = RoutedEvent.register("Direct", RoutingStrategy.Direct, Visual);
      const visual = new Visual();
      let handled = false;

      visual.addHandler(DirectEvent, () => {
        handled = true;
      });

      visual.raiseEvent({
        routedEvent: DirectEvent,
        source: visual,
        originalSource: visual,
        handled: false,
      });

      expect(handled).toBe(true);
    });

    it("bubbles events up the tree", () => {
      const BubbleEvent = RoutedEvent.register("Bubble", RoutingStrategy.Bubble, Visual);
      const root = new Visual();
      const child = new Visual();

      root.addVisualChild(child);

      const handledBy = [];
      root.addHandler(BubbleEvent, () => handledBy.push("root"));
      child.addHandler(BubbleEvent, () => handledBy.push("child"));

      child.raiseEvent({
        routedEvent: BubbleEvent,
        source: child,
        originalSource: child,
        handled: false,
      });

      expect(handledBy).toEqual(["child", "root"]);
    });

    it("tunnels events down the tree", () => {
      const TunnelEvent = RoutedEvent.register("Tunnel", RoutingStrategy.Tunnel, Visual);
      const root = new Visual();
      const child = new Visual();

      root.addVisualChild(child);

      const handledBy = [];
      root.addHandler(TunnelEvent, () => handledBy.push("root"));
      child.addHandler(TunnelEvent, () => handledBy.push("child"));

      child.raiseEvent({
        routedEvent: TunnelEvent,
        source: child,
        originalSource: child,
        handled: false,
      });

      expect(handledBy).toEqual(["root", "child"]);
    });

    it("stops propagation when handled", () => {
      const BubbleEvent = RoutedEvent.register("StopBubble", RoutingStrategy.Bubble, Visual);
      const root = new Visual();
      const child = new Visual();

      root.addVisualChild(child);

      const handledBy = [];
      root.addHandler(BubbleEvent, () => handledBy.push("root"));
      child.addHandler(BubbleEvent, (args) => {
        handledBy.push("child");
        args.handled = true;
      });

      child.raiseEvent({
        routedEvent: BubbleEvent,
        source: child,
        originalSource: child,
        handled: false,
      });

      expect(handledBy).toEqual(["child"]);
    });
  });
});

describe("UIElement", () => {
  beforeEach(() => {
    DependencyPropertyRegistry.clear();
  });

  describe("layout properties", () => {
    it("has default size values", () => {
      const element = new UIElement();

      expect(isNaN(element.width)).toBe(true);
      expect(isNaN(element.height)).toBe(true);
      expect(element.minWidth).toBe(0);
      expect(element.minHeight).toBe(0);
      expect(element.maxWidth).toBe(Infinity);
      expect(element.maxHeight).toBe(Infinity);
    });

    it("has default margin", () => {
      const element = new UIElement();
      expect(element.margin).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    });

    it("has default visibility and enabled state", () => {
      const element = new UIElement();
      expect(element.visibility).toBe("Visible");
      expect(element.isEnabled).toBe(true);
    });
  });

  describe("measure", () => {
    it("returns zero for collapsed elements", () => {
      const element = new UIElement();
      element.visibility = "Collapsed";

      const size = element.measure({ width: 100, height: 100 });
      expect(size).toEqual({ width: 0, height: 0 });
    });

    it("accounts for margin in desired size", () => {
      const element = new UIElement();
      element.margin = { top: 10, right: 10, bottom: 10, left: 10 };

      const size = element.measure({ width: 100, height: 100 });
      expect(size.width).toBeGreaterThanOrEqual(20);
      expect(size.height).toBeGreaterThanOrEqual(20);
    });

    it("respects explicit size", () => {
      const element = new UIElement();
      element.width = 50;
      element.height = 30;
      element.margin = { top: 5, right: 5, bottom: 5, left: 5 };

      const size = element.measure({ width: 100, height: 100 });
      expect(size).toEqual({ width: 60, height: 40 });
    });
  });

  describe("arrange", () => {
    it("sets render bounds", () => {
      const element = new UIElement();
      element.measure({ width: 100, height: 100 });
      element.arrange({ x: 10, y: 10, width: 80, height: 80 });

      expect(element.renderBounds).toEqual({ x: 10, y: 10, width: 80, height: 80 });
    });

    it("accounts for margin in arrangement", () => {
      const element = new UIElement();
      element.margin = { top: 10, right: 10, bottom: 10, left: 10 };
      element.measure({ width: 100, height: 100 });
      element.arrange({ x: 0, y: 0, width: 100, height: 100 });

      expect(element.renderBounds.x).toBe(10);
      expect(element.renderBounds.y).toBe(10);
      expect(element.renderBounds.width).toBe(80);
      expect(element.renderBounds.height).toBe(80);
    });
  });

  describe("invalidation", () => {
    it("invalidates measure and arrange", () => {
      const element = new UIElement();
      element.measure({ width: 100, height: 100 });
      element.arrange({ x: 0, y: 0, width: 100, height: 100 });

      expect(element.isMeasureValid).toBe(true);
      expect(element.isArrangeValid).toBe(true);

      element.invalidateMeasure();
      expect(element.isMeasureValid).toBe(false);
      expect(element.isArrangeValid).toBe(false);
    });

    it("propagates invalidation to parent", () => {
      const parent = new UIElement();
      const child = new UIElement();
      parent.addVisualChild(child);

      parent.measure({ width: 200, height: 200 });
      parent.arrange({ x: 0, y: 0, width: 200, height: 200 });

      child.invalidateMeasure();
      expect(parent.isMeasureValid).toBe(false);
    });
  });
});
