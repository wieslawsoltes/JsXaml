import { describe, it, expect, beforeEach } from "vitest";
import { parseXaml } from "../src/parser.js";
import { generateIR } from "../src/ir-generator.js";
import { resolveIR, RESOLVER_DIAGNOSTICS } from "../src/resolver.js";

function makeRegistry() {
  const types = new Map();
  function register(namespace, typeName, info) {
    types.set(`${namespace}:${typeName}`, info);
  }
  return {
    register,
    getType(ns, name) {
      return types.get(`${ns}:${name}`) ?? null;
    }
  };
}

describe("resolveIR", () => {
  let registry;

  beforeEach(() => {
    registry = makeRegistry();
    registry.register("urn:controls", "TextBlock", {
      dependencyProperties: new Set(["Text"])
    });
    registry.register("urn:controls", "Grid", {
      attachedProperties: new Set(["Row"])
    });
  });

  it("emits diagnostics for unknown types", () => {
    const xml = `<Unknown xmlns="urn:controls" />`;
    const ir = generateIR(parseXaml(xml));
    // Pass allowUnknownTypes: false to enable strict type checking
    const diags = resolveIR(ir, registry, { allowUnknownTypes: false });
    expect(diags.some((d) => d.code === RESOLVER_DIAGNOSTICS.UnknownType)).toBe(true);
  });

  it("emits diagnostics for unknown properties", () => {
    const xml = `<TextBlock xmlns="urn:controls" Foo="bar" Grid.Row="1" />`;
    const ir = generateIR(parseXaml(xml));
    const diags = resolveIR(ir, registry);
    const unknownProp = diags.find((d) => d.code === RESOLVER_DIAGNOSTICS.UnknownProperty);
    expect(unknownProp).toBeDefined();
    expect(unknownProp.message).toContain("Foo");
  });

  it("accepts known types and properties", () => {
    const xml = `<TextBlock xmlns="urn:controls" Text="hi" />`;
    const ir = generateIR(parseXaml(xml));
    const diags = resolveIR(ir, registry);
    expect(diags).toHaveLength(0);
  });
});
