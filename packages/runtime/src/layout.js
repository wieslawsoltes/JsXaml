
/**
 * @fileoverview Layout System - measure/arrange pipeline and layout controls.
 *
 * This module implements the XAML layout system including:
 * - Measure/Arrange pipeline with size constraints
 * - Panel base class for layout containers
 * - StackPanel, Grid, DockPanel, Canvas, Border controls
 * - Attached properties for layout (Grid.Row, DockPanel.Dock, etc.)
 *
 * The layout system uses a two-pass algorithm:
 * 1. Measure pass: Each element determines its desired size
 * 2. Arrange pass: Each element is positioned within its allocated space
 *
 * @module layout
 */

import { DependencyProperty, DependencyObject } from "./dependency-property.js";

/**
 * Size structure representing width and height.
 */
export class Size {
  /**
   * Create a new Size.
   * @param {number} [width=0] - Width value
   * @param {number} [height=0] - Height value
   */
  constructor(width = 0, height = 0) {
    this.width = width;
    this.height = height;
  }

  /**
   * Check if this size equals another.
   * @param {Size} other - Size to compare
   * @returns {boolean} True if equal
   */
  equals(other) {
    return this.width === other.width && this.height === other.height;
  }

  /**
   * Create a copy of this size.
   * @returns {Size} New size with same values
   */
  clone() {
    return new Size(this.width, this.height);
  }

  /**
   * An empty size (0, 0).
   * @type {Size}
   */
  static Empty = new Size(0, 0);

  /**
   * Infinite size for unconstrained layout.
   * @type {Size}
   */
  static Infinity = new Size(Infinity, Infinity);
}

/**
 * Rect structure representing a rectangle with position and size.
 */
export class Rect {
  /**
   * Create a new Rect.
   * @param {number} [x=0] - X position
   * @param {number} [y=0] - Y position
   * @param {number} [width=0] - Width
   * @param {number} [height=0] - Height
   */
  constructor(x = 0, y = 0, width = 0, height = 0) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }

  /**
   * Get the right edge.
   * @returns {number} X + Width
   */
  get right() {
    return this.x + this.width;
  }

  /**
   * Get the bottom edge.
   * @returns {number} Y + Height
   */
  get bottom() {
    return this.y + this.height;
  }

  /**
   * Get the size of the rect.
   * @returns {Size} Size
   */
  get size() {
    return new Size(this.width, this.height);
  }

  /**
   * Check if this rect contains a point.
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   * @returns {boolean} True if point is inside
   */
  contains(x, y) {
    return x >= this.x && x <= this.right && y >= this.y && y <= this.bottom;
  }

  /**
   * Create a copy of this rect.
   * @returns {Rect} New rect with same values
   */
  clone() {
    return new Rect(this.x, this.y, this.width, this.height);
  }

  /**
   * An empty rect at origin.
   * @type {Rect}
   */
  static Empty = new Rect(0, 0, 0, 0);
}

/**
 * Thickness structure for margins, padding, border thickness.
 */
export class Thickness {
  /**
   * Create a new Thickness.
   * @param {number} [left=0] - Left value
   * @param {number} [top=0] - Top value
   * @param {number} [right=0] - Right value
   * @param {number} [bottom=0] - Bottom value
   */
  constructor(left = 0, top = 0, right = 0, bottom = 0) {
    this.left = left;
    this.top = top;
    this.right = right;
    this.bottom = bottom;
  }

  /**
   * Create uniform thickness.
   * @param {number} value - Value for all sides
   * @returns {Thickness} New uniform thickness
   */
  static uniform(value) {
    return new Thickness(value, value, value, value);
  }

  /**
   * Parse a thickness from string.
   * Supports: "10", "10,20", "10,20,30,40"
   * @param {string|number|Thickness} value - Value to parse
   * @returns {Thickness} Parsed thickness
   */
  static parse(value) {
    if (typeof value === "number") {
      return Thickness.uniform(value);
    }

    if (value instanceof Thickness) {
      return value;
    }

    const parts = String(value).split(",").map((s) => parseFloat(s.trim()));

    if (parts.length === 1) {
      return Thickness.uniform(parts[0]);
    }

    if (parts.length === 2) {
      return new Thickness(parts[0], parts[1], parts[0], parts[1]);
    }

    if (parts.length === 4) {
      return new Thickness(parts[0], parts[1], parts[2], parts[3]);
    }

    return new Thickness();
  }

  /**
   * Get total horizontal thickness.
   * @returns {number} Left + Right
   */
  get horizontal() {
    return this.left + this.right;
  }

  /**
   * Get total vertical thickness.
   * @returns {number} Top + Bottom
   */
  get vertical() {
    return this.top + this.bottom;
  }
}

/**
 * Horizontal alignment options.
 * @readonly
 * @enum {string}
 */
export const HorizontalAlignment = Object.freeze({
  Left: "Left",
  Center: "Center",
  Right: "Right",
  Stretch: "Stretch",
});

/**
 * Vertical alignment options.
 * @readonly
 * @enum {string}
 */
export const VerticalAlignment = Object.freeze({
  Top: "Top",
  Center: "Center",
  Bottom: "Bottom",
  Stretch: "Stretch",
});

/**
 * Orientation for StackPanel.
 * @readonly
 * @enum {string}
 */
export const Orientation = Object.freeze({
  Horizontal: "Horizontal",
  Vertical: "Vertical",
});

/**
 * Dock positions for DockPanel.
 * @readonly
 * @enum {string}
 */
export const Dock = Object.freeze({
  Left: "Left",
  Top: "Top",
  Right: "Right",
  Bottom: "Bottom",
});

/**
 * Base class for layout elements with measure/arrange support.
 * This is a standalone layout system that doesn't depend on the framework classes.
 */
export class LayoutElement extends DependencyObject {
  static WidthProperty = DependencyProperty.register("Width", LayoutElement, {
    defaultValue: NaN,
    affectsMeasure: true,
  });

  static HeightProperty = DependencyProperty.register("Height", LayoutElement, {
    defaultValue: NaN,
    affectsMeasure: true,
  });

  static MinWidthProperty = DependencyProperty.register("MinWidth", LayoutElement, {
    defaultValue: 0,
    affectsMeasure: true,
  });

  static MinHeightProperty = DependencyProperty.register("MinHeight", LayoutElement, {
    defaultValue: 0,
    affectsMeasure: true,
  });

  static MaxWidthProperty = DependencyProperty.register("MaxWidth", LayoutElement, {
    defaultValue: Infinity,
    affectsMeasure: true,
  });

  static MaxHeightProperty = DependencyProperty.register("MaxHeight", LayoutElement, {
    defaultValue: Infinity,
    affectsMeasure: true,
  });

  static MarginProperty = DependencyProperty.register("Margin", LayoutElement, {
    defaultValue: new Thickness(),
    affectsMeasure: true,
  });

  static HorizontalAlignmentProperty = DependencyProperty.register("HorizontalAlignment", LayoutElement, {
    defaultValue: HorizontalAlignment.Stretch,
    affectsArrange: true,
  });

  static VerticalAlignmentProperty = DependencyProperty.register("VerticalAlignment", LayoutElement, {
    defaultValue: VerticalAlignment.Stretch,
    affectsArrange: true,
  });

  constructor() {
    super();
    this._desiredSize = new Size();
    this._renderSize = new Size();
    this._visualOffset = { x: 0, y: 0 };
    this._isMeasureValid = false;
    this._isArrangeValid = false;
    this._visualParent = null;
    this._logicalParent = null;
  }

  /**
   * Get the visual parent.
   * @returns {LayoutElement|null} Parent element
   */
  get visualParent() {
    return this._visualParent;
  }

  /**
   * Get the logical parent.
   * @returns {LayoutElement|null} Parent element
   */
  get logicalParent() {
    return this._logicalParent;
  }

  /**
   * Get the desired size calculated during measure.
   * @returns {Size} Desired size
   */
  get desiredSize() {
    return this._desiredSize;
  }

  /**
   * Get the actual rendered size.
   * @returns {Size} Render size
   */
  get renderSize() {
    return this._renderSize;
  }

  /**
   * Get the visual offset from parent.
   * @returns {{ x: number, y: number }} Offset
   */
  get visualOffset() {
    return this._visualOffset;
  }

  // Property accessors
  get width() {
    return this.getValue(LayoutElement.WidthProperty);
  }
  set width(value) {
    this.setValue(LayoutElement.WidthProperty, value);
  }

  get height() {
    return this.getValue(LayoutElement.HeightProperty);
  }
  set height(value) {
    this.setValue(LayoutElement.HeightProperty, value);
  }

  get minWidth() {
    return this.getValue(LayoutElement.MinWidthProperty);
  }
  set minWidth(value) {
    this.setValue(LayoutElement.MinWidthProperty, value);
  }

  get minHeight() {
    return this.getValue(LayoutElement.MinHeightProperty);
  }
  set minHeight(value) {
    this.setValue(LayoutElement.MinHeightProperty, value);
  }

  get maxWidth() {
    return this.getValue(LayoutElement.MaxWidthProperty);
  }
  set maxWidth(value) {
    this.setValue(LayoutElement.MaxWidthProperty, value);
  }

  get maxHeight() {
    return this.getValue(LayoutElement.MaxHeightProperty);
  }
  set maxHeight(value) {
    this.setValue(LayoutElement.MaxHeightProperty, value);
  }

  get margin() {
    return this.getValue(LayoutElement.MarginProperty);
  }
  set margin(value) {
    this.setValue(LayoutElement.MarginProperty, Thickness.parse(value));
  }

  get horizontalAlignment() {
    return this.getValue(LayoutElement.HorizontalAlignmentProperty);
  }
  set horizontalAlignment(value) {
    this.setValue(LayoutElement.HorizontalAlignmentProperty, value);
  }

  get verticalAlignment() {
    return this.getValue(LayoutElement.VerticalAlignmentProperty);
  }
  set verticalAlignment(value) {
    this.setValue(LayoutElement.VerticalAlignmentProperty, value);
  }

  /**
   * Invalidate measure, requiring re-measure on next layout pass.
   */
  invalidateMeasure() {
    this._isMeasureValid = false;
    this._isArrangeValid = false;

    // Propagate up to parent
    if (this._visualParent instanceof LayoutElement) {
      this._visualParent.invalidateMeasure();
    }
  }

  /**
   * Invalidate arrange, requiring re-arrange on next layout pass.
   */
  invalidateArrange() {
    this._isArrangeValid = false;

    // Propagate up to parent
    if (this._visualParent instanceof LayoutElement) {
      this._visualParent.invalidateArrange();
    }
  }

  /**
   * Measure the element with available size constraint.
   * @param {Size} availableSize - Available space
   */
  measure(availableSize) {
    if (this._isMeasureValid) {
      return;
    }

    const margin = this.margin;

    // Subtract margin from available size
    const constrainedWidth = Math.max(0, availableSize.width - margin.horizontal);
    const constrainedHeight = Math.max(0, availableSize.height - margin.vertical);

    // Apply explicit width/height constraints
    let desiredWidth = constrainedWidth;
    let desiredHeight = constrainedHeight;

    if (!isNaN(this.width)) {
      desiredWidth = this.width;
    }
    if (!isNaN(this.height)) {
      desiredHeight = this.height;
    }

    // Apply min/max constraints
    desiredWidth = Math.max(this.minWidth, Math.min(this.maxWidth, desiredWidth));
    desiredHeight = Math.max(this.minHeight, Math.min(this.maxHeight, desiredHeight));

    // Call derived class measure
    const measuredSize = this.measureOverride(new Size(desiredWidth, desiredHeight));

    // Apply constraints to measured size
    let finalWidth = Math.max(this.minWidth, Math.min(this.maxWidth, measuredSize.width));
    let finalHeight = Math.max(this.minHeight, Math.min(this.maxHeight, measuredSize.height));

    // Add margin back
    this._desiredSize = new Size(finalWidth + margin.horizontal, finalHeight + margin.vertical);
    this._isMeasureValid = true;
  }

  /**
   * Override in derived classes to implement custom measure logic.
   * @param {Size} availableSize - Available space after constraints
   * @returns {Size} Desired size
   * @protected
   */
  measureOverride(availableSize) {
    // Base implementation returns the explicit size if set
    let width = 0;
    let height = 0;

    if (!isNaN(this.width)) {
      width = this.width;
    }

    if (!isNaN(this.height)) {
      height = this.height;
    }

    return new Size(width, height);
  }

  /**
   * Arrange the element within the given bounds.
   * @param {Rect} finalRect - Final position and size
   */
  arrange(finalRect) {
    if (this._isArrangeValid && this._arrangeRect?.equals?.(finalRect)) {
      return;
    }

    this._arrangeRect = finalRect.clone();
    const margin = this.margin;

    // Calculate available size after margin
    const availableWidth = Math.max(0, finalRect.width - margin.horizontal);
    const availableHeight = Math.max(0, finalRect.height - margin.vertical);

    // Determine actual size based on alignment
    let arrangeWidth = availableWidth;
    let arrangeHeight = availableHeight;

    // Handle horizontal alignment
    if (this.horizontalAlignment !== HorizontalAlignment.Stretch) {
      arrangeWidth = Math.min(this._desiredSize.width - margin.horizontal, availableWidth);
    }
    if (!isNaN(this.width)) {
      arrangeWidth = this.width;
    }

    // Handle vertical alignment
    if (this.verticalAlignment !== VerticalAlignment.Stretch) {
      arrangeHeight = Math.min(this._desiredSize.height - margin.vertical, availableHeight);
    }
    if (!isNaN(this.height)) {
      arrangeHeight = this.height;
    }

    // Apply min/max
    arrangeWidth = Math.max(this.minWidth, Math.min(this.maxWidth, arrangeWidth));
    arrangeHeight = Math.max(this.minHeight, Math.min(this.maxHeight, arrangeHeight));

    // Calculate offset based on alignment
    let offsetX = margin.left;
    let offsetY = margin.top;

    switch (this.horizontalAlignment) {
      case HorizontalAlignment.Center:
        offsetX += (availableWidth - arrangeWidth) / 2;
        break;
      case HorizontalAlignment.Right:
        offsetX += availableWidth - arrangeWidth;
        break;
    }

    switch (this.verticalAlignment) {
      case VerticalAlignment.Center:
        offsetY += (availableHeight - arrangeHeight) / 2;
        break;
      case VerticalAlignment.Bottom:
        offsetY += availableHeight - arrangeHeight;
        break;
    }

    // Set visual offset
    this._visualOffset = {
      x: finalRect.x + offsetX,
      y: finalRect.y + offsetY,
    };

    // Call derived arrange
    this._renderSize = this.arrangeOverride(new Size(arrangeWidth, arrangeHeight));
    this._isArrangeValid = true;
  }

  /**
   * Override in derived classes to implement custom arrange logic.
   * @param {Size} finalSize - Final size to arrange within
   * @returns {Size} Actual render size
   * @protected
   */
  arrangeOverride(finalSize) {
    return finalSize;
  }

  /**
   * Update layout (measure and arrange).
   */
  updateLayout() {
    this.measure(Size.Infinity);
    this.arrange(new Rect(0, 0, this._desiredSize.width, this._desiredSize.height));
  }
}

/**
 * Base class for panel controls that contain children.
 */
export class Panel extends LayoutElement {
  static BackgroundProperty = DependencyProperty.register("Background", Panel, {
    defaultValue: null,
    affectsRender: true,
  });

  constructor() {
    super();
    this._children = [];
  }

  /**
   * Get the children collection.
   * @returns {LayoutElement[]} Children
   */
  get children() {
    return this._children;
  }

  get background() {
    return this.getValue(Panel.BackgroundProperty);
  }
  set background(value) {
    this.setValue(Panel.BackgroundProperty, value);
  }

  /**
   * Add a child element.
   * @param {LayoutElement} child - Child to add
   */
  addChild(child) {
    if (child._visualParent) {
      throw new Error("Child already has a parent");
    }

    this._children.push(child);
    child._visualParent = this;
    child._logicalParent = this;
    this.invalidateMeasure();
  }

  /**
   * Remove a child element.
   * @param {LayoutElement} child - Child to remove
   * @returns {boolean} True if removed
   */
  removeChild(child) {
    const index = this._children.indexOf(child);
    if (index === -1) return false;

    this._children.splice(index, 1);
    child._visualParent = null;
    child._logicalParent = null;
    this.invalidateMeasure();
    return true;
  }

  /**
   * Clear all children.
   */
  clearChildren() {
    for (const child of this._children) {
      child._visualParent = null;
      child._logicalParent = null;
    }
    this._children = [];
    this.invalidateMeasure();
  }
}

/**
 * StackPanel arranges children in a single line (horizontal or vertical).
 */
export class StackPanel extends Panel {
  static OrientationProperty = DependencyProperty.register("Orientation", StackPanel, {
    defaultValue: Orientation.Vertical,
    affectsMeasure: true,
  });

  static SpacingProperty = DependencyProperty.register("Spacing", StackPanel, {
    defaultValue: 0,
    affectsMeasure: true,
  });

  get orientation() {
    return this.getValue(StackPanel.OrientationProperty);
  }
  set orientation(value) {
    this.setValue(StackPanel.OrientationProperty, value);
  }

  get spacing() {
    return this.getValue(StackPanel.SpacingProperty);
  }
  set spacing(value) {
    this.setValue(StackPanel.SpacingProperty, value);
  }

  measureOverride(availableSize) {
    const isVertical = this.orientation === Orientation.Vertical;
    const spacing = this.spacing;

    let totalWidth = 0;
    let totalHeight = 0;

    for (let i = 0; i < this.children.length; i++) {
      const child = this.children[i];

      // Measure child with infinite size in stack direction
      const childConstraint = isVertical
        ? new Size(availableSize.width, Infinity)
        : new Size(Infinity, availableSize.height);

      child.measure(childConstraint);

      if (isVertical) {
        totalWidth = Math.max(totalWidth, child.desiredSize.width);
        totalHeight += child.desiredSize.height;
        if (i > 0) totalHeight += spacing;
      } else {
        totalWidth += child.desiredSize.width;
        if (i > 0) totalWidth += spacing;
        totalHeight = Math.max(totalHeight, child.desiredSize.height);
      }
    }

    return new Size(totalWidth, totalHeight);
  }

  arrangeOverride(finalSize) {
    const isVertical = this.orientation === Orientation.Vertical;
    const spacing = this.spacing;

    let offset = 0;

    for (let i = 0; i < this.children.length; i++) {
      const child = this.children[i];
      const childSize = child.desiredSize;

      if (isVertical) {
        child.arrange(new Rect(0, offset, finalSize.width, childSize.height));
        offset += childSize.height + spacing;
      } else {
        child.arrange(new Rect(offset, 0, childSize.width, finalSize.height));
        offset += childSize.width + spacing;
      }
    }

    return finalSize;
  }
}

/**
 * Grid row definition.
 */
export class RowDefinition {
  /**
   * Create a row definition.
   * @param {string|number} [height="*"] - Height specification (number, "Auto", or "*")
   */
  constructor(height = "*") {
    this.height = height;
    this._actualHeight = 0;
  }

  /**
   * Parse height value.
   * @returns {{ type: string, value: number }} Parsed height
   */
  get parsedHeight() {
    if (this.height === "Auto") {
      return { type: "Auto", value: 0 };
    }
    if (typeof this.height === "number") {
      return { type: "Pixel", value: this.height };
    }
    if (typeof this.height === "string") {
      if (this.height.endsWith("*")) {
        const value = this.height === "*" ? 1 : parseFloat(this.height);
        return { type: "Star", value };
      }
      return { type: "Pixel", value: parseFloat(this.height) };
    }
    return { type: "Star", value: 1 };
  }
}

/**
 * Grid column definition.
 */
export class ColumnDefinition {
  /**
   * Create a column definition.
   * @param {string|number} [width="*"] - Width specification
   */
  constructor(width = "*") {
    this.width = width;
    this._actualWidth = 0;
  }

  /**
   * Parse width value.
   * @returns {{ type: string, value: number }} Parsed width
   */
  get parsedWidth() {
    if (this.width === "Auto") {
      return { type: "Auto", value: 0 };
    }
    if (typeof this.width === "number") {
      return { type: "Pixel", value: this.width };
    }
    if (typeof this.width === "string") {
      if (this.width.endsWith("*")) {
        const value = this.width === "*" ? 1 : parseFloat(this.width);
        return { type: "Star", value };
      }
      return { type: "Pixel", value: parseFloat(this.width) };
    }
    return { type: "Star", value: 1 };
  }
}

/**
 * Grid arranges children in rows and columns.
 */
export class Grid extends Panel {
  // Attached properties
  static RowProperty = DependencyProperty.registerAttached("Row", Grid, {
    defaultValue: 0,
    affectsArrange: true,
  });

  static ColumnProperty = DependencyProperty.registerAttached("Column", Grid, {
    defaultValue: 0,
    affectsArrange: true,
  });

  static RowSpanProperty = DependencyProperty.registerAttached("RowSpan", Grid, {
    defaultValue: 1,
    affectsArrange: true,
  });

  static ColumnSpanProperty = DependencyProperty.registerAttached("ColumnSpan", Grid, {
    defaultValue: 1,
    affectsArrange: true,
  });

  constructor() {
    super();
    this._rowDefinitions = [];
    this._columnDefinitions = [];
  }

  /**
   * Get row definitions.
   * @returns {RowDefinition[]} Row definitions
   */
  get rowDefinitions() {
    return this._rowDefinitions;
  }

  /**
   * Get column definitions.
   * @returns {ColumnDefinition[]} Column definitions
   */
  get columnDefinitions() {
    return this._columnDefinitions;
  }

  /**
   * Get attached Row value.
   * @param {DependencyObject} element - Element
   * @returns {number} Row index
   */
  static getRow(element) {
    return element.getValue(Grid.RowProperty);
  }

  /**
   * Set attached Row value.
   * @param {DependencyObject} element - Element
   * @param {number} value - Row index
   */
  static setRow(element, value) {
    element.setValue(Grid.RowProperty, value);
  }

  /**
   * Get attached Column value.
   * @param {DependencyObject} element - Element
   * @returns {number} Column index
   */
  static getColumn(element) {
    return element.getValue(Grid.ColumnProperty);
  }

  /**
   * Set attached Column value.
   * @param {DependencyObject} element - Element
   * @param {number} value - Column index
   */
  static setColumn(element, value) {
    element.setValue(Grid.ColumnProperty, value);
  }

  /**
   * Get attached RowSpan value.
   * @param {DependencyObject} element - Element
   * @returns {number} Row span
   */
  static getRowSpan(element) {
    return element.getValue(Grid.RowSpanProperty);
  }

  /**
   * Set attached RowSpan value.
   * @param {DependencyObject} element - Element
   * @param {number} value - Row span
   */
  static setRowSpan(element, value) {
    element.setValue(Grid.RowSpanProperty, value);
  }

  /**
   * Get attached ColumnSpan value.
   * @param {DependencyObject} element - Element
   * @returns {number} Column span
   */
  static getColumnSpan(element) {
    return element.getValue(Grid.ColumnSpanProperty);
  }

  /**
   * Set attached ColumnSpan value.
   * @param {DependencyObject} element - Element
   * @param {number} value - Column span
   */
  static setColumnSpan(element, value) {
    element.setValue(Grid.ColumnSpanProperty, value);
  }

  measureOverride(availableSize) {
    const rows = this._rowDefinitions.length || 1;
    const cols = this._columnDefinitions.length || 1;

    // Initialize row/column sizes
    const rowSizes = Array(rows).fill(0);
    const colSizes = Array(cols).fill(0);

    // First pass: measure all children to get Auto sizes
    for (const child of this.children) {
      const row = Math.min(Grid.getRow(child), rows - 1);
      const col = Math.min(Grid.getColumn(child), cols - 1);

      child.measure(availableSize);

      // Update Auto sizes
      const rowDef = this._rowDefinitions[row];
      const colDef = this._columnDefinitions[col];

      if (!rowDef || rowDef.parsedHeight.type === "Auto") {
        rowSizes[row] = Math.max(rowSizes[row], child.desiredSize.height);
      }

      if (!colDef || colDef.parsedWidth.type === "Auto") {
        colSizes[col] = Math.max(colSizes[col], child.desiredSize.width);
      }
    }

    // Calculate pixel and star sizes
    let remainingWidth = availableSize.width;
    let remainingHeight = availableSize.height;
    let totalRowStars = 0;
    let totalColStars = 0;

    // Process pixel and auto rows
    for (let i = 0; i < rows; i++) {
      const def = this._rowDefinitions[i];
      if (def) {
        const parsed = def.parsedHeight;
        if (parsed.type === "Pixel") {
          rowSizes[i] = parsed.value;
          remainingHeight -= parsed.value;
        } else if (parsed.type === "Star") {
          totalRowStars += parsed.value;
        } else {
          // Auto - already measured
          remainingHeight -= rowSizes[i];
        }
      }
    }

    // Process pixel and auto columns
    for (let i = 0; i < cols; i++) {
      const def = this._columnDefinitions[i];
      if (def) {
        const parsed = def.parsedWidth;
        if (parsed.type === "Pixel") {
          colSizes[i] = parsed.value;
          remainingWidth -= parsed.value;
        } else if (parsed.type === "Star") {
          totalColStars += parsed.value;
        } else {
          // Auto - already measured
          remainingWidth -= colSizes[i];
        }
      }
    }

    // Distribute remaining space to star rows/columns
    if (totalRowStars > 0) {
      const starUnit = Math.max(0, remainingHeight) / totalRowStars;
      for (let i = 0; i < rows; i++) {
        const def = this._rowDefinitions[i];
        if (def && def.parsedHeight.type === "Star") {
          rowSizes[i] = starUnit * def.parsedHeight.value;
        }
      }
    }

    if (totalColStars > 0) {
      const starUnit = Math.max(0, remainingWidth) / totalColStars;
      for (let i = 0; i < cols; i++) {
        const def = this._columnDefinitions[i];
        if (def && def.parsedWidth.type === "Star") {
          colSizes[i] = starUnit * def.parsedWidth.value;
        }
      }
    }

    // Store computed sizes
    this._rowSizes = rowSizes;
    this._colSizes = colSizes;

    // Return total size
    const totalWidth = colSizes.reduce((a, b) => a + b, 0);
    const totalHeight = rowSizes.reduce((a, b) => a + b, 0);

    return new Size(totalWidth, totalHeight);
  }

  arrangeOverride(finalSize) {
    const rows = this._rowDefinitions.length || 1;
    const cols = this._columnDefinitions.length || 1;

    // Recalculate sizes with final dimensions if needed
    if (!this._rowSizes || !this._colSizes) {
      this.measureOverride(finalSize);
    }

    // Calculate row/column offsets
    const rowOffsets = [0];
    for (let i = 0; i < this._rowSizes.length - 1; i++) {
      rowOffsets.push(rowOffsets[i] + this._rowSizes[i]);
    }

    const colOffsets = [0];
    for (let i = 0; i < this._colSizes.length - 1; i++) {
      colOffsets.push(colOffsets[i] + this._colSizes[i]);
    }

    // Arrange children
    for (const child of this.children) {
      const row = Math.min(Grid.getRow(child), rows - 1);
      const col = Math.min(Grid.getColumn(child), cols - 1);
      const rowSpan = Math.min(Grid.getRowSpan(child), rows - row);
      const colSpan = Math.min(Grid.getColumnSpan(child), cols - col);

      // Calculate cell bounds
      const x = colOffsets[col];
      const y = rowOffsets[row];

      let width = 0;
      for (let i = col; i < col + colSpan && i < this._colSizes.length; i++) {
        width += this._colSizes[i];
      }

      let height = 0;
      for (let i = row; i < row + rowSpan && i < this._rowSizes.length; i++) {
        height += this._rowSizes[i];
      }

      child.arrange(new Rect(x, y, width, height));
    }

    return finalSize;
  }
}

/**
 * DockPanel arranges children docked to edges.
 */
export class DockPanel extends Panel {
  static DockProperty = DependencyProperty.registerAttached("Dock", DockPanel, {
    defaultValue: Dock.Left,
    affectsArrange: true,
  });

  static LastChildFillProperty = DependencyProperty.register("LastChildFill", DockPanel, {
    defaultValue: true,
    affectsArrange: true,
  });

  get lastChildFill() {
    return this.getValue(DockPanel.LastChildFillProperty);
  }
  set lastChildFill(value) {
    this.setValue(DockPanel.LastChildFillProperty, value);
  }

  static getDock(element) {
    return element.getValue(DockPanel.DockProperty);
  }

  static setDock(element, value) {
    element.setValue(DockPanel.DockProperty, value);
  }

  measureOverride(availableSize) {
    let usedWidth = 0;
    let usedHeight = 0;
    let maxWidth = 0;
    let maxHeight = 0;

    for (const child of this.children) {
      const dock = DockPanel.getDock(child);
      const remainingWidth = Math.max(0, availableSize.width - usedWidth);
      const remainingHeight = Math.max(0, availableSize.height - usedHeight);

      let constraint;
      switch (dock) {
        case Dock.Left:
        case Dock.Right:
          constraint = new Size(remainingWidth, remainingHeight);
          break;
        case Dock.Top:
        case Dock.Bottom:
          constraint = new Size(remainingWidth, remainingHeight);
          break;
        default:
          constraint = new Size(remainingWidth, remainingHeight);
      }

      child.measure(constraint);

      switch (dock) {
        case Dock.Left:
        case Dock.Right:
          maxHeight = Math.max(maxHeight, usedHeight + child.desiredSize.height);
          usedWidth += child.desiredSize.width;
          break;
        case Dock.Top:
        case Dock.Bottom:
          maxWidth = Math.max(maxWidth, usedWidth + child.desiredSize.width);
          usedHeight += child.desiredSize.height;
          break;
      }
    }

    return new Size(Math.max(maxWidth, usedWidth), Math.max(maxHeight, usedHeight));
  }

  arrangeOverride(finalSize) {
    let left = 0;
    let top = 0;
    let right = finalSize.width;
    let bottom = finalSize.height;

    const lastIndex = this.children.length - 1;

    for (let i = 0; i < this.children.length; i++) {
      const child = this.children[i];
      const isLast = i === lastIndex && this.lastChildFill;

      if (isLast) {
        child.arrange(new Rect(left, top, right - left, bottom - top));
        continue;
      }

      const dock = DockPanel.getDock(child);
      const childSize = child.desiredSize;

      switch (dock) {
        case Dock.Left:
          child.arrange(new Rect(left, top, childSize.width, bottom - top));
          left += childSize.width;
          break;
        case Dock.Right:
          child.arrange(new Rect(right - childSize.width, top, childSize.width, bottom - top));
          right -= childSize.width;
          break;
        case Dock.Top:
          child.arrange(new Rect(left, top, right - left, childSize.height));
          top += childSize.height;
          break;
        case Dock.Bottom:
          child.arrange(new Rect(left, bottom - childSize.height, right - left, childSize.height));
          bottom -= childSize.height;
          break;
      }
    }

    return finalSize;
  }
}

/**
 * Canvas positions children at absolute coordinates.
 */
export class Canvas extends Panel {
  static LeftProperty = DependencyProperty.registerAttached("Left", Canvas, {
    defaultValue: NaN,
    affectsArrange: true,
  });

  static TopProperty = DependencyProperty.registerAttached("Top", Canvas, {
    defaultValue: NaN,
    affectsArrange: true,
  });

  static RightProperty = DependencyProperty.registerAttached("Right", Canvas, {
    defaultValue: NaN,
    affectsArrange: true,
  });

  static BottomProperty = DependencyProperty.registerAttached("Bottom", Canvas, {
    defaultValue: NaN,
    affectsArrange: true,
  });

  static getLeft(element) {
    return element.getValue(Canvas.LeftProperty);
  }

  static setLeft(element, value) {
    element.setValue(Canvas.LeftProperty, value);
  }

  static getTop(element) {
    return element.getValue(Canvas.TopProperty);
  }

  static setTop(element, value) {
    element.setValue(Canvas.TopProperty, value);
  }

  static getRight(element) {
    return element.getValue(Canvas.RightProperty);
  }

  static setRight(element, value) {
    element.setValue(Canvas.RightProperty, value);
  }

  static getBottom(element) {
    return element.getValue(Canvas.BottomProperty);
  }

  static setBottom(element, value) {
    element.setValue(Canvas.BottomProperty, value);
  }

  measureOverride(availableSize) {
    // Canvas children determine their own size
    for (const child of this.children) {
      child.measure(Size.Infinity);
    }

    // Canvas itself has no desired size from children
    return new Size();
  }

  arrangeOverride(finalSize) {
    for (const child of this.children) {
      const left = Canvas.getLeft(child);
      const top = Canvas.getTop(child);
      const right = Canvas.getRight(child);
      const bottom = Canvas.getBottom(child);

      let x = 0;
      let y = 0;
      // Child desired size doesn't include margin for layout elements
      const width = child.desiredSize.width;
      const height = child.desiredSize.height;

      // Determine X position
      if (!isNaN(left)) {
        x = left;
      } else if (!isNaN(right)) {
        x = finalSize.width - right - width;
      }

      // Determine Y position
      if (!isNaN(top)) {
        y = top;
      } else if (!isNaN(bottom)) {
        y = finalSize.height - bottom - height;
      }

      child.arrange(new Rect(x, y, width, height));
    }

    return finalSize;
  }
}

/**
 * Border decorates a single child with a border and background.
 */
export class Border extends LayoutElement {
  static BackgroundProperty = DependencyProperty.register("Background", Border, {
    defaultValue: null,
    affectsRender: true,
  });

  static BorderBrushProperty = DependencyProperty.register("BorderBrush", Border, {
    defaultValue: null,
    affectsRender: true,
  });

  static BorderThicknessProperty = DependencyProperty.register("BorderThickness", Border, {
    defaultValue: new Thickness(),
    affectsMeasure: true,
  });

  static PaddingProperty = DependencyProperty.register("Padding", Border, {
    defaultValue: new Thickness(),
    affectsMeasure: true,
  });

  static CornerRadiusProperty = DependencyProperty.register("CornerRadius", Border, {
    defaultValue: 0,
    affectsRender: true,
  });

  constructor() {
    super();
    this._child = null;
  }

  get child() {
    return this._child;
  }
  set child(value) {
    if (this._child) {
      this._child._visualParent = null;
      this._child._logicalParent = null;
    }
    this._child = value;
    if (value) {
      value._visualParent = this;
      value._logicalParent = this;
    }
    this.invalidateMeasure();
  }

  get background() {
    return this.getValue(Border.BackgroundProperty);
  }
  set background(value) {
    this.setValue(Border.BackgroundProperty, value);
  }

  get borderBrush() {
    return this.getValue(Border.BorderBrushProperty);
  }
  set borderBrush(value) {
    this.setValue(Border.BorderBrushProperty, value);
  }

  get borderThickness() {
    return this.getValue(Border.BorderThicknessProperty);
  }
  set borderThickness(value) {
    this.setValue(Border.BorderThicknessProperty, Thickness.parse(value));
  }

  get padding() {
    return this.getValue(Border.PaddingProperty);
  }
  set padding(value) {
    this.setValue(Border.PaddingProperty, Thickness.parse(value));
  }

  get cornerRadius() {
    return this.getValue(Border.CornerRadiusProperty);
  }
  set cornerRadius(value) {
    this.setValue(Border.CornerRadiusProperty, value);
  }

  measureOverride(availableSize) {
    const border = this.borderThickness;
    const padding = this.padding;

    const totalHorizontal = border.horizontal + padding.horizontal;
    const totalVertical = border.vertical + padding.vertical;

    const childConstraint = new Size(
      Math.max(0, availableSize.width - totalHorizontal),
      Math.max(0, availableSize.height - totalVertical)
    );

    let childSize = new Size();
    if (this._child) {
      this._child.measure(childConstraint);
      childSize = this._child.desiredSize;
    }

    return new Size(childSize.width + totalHorizontal, childSize.height + totalVertical);
  }

  arrangeOverride(finalSize) {
    const border = this.borderThickness;
    const padding = this.padding;

    if (this._child) {
      const childRect = new Rect(
        border.left + padding.left,
        border.top + padding.top,
        Math.max(0, finalSize.width - border.horizontal - padding.horizontal),
        Math.max(0, finalSize.height - border.vertical - padding.vertical)
      );
      this._child.arrange(childRect);
    }

    return finalSize;
  }
}

/**
 * ScrollViewer provides scrolling for content larger than the viewport.
 */
export class ScrollViewer extends LayoutElement {
  static HorizontalScrollBarVisibilityProperty = DependencyProperty.register(
    "HorizontalScrollBarVisibility",
    ScrollViewer,
    { defaultValue: "Disabled", affectsMeasure: true }
  );

  static VerticalScrollBarVisibilityProperty = DependencyProperty.register(
    "VerticalScrollBarVisibility",
    ScrollViewer,
    { defaultValue: "Auto", affectsMeasure: true }
  );

  static HorizontalOffsetProperty = DependencyProperty.register("HorizontalOffset", ScrollViewer, {
    defaultValue: 0,
    affectsArrange: true,
  });

  static VerticalOffsetProperty = DependencyProperty.register("VerticalOffset", ScrollViewer, {
    defaultValue: 0,
    affectsArrange: true,
  });

  constructor() {
    super();
    this._content = null;
    this._extentWidth = 0;
    this._extentHeight = 0;
    this._viewportWidth = 0;
    this._viewportHeight = 0;
  }

  get content() {
    return this._content;
  }
  set content(value) {
    if (this._content) {
      this._content._visualParent = null;
    }
    this._content = value;
    if (value) {
      value._visualParent = this;
    }
    this.invalidateMeasure();
  }

  get horizontalScrollBarVisibility() {
    return this.getValue(ScrollViewer.HorizontalScrollBarVisibilityProperty);
  }
  set horizontalScrollBarVisibility(value) {
    this.setValue(ScrollViewer.HorizontalScrollBarVisibilityProperty, value);
  }

  get verticalScrollBarVisibility() {
    return this.getValue(ScrollViewer.VerticalScrollBarVisibilityProperty);
  }
  set verticalScrollBarVisibility(value) {
    this.setValue(ScrollViewer.VerticalScrollBarVisibilityProperty, value);
  }

  get horizontalOffset() {
    return this.getValue(ScrollViewer.HorizontalOffsetProperty);
  }
  set horizontalOffset(value) {
    this.setValue(ScrollViewer.HorizontalOffsetProperty, Math.max(0, value));
  }

  get verticalOffset() {
    return this.getValue(ScrollViewer.VerticalOffsetProperty);
  }
  set verticalOffset(value) {
    this.setValue(ScrollViewer.VerticalOffsetProperty, Math.max(0, value));
  }

  get extentWidth() {
    return this._extentWidth;
  }

  get extentHeight() {
    return this._extentHeight;
  }

  get viewportWidth() {
    return this._viewportWidth;
  }

  get viewportHeight() {
    return this._viewportHeight;
  }

  measureOverride(availableSize) {
    if (!this._content) {
      return new Size();
    }

    // Measure content with infinite size in scroll directions
    const canScrollH = this.horizontalScrollBarVisibility !== "Disabled";
    const canScrollV = this.verticalScrollBarVisibility !== "Disabled";

    const contentConstraint = new Size(
      canScrollH ? Infinity : availableSize.width,
      canScrollV ? Infinity : availableSize.height
    );

    this._content.measure(contentConstraint);
    this._extentWidth = this._content.desiredSize.width;
    this._extentHeight = this._content.desiredSize.height;

    // Return the viewport size (constrained to available)
    return new Size(
      Math.min(availableSize.width, this._extentWidth),
      Math.min(availableSize.height, this._extentHeight)
    );
  }

  arrangeOverride(finalSize) {
    this._viewportWidth = finalSize.width;
    this._viewportHeight = finalSize.height;

    if (this._content) {
      // Arrange content at its full extent, offset by scroll position
      const contentRect = new Rect(
        -this.horizontalOffset,
        -this.verticalOffset,
        Math.max(this._extentWidth, finalSize.width),
        Math.max(this._extentHeight, finalSize.height)
      );
      this._content.arrange(contentRect);
    }

    return finalSize;
  }

  /**
   * Scroll to the specified offsets.
   * @param {number} horizontalOffset - Horizontal offset
   * @param {number} verticalOffset - Vertical offset
   */
  scrollTo(horizontalOffset, verticalOffset) {
    this.horizontalOffset = Math.max(0, Math.min(horizontalOffset, this._extentWidth - this._viewportWidth));
    this.verticalOffset = Math.max(0, Math.min(verticalOffset, this._extentHeight - this._viewportHeight));
  }

  /**
   * Scroll by the specified deltas.
   * @param {number} deltaX - Horizontal delta
   * @param {number} deltaY - Vertical delta
   */
  scrollBy(deltaX, deltaY) {
    this.scrollTo(this.horizontalOffset + deltaX, this.verticalOffset + deltaY);
  }
}

/**
 * ViewBox scales content to fit the available space.
 */
export class ViewBox extends LayoutElement {
  static StretchProperty = DependencyProperty.register("Stretch", ViewBox, {
    defaultValue: "Uniform",
    affectsArrange: true,
  });

  static StretchDirectionProperty = DependencyProperty.register("StretchDirection", ViewBox, {
    defaultValue: "Both",
    affectsArrange: true,
  });

  constructor() {
    super();
    this._child = null;
    this._scale = 1;
    this._scaleX = 1;
    this._scaleY = 1;
  }

  get child() {
    return this._child;
  }
  set child(value) {
    if (this._child) {
      this._child._visualParent = null;
    }
    this._child = value;
    if (value) {
      value._visualParent = this;
    }
    this.invalidateMeasure();
  }

  get stretch() {
    return this.getValue(ViewBox.StretchProperty);
  }
  set stretch(value) {
    this.setValue(ViewBox.StretchProperty, value);
  }

  get stretchDirection() {
    return this.getValue(ViewBox.StretchDirectionProperty);
  }
  set stretchDirection(value) {
    this.setValue(ViewBox.StretchDirectionProperty, value);
  }

  measureOverride(availableSize) {
    if (!this._child) {
      return new Size();
    }

    // Measure child unconstrained
    this._child.measure(Size.Infinity);
    const childSize = this._child.desiredSize;

    if (childSize.width === 0 || childSize.height === 0) {
      return new Size();
    }

    // Calculate scale based on stretch mode
    const scaleX = availableSize.width / childSize.width;
    const scaleY = availableSize.height / childSize.height;

    let scale;
    switch (this.stretch) {
      case "None":
        scale = 1;
        break;
      case "Fill":
        // Use different scales for X and Y (non-uniform)
        this._scaleX = isFinite(scaleX) ? scaleX : 1;
        this._scaleY = isFinite(scaleY) ? scaleY : 1;
        this._scale = 1;
        return new Size(childSize.width * this._scaleX, childSize.height * this._scaleY);
      case "UniformToFill":
        scale = Math.max(scaleX, scaleY);
        break;
      case "Uniform":
      default:
        scale = Math.min(scaleX, scaleY);
    }

    // Apply stretch direction constraints
    if (!isFinite(scale)) {
      scale = 1;
    }
    switch (this.stretchDirection) {
      case "UpOnly":
        scale = Math.max(1, scale);
        break;
      case "DownOnly":
        scale = Math.min(1, scale);
        break;
    }

    this._scale = scale;
    this._scaleX = scale;
    this._scaleY = scale;

    return new Size(childSize.width * scale, childSize.height * scale);
  }

  arrangeOverride(finalSize) {
    if (!this._child) {
      return finalSize;
    }

    const childSize = this._child.desiredSize;
    const scaledWidth = childSize.width * this._scaleX;
    const scaledHeight = childSize.height * this._scaleY;

    // Center the scaled content
    const x = (finalSize.width - scaledWidth) / 2;
    const y = (finalSize.height - scaledHeight) / 2;

    // Arrange child at its natural size (scaling happens via transform)
    this._child.arrange(new Rect(0, 0, childSize.width, childSize.height));

    // Store transform info for rendering
    this._childOffset = { x, y };

    return finalSize;
  }
}

/**
 * WrapPanel arranges children in lines, wrapping to the next line when needed.
 */
export class WrapPanel extends Panel {
  static OrientationProperty = DependencyProperty.register("Orientation", WrapPanel, {
    defaultValue: Orientation.Horizontal,
    affectsMeasure: true,
  });

  static ItemWidthProperty = DependencyProperty.register("ItemWidth", WrapPanel, {
    defaultValue: NaN,
    affectsMeasure: true,
  });

  static ItemHeightProperty = DependencyProperty.register("ItemHeight", WrapPanel, {
    defaultValue: NaN,
    affectsMeasure: true,
  });

  get orientation() {
    return this.getValue(WrapPanel.OrientationProperty);
  }
  set orientation(value) {
    this.setValue(WrapPanel.OrientationProperty, value);
  }

  get itemWidth() {
    return this.getValue(WrapPanel.ItemWidthProperty);
  }
  set itemWidth(value) {
    this.setValue(WrapPanel.ItemWidthProperty, value);
  }

  get itemHeight() {
    return this.getValue(WrapPanel.ItemHeightProperty);
  }
  set itemHeight(value) {
    this.setValue(WrapPanel.ItemHeightProperty, value);
  }

  measureOverride(availableSize) {
    const isHorizontal = this.orientation === Orientation.Horizontal;
    const itemWidth = this.itemWidth;
    const itemHeight = this.itemHeight;
    
    const lineLimit = isHorizontal ? availableSize.width : availableSize.height;
    
    let lineSize = 0;
    let lineCross = 0;
    let totalSize = 0;
    let totalCross = 0;
    
    for (const child of this.children) {
      const constraint = new Size(
        isNaN(itemWidth) ? availableSize.width : itemWidth,
        isNaN(itemHeight) ? availableSize.height : itemHeight
      );
      
      child.measure(constraint);
      
      const childMain = isHorizontal ? child.desiredSize.width : child.desiredSize.height;
      const childCross = isHorizontal ? child.desiredSize.height : child.desiredSize.width;
      
      // Check if we need to wrap
      if (lineSize + childMain > lineLimit && lineSize > 0) {
        // Wrap to next line
        totalSize = Math.max(totalSize, lineSize);
        totalCross += lineCross;
        lineSize = childMain;
        lineCross = childCross;
      } else {
        lineSize += childMain;
        lineCross = Math.max(lineCross, childCross);
      }
    }
    
    // Add final line
    totalSize = Math.max(totalSize, lineSize);
    totalCross += lineCross;
    
    return isHorizontal
      ? new Size(totalSize, totalCross)
      : new Size(totalCross, totalSize);
  }

  arrangeOverride(finalSize) {
    const isHorizontal = this.orientation === Orientation.Horizontal;
    const itemWidth = this.itemWidth;
    const itemHeight = this.itemHeight;
    
    const lineLimit = isHorizontal ? finalSize.width : finalSize.height;
    
    let lineStart = 0;
    let lineSize = 0;
    let lineCross = 0;
    let crossOffset = 0;
    let lineChildren = [];
    
    const arrangeLine = () => {
      for (const { child, main, cross } of lineChildren) {
        const rect = isHorizontal
          ? new Rect(lineStart, crossOffset, main, lineCross)
          : new Rect(crossOffset, lineStart, lineCross, main);
        child.arrange(rect);
        lineStart += main;
      }
      crossOffset += lineCross;
      lineChildren = [];
      lineStart = 0;
      lineCross = 0;
    };
    
    for (const child of this.children) {
      const childMain = isHorizontal ? child.desiredSize.width : child.desiredSize.height;
      const childCross = isHorizontal ? child.desiredSize.height : child.desiredSize.width;
      
      // Apply item size constraints
      const main = isNaN(itemWidth) && isNaN(itemHeight) ? childMain :
                   (isHorizontal ? (isNaN(itemWidth) ? childMain : itemWidth) : (isNaN(itemHeight) ? childMain : itemHeight));
      const cross = isNaN(itemWidth) && isNaN(itemHeight) ? childCross :
                    (isHorizontal ? (isNaN(itemHeight) ? childCross : itemHeight) : (isNaN(itemWidth) ? childCross : itemWidth));
      
      // Check if we need to wrap
      if (lineStart + main > lineLimit && lineChildren.length > 0) {
        arrangeLine();
      }
      
      lineChildren.push({ child, main, cross });
      lineStart += main;
      lineCross = Math.max(lineCross, cross);
    }
    
    // Arrange final line
    if (lineChildren.length > 0) {
      lineStart = 0;
      arrangeLine();
    }
    
    return finalSize;
  }
}

/**
 * UniformGrid arranges children in a grid with equal-sized cells.
 */
export class UniformGrid extends Panel {
  static RowsProperty = DependencyProperty.register("Rows", UniformGrid, {
    defaultValue: 0,
    affectsMeasure: true,
  });

  static ColumnsProperty = DependencyProperty.register("Columns", UniformGrid, {
    defaultValue: 0,
    affectsMeasure: true,
  });

  static FirstColumnProperty = DependencyProperty.register("FirstColumn", UniformGrid, {
    defaultValue: 0,
    affectsArrange: true,
  });

  get rows() {
    return this.getValue(UniformGrid.RowsProperty);
  }
  set rows(value) {
    this.setValue(UniformGrid.RowsProperty, value);
  }

  get columns() {
    return this.getValue(UniformGrid.ColumnsProperty);
  }
  set columns(value) {
    this.setValue(UniformGrid.ColumnsProperty, value);
  }

  get firstColumn() {
    return this.getValue(UniformGrid.FirstColumnProperty);
  }
  set firstColumn(value) {
    this.setValue(UniformGrid.FirstColumnProperty, value);
  }

  /**
   * Calculate rows and columns based on child count and settings
   * @private
   */
  _calculateGridSize() {
    const childCount = this.children.length;
    let rows = this.rows;
    let cols = this.columns;
    
    if (rows === 0 && cols === 0) {
      // Auto-calculate both
      cols = Math.ceil(Math.sqrt(childCount));
      rows = Math.ceil(childCount / cols);
    } else if (rows === 0) {
      // Calculate rows from columns
      rows = Math.ceil(childCount / cols);
    } else if (cols === 0) {
      // Calculate columns from rows
      cols = Math.ceil(childCount / rows);
    }
    
    return { rows, cols };
  }

  measureOverride(availableSize) {
    const { rows, cols } = this._calculateGridSize();
    
    if (rows === 0 || cols === 0) {
      return new Size();
    }
    
    // Cell size is uniform
    const cellWidth = availableSize.width / cols;
    const cellHeight = availableSize.height / rows;
    const childConstraint = new Size(cellWidth, cellHeight);
    
    let maxChildWidth = 0;
    let maxChildHeight = 0;
    
    for (const child of this.children) {
      child.measure(childConstraint);
      maxChildWidth = Math.max(maxChildWidth, child.desiredSize.width);
      maxChildHeight = Math.max(maxChildHeight, child.desiredSize.height);
    }
    
    return new Size(maxChildWidth * cols, maxChildHeight * rows);
  }

  arrangeOverride(finalSize) {
    const { rows, cols } = this._calculateGridSize();
    
    if (rows === 0 || cols === 0) {
      return finalSize;
    }
    
    const cellWidth = finalSize.width / cols;
    const cellHeight = finalSize.height / rows;
    const firstColumn = this.firstColumn;
    
    let row = 0;
    let col = firstColumn;
    
    for (const child of this.children) {
      if (col >= cols) {
        col = 0;
        row++;
      }
      
      if (row >= rows) break;
      
      child.arrange(new Rect(
        col * cellWidth,
        row * cellHeight,
        cellWidth,
        cellHeight
      ));
      
      col++;
    }
    
    return finalSize;
  }
}
