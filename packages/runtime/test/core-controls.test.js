import { describe, it, expect, beforeEach } from "vitest";
import { typeRegistry } from "../src/type-registry.js";
import { registerCoreControls, CONTROL_NAMESPACE } from "../src/core-controls.js";

describe("core controls metadata stubs", () => {
  beforeEach(() => {
    typeRegistry.clear();
  });

  it("registers built-in types and dependency properties", () => {
    registerCoreControls();

    const button = typeRegistry.getType(CONTROL_NAMESPACE, "Button");
    const text = typeRegistry.getType(CONTROL_NAMESPACE, "TextBlock");
    expect(button).toBeDefined();
    expect(text).toBeDefined();
    expect(button.dependencyProperties.get("Content")).toBeDefined();
    expect(button.events.get("Click")).toBeDefined();
    expect(text.dependencyProperties.get("Text")).toBeDefined();
  });

  it("registers grid attached properties", () => {
    registerCoreControls();
    const grid = typeRegistry.getType(CONTROL_NAMESPACE, "Grid");
    expect(grid.attachedProperties.get("Row")).toBeDefined();
    expect(grid.attachedProperties.get("ColumnSpan")).toBeDefined();
  });
});
