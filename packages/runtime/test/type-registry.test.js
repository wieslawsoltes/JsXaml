import { describe, it, expect, beforeEach } from "vitest";
import { typeRegistry, registerType, getType, hasType, listTypes } from "../src/type-registry.js";

describe("typeRegistry", () => {
  beforeEach(() => {
    typeRegistry.clear();
  });

  it("registers and retrieves a type with DPs, attached properties, events, and template", () => {
    registerType({
      typeName: "Button",
      namespace: "urn:controls",
      dependencyProperties: [
        { name: "Content", defaultValue: null },
        {
          name: "IsEnabled",
          defaultValue: true,
          affectsRender: true,
          affectsArrange: false,
          affectsMeasure: false,
          inherits: false
        }
      ],
      attachedProperties: [
        { name: "Dock", defaultValue: "Left", affectsArrange: true, inherits: true }
      ],
      events: [{ name: "Click", routingStrategy: "Bubble" }],
      defaultTemplate: () => "<button></button>"
    });

    const button = getType("urn:controls", "Button");
    expect(button).toBeDefined();
    expect(button.dependencyProperties.get("Content").metadata.defaultValue).toBeNull();
    expect(button.dependencyProperties.get("IsEnabled").metadata.affectsRender).toBe(true);
    expect(button.dependencyProperties.get("IsEnabled").metadata.affectsArrange).toBe(false);
    expect(button.attachedProperties.get("Dock").metadata.defaultValue).toBe("Left");
    expect(button.attachedProperties.get("Dock").metadata.affectsArrange).toBe(true);
    expect(button.attachedProperties.get("Dock").metadata.inherits).toBe(true);
    expect(button.events.get("Click").routingStrategy).toBe("Bubble");
    expect(typeof button.defaultTemplate).toBe("function");
  });

  it("prevents duplicate registrations", () => {
    registerType({ typeName: "TextBlock", namespace: "urn:controls" });
    expect(() => registerType({ typeName: "TextBlock", namespace: "urn:controls" })).toThrow();
  });

  it("supports listing types and string key lookups", () => {
    registerType({ typeName: "Grid", namespace: "urn:controls" });
    registerType({ typeName: "StackPanel", namespace: "urn:controls" });
    expect(hasType("urn:controls", "Grid")).toBe(true);
    expect(getType("urn:controls:StackPanel")).toBeDefined();
    expect(listTypes().length).toBe(2);
  });
});
