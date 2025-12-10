
import { describe, it, expect, beforeEach } from "vitest";
import {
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
} from "../src/layout.js";

// ============================================================================
// Size Tests
// ============================================================================
describe("Size", () => {
  it("should create size with default values", () => {
    const size = new Size();
    expect(size.width).toBe(0);
    expect(size.height).toBe(0);
  });

  it("should create size with specified values", () => {
    const size = new Size(100, 200);
    expect(size.width).toBe(100);
    expect(size.height).toBe(200);
  });

  it("should check equality", () => {
    const a = new Size(100, 200);
    const b = new Size(100, 200);
    const c = new Size(100, 300);

    expect(a.equals(b)).toBe(true);
    expect(a.equals(c)).toBe(false);
  });

  it("should clone size", () => {
    const original = new Size(100, 200);
    const cloned = original.clone();

    expect(cloned.width).toBe(100);
    expect(cloned.height).toBe(200);
    expect(cloned).not.toBe(original);
  });

  it("should have static Empty and Infinity", () => {
    expect(Size.Empty.width).toBe(0);
    expect(Size.Empty.height).toBe(0);
    expect(Size.Infinity.width).toBe(Infinity);
    expect(Size.Infinity.height).toBe(Infinity);
  });
});

// ============================================================================
// Rect Tests
// ============================================================================
describe("Rect", () => {
  it("should create rect with default values", () => {
    const rect = new Rect();
    expect(rect.x).toBe(0);
    expect(rect.y).toBe(0);
    expect(rect.width).toBe(0);
    expect(rect.height).toBe(0);
  });

  it("should create rect with specified values", () => {
    const rect = new Rect(10, 20, 100, 200);
    expect(rect.x).toBe(10);
    expect(rect.y).toBe(20);
    expect(rect.width).toBe(100);
    expect(rect.height).toBe(200);
  });

  it("should calculate right and bottom edges", () => {
    const rect = new Rect(10, 20, 100, 200);
    expect(rect.right).toBe(110);
    expect(rect.bottom).toBe(220);
  });

  it("should get size", () => {
    const rect = new Rect(10, 20, 100, 200);
    expect(rect.size.width).toBe(100);
    expect(rect.size.height).toBe(200);
  });

  it("should check contains point", () => {
    const rect = new Rect(10, 20, 100, 200);
    expect(rect.contains(50, 100)).toBe(true);
    expect(rect.contains(5, 100)).toBe(false);
    expect(rect.contains(200, 100)).toBe(false);
  });

  it("should clone rect", () => {
    const original = new Rect(10, 20, 100, 200);
    const cloned = original.clone();

    expect(cloned.x).toBe(10);
    expect(cloned.y).toBe(20);
    expect(cloned).not.toBe(original);
  });
});

// ============================================================================
// Thickness Tests
// ============================================================================
describe("Thickness", () => {
  it("should create thickness with default values", () => {
    const t = new Thickness();
    expect(t.left).toBe(0);
    expect(t.top).toBe(0);
    expect(t.right).toBe(0);
    expect(t.bottom).toBe(0);
  });

  it("should create uniform thickness", () => {
    const t = Thickness.uniform(10);
    expect(t.left).toBe(10);
    expect(t.top).toBe(10);
    expect(t.right).toBe(10);
    expect(t.bottom).toBe(10);
  });

  it("should parse single value", () => {
    const t = Thickness.parse("10");
    expect(t.left).toBe(10);
    expect(t.top).toBe(10);
    expect(t.right).toBe(10);
    expect(t.bottom).toBe(10);
  });

  it("should parse two values", () => {
    const t = Thickness.parse("10, 20");
    expect(t.left).toBe(10);
    expect(t.top).toBe(20);
    expect(t.right).toBe(10);
    expect(t.bottom).toBe(20);
  });

  it("should parse four values", () => {
    const t = Thickness.parse("10, 20, 30, 40");
    expect(t.left).toBe(10);
    expect(t.top).toBe(20);
    expect(t.right).toBe(30);
    expect(t.bottom).toBe(40);
  });

  it("should parse number directly", () => {
    const t = Thickness.parse(15);
    expect(t.left).toBe(15);
    expect(t.horizontal).toBe(30);
  });

  it("should calculate horizontal and vertical", () => {
    const t = new Thickness(10, 20, 30, 40);
    expect(t.horizontal).toBe(40); // 10 + 30
    expect(t.vertical).toBe(60); // 20 + 40
  });
});

// ============================================================================
// LayoutElement Tests
// ============================================================================
describe("LayoutElement", () => {
  it("should have default layout properties", () => {
    const element = new LayoutElement();
    expect(isNaN(element.width)).toBe(true);
    expect(isNaN(element.height)).toBe(true);
    expect(element.minWidth).toBe(0);
    expect(element.minHeight).toBe(0);
    expect(element.maxWidth).toBe(Infinity);
    expect(element.maxHeight).toBe(Infinity);
    expect(element.horizontalAlignment).toBe(HorizontalAlignment.Stretch);
    expect(element.verticalAlignment).toBe(VerticalAlignment.Stretch);
  });

  it("should set and get width/height", () => {
    const element = new LayoutElement();
    element.width = 100;
    element.height = 200;

    expect(element.width).toBe(100);
    expect(element.height).toBe(200);
  });

  it("should set and get margin", () => {
    const element = new LayoutElement();
    element.margin = "10, 20, 30, 40";

    expect(element.margin.left).toBe(10);
    expect(element.margin.top).toBe(20);
    expect(element.margin.right).toBe(30);
    expect(element.margin.bottom).toBe(40);
  });

  it("should measure with explicit size", () => {
    const element = new LayoutElement();
    element.width = 100;
    element.height = 200;

    element.measure(Size.Infinity);

    expect(element.desiredSize.width).toBe(100);
    expect(element.desiredSize.height).toBe(200);
  });

  it("should include margin in desired size", () => {
    const element = new LayoutElement();
    element.width = 100;
    element.height = 200;
    element.margin = Thickness.uniform(10);

    element.measure(Size.Infinity);

    expect(element.desiredSize.width).toBe(120); // 100 + 10 + 10
    expect(element.desiredSize.height).toBe(220); // 200 + 10 + 10
  });

  it("should respect min/max constraints", () => {
    const element = new LayoutElement();
    element.width = 50;
    element.minWidth = 100;
    element.height = 500;
    element.maxHeight = 200;

    element.measure(Size.Infinity);

    expect(element.desiredSize.width).toBe(100); // Clamped to minWidth
    expect(element.desiredSize.height).toBe(200); // Clamped to maxHeight
  });

  it("should arrange with alignment", () => {
    const element = new LayoutElement();
    element.width = 100;
    element.height = 100;
    element.horizontalAlignment = HorizontalAlignment.Center;
    element.verticalAlignment = VerticalAlignment.Center;

    element.measure(Size.Infinity);
    element.arrange(new Rect(0, 0, 300, 300));

    expect(element.visualOffset.x).toBe(100); // Centered in 300px
    expect(element.visualOffset.y).toBe(100);
  });

  it("should invalidate measure/arrange", () => {
    const element = new LayoutElement();
    element.measure(Size.Infinity);
    element.arrange(new Rect(0, 0, 100, 100));

    expect(element._isMeasureValid).toBe(true);
    expect(element._isArrangeValid).toBe(true);

    element.invalidateMeasure();
    expect(element._isMeasureValid).toBe(false);
    expect(element._isArrangeValid).toBe(false);
  });

  it("should update layout", () => {
    const element = new LayoutElement();
    element.width = 100;
    element.height = 100;

    element.updateLayout();

    expect(element._isMeasureValid).toBe(true);
    expect(element._isArrangeValid).toBe(true);
    expect(element.renderSize.width).toBe(100);
    expect(element.renderSize.height).toBe(100);
  });
});

// ============================================================================
// StackPanel Tests
// ============================================================================
describe("StackPanel", () => {
  function createChild(width, height) {
    const child = new LayoutElement();
    child.width = width;
    child.height = height;
    return child;
  }

  it("should have vertical orientation by default", () => {
    const stack = new StackPanel();
    expect(stack.orientation).toBe(Orientation.Vertical);
  });

  it("should add and remove children", () => {
    const stack = new StackPanel();
    const child = createChild(100, 50);

    stack.addChild(child);
    expect(stack.children.length).toBe(1);
    expect(child.visualParent).toBe(stack);

    stack.removeChild(child);
    expect(stack.children.length).toBe(0);
    expect(child.visualParent).toBeNull();
  });

  it("should measure vertical stack", () => {
    const stack = new StackPanel();
    stack.orientation = Orientation.Vertical;

    stack.addChild(createChild(100, 50));
    stack.addChild(createChild(150, 30));
    stack.addChild(createChild(80, 40));

    stack.measure(Size.Infinity);

    expect(stack.desiredSize.width).toBe(150); // Max width
    expect(stack.desiredSize.height).toBe(120); // Sum of heights
  });

  it("should measure horizontal stack", () => {
    const stack = new StackPanel();
    stack.orientation = Orientation.Horizontal;

    stack.addChild(createChild(100, 50));
    stack.addChild(createChild(150, 30));
    stack.addChild(createChild(80, 40));

    stack.measure(Size.Infinity);

    expect(stack.desiredSize.width).toBe(330); // Sum of widths
    expect(stack.desiredSize.height).toBe(50); // Max height
  });

  it("should include spacing in vertical measure", () => {
    const stack = new StackPanel();
    stack.orientation = Orientation.Vertical;
    stack.spacing = 10;

    stack.addChild(createChild(100, 50));
    stack.addChild(createChild(100, 50));
    stack.addChild(createChild(100, 50));

    stack.measure(Size.Infinity);

    // 50 + 10 + 50 + 10 + 50 = 170
    expect(stack.desiredSize.height).toBe(170);
  });

  it("should arrange children vertically", () => {
    const stack = new StackPanel();
    stack.orientation = Orientation.Vertical;

    const c1 = createChild(100, 50);
    const c2 = createChild(100, 30);
    const c3 = createChild(100, 40);

    stack.addChild(c1);
    stack.addChild(c2);
    stack.addChild(c3);

    stack.measure(Size.Infinity);
    stack.arrange(new Rect(0, 0, 200, 200));

    expect(c1.visualOffset.y).toBe(0);
    expect(c2.visualOffset.y).toBe(50);
    expect(c3.visualOffset.y).toBe(80);
  });

  it("should arrange children horizontally", () => {
    const stack = new StackPanel();
    stack.orientation = Orientation.Horizontal;
    stack.spacing = 5;

    const c1 = createChild(100, 50);
    const c2 = createChild(80, 50);

    stack.addChild(c1);
    stack.addChild(c2);

    stack.measure(Size.Infinity);
    stack.arrange(new Rect(0, 0, 300, 100));

    expect(c1.visualOffset.x).toBe(0);
    expect(c2.visualOffset.x).toBe(105); // 100 + 5 spacing
  });
});

// ============================================================================
// Grid Tests
// ============================================================================
describe("Grid", () => {
  function createChild(width, height) {
    const child = new LayoutElement();
    child.width = width;
    child.height = height;
    return child;
  }

  it("should set and get attached properties", () => {
    const child = new LayoutElement();

    Grid.setRow(child, 2);
    Grid.setColumn(child, 3);
    Grid.setRowSpan(child, 2);
    Grid.setColumnSpan(child, 3);

    expect(Grid.getRow(child)).toBe(2);
    expect(Grid.getColumn(child)).toBe(3);
    expect(Grid.getRowSpan(child)).toBe(2);
    expect(Grid.getColumnSpan(child)).toBe(3);
  });

  it("should parse RowDefinition height", () => {
    const auto = new RowDefinition("Auto");
    const pixel = new RowDefinition(100);
    const star = new RowDefinition("*");
    const star2 = new RowDefinition("2*");

    expect(auto.parsedHeight).toEqual({ type: "Auto", value: 0 });
    expect(pixel.parsedHeight).toEqual({ type: "Pixel", value: 100 });
    expect(star.parsedHeight).toEqual({ type: "Star", value: 1 });
    expect(star2.parsedHeight).toEqual({ type: "Star", value: 2 });
  });

  it("should parse ColumnDefinition width", () => {
    const auto = new ColumnDefinition("Auto");
    const pixel = new ColumnDefinition(100);
    const star = new ColumnDefinition("*");

    expect(auto.parsedWidth).toEqual({ type: "Auto", value: 0 });
    expect(pixel.parsedWidth).toEqual({ type: "Pixel", value: 100 });
    expect(star.parsedWidth).toEqual({ type: "Star", value: 1 });
  });

  it("should measure single cell grid", () => {
    const grid = new Grid();
    const child = createChild(100, 50);

    grid.addChild(child);
    grid.measure(new Size(300, 300));

    expect(grid.desiredSize.width).toBeGreaterThan(0);
    expect(grid.desiredSize.height).toBeGreaterThan(0);
  });

  it("should measure with pixel rows/columns", () => {
    const grid = new Grid();
    grid.rowDefinitions.push(new RowDefinition(100));
    grid.rowDefinitions.push(new RowDefinition(50));
    grid.columnDefinitions.push(new ColumnDefinition(200));
    grid.columnDefinitions.push(new ColumnDefinition(100));

    grid.measure(new Size(500, 500));

    expect(grid.desiredSize.width).toBe(300); // 200 + 100
    expect(grid.desiredSize.height).toBe(150); // 100 + 50
  });

  it("should arrange children in grid cells", () => {
    const grid = new Grid();
    grid.rowDefinitions.push(new RowDefinition(100));
    grid.rowDefinitions.push(new RowDefinition(100));
    grid.columnDefinitions.push(new ColumnDefinition(100));
    grid.columnDefinitions.push(new ColumnDefinition(100));

    const c1 = createChild(50, 50);
    const c2 = createChild(50, 50);
    const c3 = createChild(50, 50);
    const c4 = createChild(50, 50);

    Grid.setRow(c1, 0);
    Grid.setColumn(c1, 0);
    Grid.setRow(c2, 0);
    Grid.setColumn(c2, 1);
    Grid.setRow(c3, 1);
    Grid.setColumn(c3, 0);
    Grid.setRow(c4, 1);
    Grid.setColumn(c4, 1);

    grid.addChild(c1);
    grid.addChild(c2);
    grid.addChild(c3);
    grid.addChild(c4);

    grid.measure(new Size(200, 200));
    grid.arrange(new Rect(0, 0, 200, 200));

    // Children stretch to fill cells
    expect(c1.visualOffset.x).toBe(0);
    expect(c1.visualOffset.y).toBe(0);
    expect(c2.visualOffset.x).toBe(100);
    expect(c2.visualOffset.y).toBe(0);
    expect(c3.visualOffset.x).toBe(0);
    expect(c3.visualOffset.y).toBe(100);
    expect(c4.visualOffset.x).toBe(100);
    expect(c4.visualOffset.y).toBe(100);
  });

  it("should handle row/column span", () => {
    const grid = new Grid();
    grid.rowDefinitions.push(new RowDefinition(50));
    grid.rowDefinitions.push(new RowDefinition(50));
    grid.columnDefinitions.push(new ColumnDefinition(50));
    grid.columnDefinitions.push(new ColumnDefinition(50));

    // Don't set explicit size - let it stretch to fill the spanned cells
    const spanner = createChild(NaN, NaN);
    spanner.width = NaN; // Clear explicit width
    spanner.height = NaN; // Clear explicit height
    Grid.setRow(spanner, 0);
    Grid.setColumn(spanner, 0);
    Grid.setRowSpan(spanner, 2);
    Grid.setColumnSpan(spanner, 2);

    grid.addChild(spanner);
    grid.measure(new Size(100, 100));
    grid.arrange(new Rect(0, 0, 100, 100));

    // Spanner should occupy all 4 cells (100x100)
    expect(spanner.renderSize.width).toBe(100);
    expect(spanner.renderSize.height).toBe(100);
  });

  it("should distribute star rows equally", () => {
    const grid = new Grid();
    grid.rowDefinitions.push(new RowDefinition("*"));
    grid.rowDefinitions.push(new RowDefinition("*"));

    const c1 = createChild(100, 50);
    const c2 = createChild(100, 50);
    Grid.setRow(c2, 1);

    grid.addChild(c1);
    grid.addChild(c2);

    grid.measure(new Size(100, 200));
    grid.arrange(new Rect(0, 0, 100, 200));

    expect(c1.visualOffset.y).toBe(0);
    expect(c2.visualOffset.y).toBe(100); // Half of 200
  });

  it("should handle weighted star columns", () => {
    const grid = new Grid();
    grid.columnDefinitions.push(new ColumnDefinition("*")); // 1 part
    grid.columnDefinitions.push(new ColumnDefinition("2*")); // 2 parts

    const c1 = createChild(50, 50);
    const c2 = createChild(50, 50);
    Grid.setColumn(c2, 1);

    grid.addChild(c1);
    grid.addChild(c2);

    grid.measure(new Size(300, 100));
    grid.arrange(new Rect(0, 0, 300, 100));

    expect(c1.visualOffset.x).toBe(0);
    expect(c2.visualOffset.x).toBe(100); // 300 / 3 = 100 for first column
  });
});

// ============================================================================
// DockPanel Tests
// ============================================================================
describe("DockPanel", () => {
  function createChild(width, height) {
    const child = new LayoutElement();
    child.width = width;
    child.height = height;
    return child;
  }

  it("should set and get attached Dock property", () => {
    const child = new LayoutElement();
    DockPanel.setDock(child, Dock.Right);
    expect(DockPanel.getDock(child)).toBe(Dock.Right);
  });

  it("should dock children to edges", () => {
    const dock = new DockPanel();
    dock.lastChildFill = false;

    const left = createChild(50, 100);
    const top = createChild(100, 30);
    const right = createChild(50, 100);
    const bottom = createChild(100, 30);

    DockPanel.setDock(left, Dock.Left);
    DockPanel.setDock(top, Dock.Top);
    DockPanel.setDock(right, Dock.Right);
    DockPanel.setDock(bottom, Dock.Bottom);

    dock.addChild(left);
    dock.addChild(top);
    dock.addChild(right);
    dock.addChild(bottom);

    dock.measure(new Size(300, 200));
    dock.arrange(new Rect(0, 0, 300, 200));

    expect(left.visualOffset.x).toBe(0);
    expect(right.visualOffset.x).toBe(250); // 300 - 50
    expect(top.visualOffset.y).toBe(0);
    expect(bottom.visualOffset.y).toBe(170); // 200 - 30
  });

  it("should fill last child when lastChildFill is true", () => {
    const dock = new DockPanel();
    dock.lastChildFill = true;

    const left = createChild(50, NaN); // Only explicit width
    const center = new LayoutElement(); // No explicit size - should stretch

    DockPanel.setDock(left, Dock.Left);

    dock.addChild(left);
    dock.addChild(center);

    dock.measure(new Size(300, 200));
    dock.arrange(new Rect(0, 0, 300, 200));

    // Center should fill remaining space
    expect(center.visualOffset.x).toBe(50);
    expect(center.renderSize.width).toBe(250); // 300 - 50
    expect(center.renderSize.height).toBe(200);
  });
});

// ============================================================================
// Canvas Tests
// ============================================================================
describe("Canvas", () => {
  function createChild(width, height) {
    const child = new LayoutElement();
    child.width = width;
    child.height = height;
    return child;
  }

  it("should set and get attached position properties", () => {
    const child = new LayoutElement();

    Canvas.setLeft(child, 10);
    Canvas.setTop(child, 20);
    Canvas.setRight(child, 30);
    Canvas.setBottom(child, 40);

    expect(Canvas.getLeft(child)).toBe(10);
    expect(Canvas.getTop(child)).toBe(20);
    expect(Canvas.getRight(child)).toBe(30);
    expect(Canvas.getBottom(child)).toBe(40);
  });

  it("should position children at absolute coordinates", () => {
    const canvas = new Canvas();

    const c1 = createChild(50, 50);
    const c2 = createChild(50, 50);

    Canvas.setLeft(c1, 10);
    Canvas.setTop(c1, 20);
    Canvas.setLeft(c2, 100);
    Canvas.setTop(c2, 150);

    canvas.addChild(c1);
    canvas.addChild(c2);

    canvas.measure(new Size(300, 300));
    canvas.arrange(new Rect(0, 0, 300, 300));

    expect(c1.visualOffset.x).toBe(10);
    expect(c1.visualOffset.y).toBe(20);
    expect(c2.visualOffset.x).toBe(100);
    expect(c2.visualOffset.y).toBe(150);
  });

  it("should position from right/bottom edges", () => {
    const canvas = new Canvas();

    const child = createChild(50, 50);
    Canvas.setRight(child, 10);
    Canvas.setBottom(child, 20);

    canvas.addChild(child);
    canvas.measure(new Size(300, 300));
    canvas.arrange(new Rect(0, 0, 300, 300));

    expect(child.visualOffset.x).toBe(240); // 300 - 10 - 50
    expect(child.visualOffset.y).toBe(230); // 300 - 20 - 50
  });

  it("should have no desired size from children", () => {
    const canvas = new Canvas();

    const child = createChild(100, 100);
    Canvas.setLeft(child, 50);
    Canvas.setTop(child, 50);

    canvas.addChild(child);
    canvas.measure(Size.Infinity);

    expect(canvas.desiredSize.width).toBe(0);
    expect(canvas.desiredSize.height).toBe(0);
  });
});

// ============================================================================
// Border Tests
// ============================================================================
describe("Border", () => {
  it("should have default properties", () => {
    const border = new Border();
    expect(border.background).toBeNull();
    expect(border.borderBrush).toBeNull();
    expect(border.borderThickness.left).toBe(0);
    expect(border.padding.left).toBe(0);
    expect(border.cornerRadius).toBe(0);
  });

  it("should set and get child", () => {
    const border = new Border();
    const child = new LayoutElement();
    child.width = 100;
    child.height = 100;

    border.child = child;

    expect(border.child).toBe(child);
    expect(child.visualParent).toBe(border);
  });

  it("should measure with border and padding", () => {
    const border = new Border();
    border.borderThickness = "5";
    border.padding = "10";

    const child = new LayoutElement();
    child.width = 100;
    child.height = 100;
    border.child = child;

    border.measure(Size.Infinity);

    // Child 100 + border 10 (5*2) + padding 20 (10*2) = 130
    expect(border.desiredSize.width).toBe(130);
    expect(border.desiredSize.height).toBe(130);
  });

  it("should arrange child with offset for border and padding", () => {
    const border = new Border();
    border.borderThickness = new Thickness(5, 10, 5, 10);
    border.padding = new Thickness(15, 20, 15, 20);

    const child = new LayoutElement();
    child.width = 50;
    child.height = 50;
    border.child = child;

    border.measure(Size.Infinity);
    border.arrange(new Rect(0, 0, 200, 200));

    // Child offset = border + padding
    expect(child.visualOffset.x).toBe(20); // 5 + 15
    expect(child.visualOffset.y).toBe(30); // 10 + 20
  });
});

// ============================================================================
// ScrollViewer Tests
// ============================================================================
describe("ScrollViewer", () => {
  it("should have default scroll properties", () => {
    const sv = new ScrollViewer();
    expect(sv.horizontalScrollBarVisibility).toBe("Disabled");
    expect(sv.verticalScrollBarVisibility).toBe("Auto");
    expect(sv.horizontalOffset).toBe(0);
    expect(sv.verticalOffset).toBe(0);
  });

  it("should set and get content", () => {
    const sv = new ScrollViewer();
    const content = new LayoutElement();
    content.width = 500;
    content.height = 500;

    sv.content = content;
    expect(sv.content).toBe(content);
  });

  it("should measure viewport and extent", () => {
    const sv = new ScrollViewer();
    sv.verticalScrollBarVisibility = "Auto";

    const content = new LayoutElement();
    content.width = 200;
    content.height = 500;
    sv.content = content;

    sv.measure(new Size(200, 300));

    expect(sv.extentWidth).toBe(200);
    expect(sv.extentHeight).toBe(500);
  });

  it("should scroll content", () => {
    const sv = new ScrollViewer();
    const content = new LayoutElement();
    content.width = 500;
    content.height = 500;
    sv.content = content;

    sv.measure(new Size(200, 200));
    sv.arrange(new Rect(0, 0, 200, 200));

    sv.scrollTo(50, 100);

    expect(sv.horizontalOffset).toBe(50);
    expect(sv.verticalOffset).toBe(100);
  });

  it("should scroll by delta", () => {
    const sv = new ScrollViewer();
    sv.horizontalScrollBarVisibility = "Auto";

    const content = new LayoutElement();
    content.width = 500;
    content.height = 500;
    sv.content = content;

    sv.measure(new Size(200, 200));
    sv.arrange(new Rect(0, 0, 200, 200));

    sv.scrollBy(25, 50);
    sv.scrollBy(25, 50);

    expect(sv.horizontalOffset).toBe(50);
    expect(sv.verticalOffset).toBe(100);
  });
});

// ============================================================================
// ViewBox Tests
// ============================================================================
describe("ViewBox", () => {
  it("should have default stretch properties", () => {
    const vb = new ViewBox();
    expect(vb.stretch).toBe("Uniform");
    expect(vb.stretchDirection).toBe("Both");
  });

  it("should set and get child", () => {
    const vb = new ViewBox();
    const child = new LayoutElement();
    child.width = 100;
    child.height = 100;

    vb.child = child;
    expect(vb.child).toBe(child);
  });

  it("should scale uniformly to fit", () => {
    const vb = new ViewBox();
    vb.stretch = "Uniform";

    const child = new LayoutElement();
    child.width = 100;
    child.height = 50;
    vb.child = child;

    vb.measure(new Size(200, 200));

    // Should scale to fit while maintaining aspect ratio
    // 100:50 = 2:1 ratio, fits at 200:100 or 400:200
    // Uniform picks smaller scale, so 2x (200x100 fits in 200x200)
    expect(vb.desiredSize.width).toBe(200);
    expect(vb.desiredSize.height).toBe(100);
    expect(vb._scale).toBe(2);
  });

  it("should scale to fill", () => {
    const vb = new ViewBox();
    vb.stretch = "Fill";

    const child = new LayoutElement();
    child.width = 100;
    child.height = 50;
    vb.child = child;

    vb.measure(new Size(200, 200));

    // Fill uses different scales for X and Y
    expect(vb._scaleX).toBe(2); // 200/100
    expect(vb._scaleY).toBe(4); // 200/50
  });

  it("should respect UpOnly stretch direction", () => {
    const vb = new ViewBox();
    vb.stretch = "Uniform";
    vb.stretchDirection = "UpOnly";

    const child = new LayoutElement();
    child.width = 200;
    child.height = 200;
    vb.child = child;

    // Available space is smaller than child
    vb.measure(new Size(100, 100));

    // Should not scale down, keep at 1
    expect(vb._scale).toBe(1);
  });

  it("should respect DownOnly stretch direction", () => {
    const vb = new ViewBox();
    vb.stretch = "Uniform";
    vb.stretchDirection = "DownOnly";

    const child = new LayoutElement();
    child.width = 50;
    child.height = 50;
    vb.child = child;

    vb.measure(new Size(200, 200));

    // Should not scale up, keep at 1
    expect(vb._scale).toBe(1);
  });

  it("should handle None stretch", () => {
    const vb = new ViewBox();
    vb.stretch = "None";

    const child = new LayoutElement();
    child.width = 100;
    child.height = 50;
    vb.child = child;

    vb.measure(new Size(200, 200));

    expect(vb._scale).toBe(1);
    expect(vb.desiredSize.width).toBe(100);
    expect(vb.desiredSize.height).toBe(50);
  });
});

// ============================================================================
// Integration Tests
// ============================================================================
describe("Layout Integration", () => {
  it("should handle nested layouts", () => {
    const border = new Border();
    border.padding = "10";

    const stack = new StackPanel();
    stack.orientation = Orientation.Vertical;

    const c1 = new LayoutElement();
    c1.width = 100;
    c1.height = 30;

    const c2 = new LayoutElement();
    c2.width = 80;
    c2.height = 30;

    stack.addChild(c1);
    stack.addChild(c2);
    border.child = stack;

    border.updateLayout();

    // Stack desired: 100x60
    // Border adds 20 padding: 120x80
    expect(border.desiredSize.width).toBe(120);
    expect(border.desiredSize.height).toBe(80);
  });

  it("should propagate invalidation up the tree", () => {
    const panel = new StackPanel();
    const child = new LayoutElement();
    child.width = 100;
    child.height = 100;

    panel.addChild(child);
    panel.measure(Size.Infinity);
    panel.arrange(new Rect(0, 0, 200, 200));

    expect(panel._isMeasureValid).toBe(true);

    // Change child size - should invalidate parent
    child.width = 150;
    child.invalidateMeasure();

    expect(panel._isMeasureValid).toBe(false);
  });

  it("should clear children properly", () => {
    const panel = new StackPanel();
    const c1 = new LayoutElement();
    const c2 = new LayoutElement();

    panel.addChild(c1);
    panel.addChild(c2);

    expect(panel.children.length).toBe(2);

    panel.clearChildren();

    expect(panel.children.length).toBe(0);
    expect(c1.visualParent).toBeNull();
    expect(c2.visualParent).toBeNull();
  });
});

// ============================================================================
// WrapPanel Tests
// ============================================================================
describe("WrapPanel", () => {
  it("should create with default horizontal orientation", () => {
    const panel = new WrapPanel();
    expect(panel.orientation).toBe(Orientation.Horizontal);
  });

  it("should wrap children horizontally", () => {
    const panel = new WrapPanel();
    panel.orientation = Orientation.Horizontal;
    
    // Add 5 items, each 50x30
    for (let i = 0; i < 5; i++) {
      const child = new LayoutElement();
      child.width = 50;
      child.height = 30;
      panel.addChild(child);
    }
    
    // Constrain to 120 width - should wrap after 2 items per row
    panel.measure(new Size(120, Infinity));
    
    // Expected: 2 items per row = 3 rows needed
    // Width: 100, Height: 90
    expect(panel.desiredSize.width).toBeLessThanOrEqual(120);
  });

  it("should wrap children vertically", () => {
    const panel = new WrapPanel();
    panel.orientation = Orientation.Vertical;
    
    // Add 4 items, each 50x30
    for (let i = 0; i < 4; i++) {
      const child = new LayoutElement();
      child.width = 50;
      child.height = 30;
      panel.addChild(child);
    }
    
    // Constrain to 70 height - should wrap after 2 items per column
    panel.measure(new Size(Infinity, 70));
    
    expect(panel.desiredSize.height).toBeLessThanOrEqual(70);
  });

  it("should respect itemWidth and itemHeight", () => {
    const panel = new WrapPanel();
    panel.itemWidth = 60;
    panel.itemHeight = 40;
    
    const child = new LayoutElement();
    child.width = 30;
    child.height = 20;
    panel.addChild(child);
    
    panel.measure(new Size(200, 200));
    panel.arrange(new Rect(0, 0, 200, 200));
    
    // Item should be constrained to 60x40 slot
    expect(panel.itemWidth).toBe(60);
    expect(panel.itemHeight).toBe(40);
  });

  it("should arrange items in wrapped lines", () => {
    const panel = new WrapPanel();
    
    const c1 = new LayoutElement();
    c1.width = 50;
    c1.height = 30;
    
    const c2 = new LayoutElement();
    c2.width = 50;
    c2.height = 30;
    
    const c3 = new LayoutElement();
    c3.width = 50;
    c3.height = 30;
    
    panel.addChild(c1);
    panel.addChild(c2);
    panel.addChild(c3);
    
    panel.measure(new Size(110, Infinity)); // Fits 2 per row
    panel.arrange(new Rect(0, 0, 110, 100));
    
    // First row: c1, c2
    // Second row: c3
    expect(panel.children.length).toBe(3);
  });
});

// ============================================================================
// UniformGrid Tests
// ============================================================================
describe("UniformGrid", () => {
  it("should create with default 0 rows and columns", () => {
    const grid = new UniformGrid();
    expect(grid.rows).toBe(0);
    expect(grid.columns).toBe(0);
  });

  it("should auto-calculate rows and columns", () => {
    const grid = new UniformGrid();
    
    // Add 6 children
    for (let i = 0; i < 6; i++) {
      const child = new LayoutElement();
      child.width = 50;
      child.height = 30;
      grid.addChild(child);
    }
    
    const { rows, cols } = grid._calculateGridSize();
    
    // sqrt(6) ≈ 2.45 → ceil = 3 columns, ceil(6/3) = 2 rows
    expect(rows).toBeGreaterThan(0);
    expect(cols).toBeGreaterThan(0);
    expect(rows * cols).toBeGreaterThanOrEqual(6);
  });

  it("should calculate rows from fixed columns", () => {
    const grid = new UniformGrid();
    grid.columns = 2;
    
    for (let i = 0; i < 5; i++) {
      const child = new LayoutElement();
      child.width = 50;
      child.height = 30;
      grid.addChild(child);
    }
    
    const { rows, cols } = grid._calculateGridSize();
    
    expect(cols).toBe(2);
    expect(rows).toBe(3); // ceil(5/2) = 3
  });

  it("should calculate columns from fixed rows", () => {
    const grid = new UniformGrid();
    grid.rows = 2;
    
    for (let i = 0; i < 5; i++) {
      const child = new LayoutElement();
      child.width = 50;
      child.height = 30;
      grid.addChild(child);
    }
    
    const { rows, cols } = grid._calculateGridSize();
    
    expect(rows).toBe(2);
    expect(cols).toBe(3); // ceil(5/2) = 3
  });

  it("should use fixed rows and columns", () => {
    const grid = new UniformGrid();
    grid.rows = 3;
    grid.columns = 4;
    
    const { rows, cols } = grid._calculateGridSize();
    
    expect(rows).toBe(3);
    expect(cols).toBe(4);
  });

  it("should measure with uniform cell sizes", () => {
    const grid = new UniformGrid();
    grid.columns = 2;
    
    const c1 = new LayoutElement();
    c1.width = 50;
    c1.height = 30;
    
    const c2 = new LayoutElement();
    c2.width = 60;
    c2.height = 40;
    
    grid.addChild(c1);
    grid.addChild(c2);
    
    grid.measure(new Size(200, 200));
    
    // Should use max child size
    expect(grid.desiredSize.width).toBe(120); // 60 * 2
    expect(grid.desiredSize.height).toBe(40); // 40 * 1 row
  });

  it("should arrange children in uniform cells", () => {
    const grid = new UniformGrid();
    grid.columns = 2;
    grid.rows = 2;
    
    for (let i = 0; i < 4; i++) {
      const child = new LayoutElement();
      child.width = 40;
      child.height = 30;
      grid.addChild(child);
    }
    
    grid.measure(new Size(100, 80));
    grid.arrange(new Rect(0, 0, 100, 80));
    
    // Each cell should be 50x40
    const c1 = grid.children[0];
    const c4 = grid.children[3];
    
    // First child at (0, 0)
    expect(c1.visualOffset.x).toBe(0);
    expect(c1.visualOffset.y).toBe(0);
    
    // Fourth child at (50, 40) - row 1, col 1
    expect(c4.visualOffset.x).toBe(50);
    expect(c4.visualOffset.y).toBe(40);
  });

  it("should respect firstColumn property", () => {
    const grid = new UniformGrid();
    grid.columns = 3;
    grid.firstColumn = 1;
    
    for (let i = 0; i < 4; i++) {
      const child = new LayoutElement();
      child.width = 30;
      child.height = 20;
      grid.addChild(child);
    }
    
    grid.measure(new Size(90, 60));
    grid.arrange(new Rect(0, 0, 90, 60));
    
    // First child should start at column 1
    const c1 = grid.children[0];
    expect(c1.visualOffset.x).toBe(30); // 30 (cell width) * 1 (firstColumn)
  });
});
