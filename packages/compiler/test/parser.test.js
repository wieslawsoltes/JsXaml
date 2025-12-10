import { describe, it, expect } from "vitest";
import { parseXaml } from "../src/parser.js";

describe("parseXaml", () => {
  it("parses elements, attributes, and location data", () => {
    const xml = '<TextBlock xmlns="urn:controls" Text="Hello"/>';
    const doc = parseXaml(xml);

    expect(doc.type).toBe("Document");
    expect(doc.children).toHaveLength(1);

    const root = doc.children[0];
    expect(root.type).toBe("Element");
    expect(root.name.local).toBe("TextBlock");
    expect(root.name.prefix).toBeNull();
    expect(root.name.uri).toBe("urn:controls");
    expect(root.location).toEqual({ line: 1, column: 1, offset: 0 });

    const textAttr = root.attributes.find((attr) => attr.name.local === "Text");
    expect(textAttr).toBeDefined();
    expect(textAttr.value).toBe("Hello");
    expect(textAttr.location.line).toBe(1);
    expect(textAttr.location.column).toBe(33);
  });

  it("resolves namespaces and nested locations", () => {
    const xml = `<root xmlns="urn:controls" xmlns:local="clr-namespace:App">
  <local:View local:Attr="1">Hi</local:View>
</root>`;
    const doc = parseXaml(xml);
    expect(doc.children).toHaveLength(1);

    const root = doc.children[0];
    const ns = Object.fromEntries(root.namespaces.map((n) => [n.prefix, n.uri]));
    expect(ns).toMatchObject({
      "": "urn:controls",
      local: "clr-namespace:App"
    });

    const view = root.children.find((child) => child.type === "Element");
    expect(view.name.prefix).toBe("local");
    expect(view.name.local).toBe("View");
    expect(view.name.uri).toBe("clr-namespace:App");
    expect(view.location.line).toBe(2);
    expect(view.location.column).toBe(3);

    const attr = view.attributes.find((a) => a.name.local === "Attr");
    expect(attr.name.prefix).toBe("local");
    expect(attr.name.uri).toBe("clr-namespace:App");
    expect(attr.value).toBe("1");

    const textNode = view.children.find((child) => child.type === "Text");
    expect(textNode.value).toBe("Hi");
    expect(textNode.location.line).toBe(2);
  });

  it("captures namespace declarations as nodes", () => {
    const xml = `<root xmlns="urn:controls" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml">
  <x:Child />
</root>`;
    const doc = parseXaml(xml);
    const root = doc.children[0];
    const declarations = root.namespaces;
    expect(declarations).toHaveLength(2);
    const byPrefix = Object.fromEntries(declarations.map((d) => [d.prefix, d.uri]));
    expect(byPrefix[""]).toBe("urn:controls");
    expect(byPrefix.x).toBe("http://schemas.microsoft.com/winfx/2006/xaml");
  });

  it("handles attached properties", () => {
    const xml = `<Button xmlns="urn:controls" Grid.Row="1" Grid.Column="2" />`;
    const doc = parseXaml(xml);
    const root = doc.children[0];
    const row = root.attributes.find((a) => a.name.qualifiedName === "Grid.Row");
    const col = root.attributes.find((a) => a.name.qualifiedName === "Grid.Column");
    expect(row).toBeDefined();
    expect(col).toBeDefined();
    expect(row.name.local).toBe("Row");
    expect(row.name.prefix).toBe("Grid");
  });

  it("preserves nested markup extension text", () => {
    const xml = `<TextBlock xmlns="urn:controls" Text="{Binding Path={StaticResource TitleKey}}" />`;
    const doc = parseXaml(xml);
    const attr = doc.children[0].attributes.find((a) => a.name.local === "Text");
    expect(attr.value).toContain("{Binding");
    expect(attr.value).toContain("{StaticResource TitleKey}");
  });

  it("retains text content nodes (content properties not resolved here)", () => {
    const xml = `<StackPanel xmlns="urn:controls">
  <TextBlock>Hello</TextBlock>
</StackPanel>`;
    const doc = parseXaml(xml);
    const panel = doc.children[0];
    const textBlock = panel.children.find((c) => c.type === "Element");
    const textNode = textBlock.children.find((c) => c.type === "Text");
    expect(textNode.value).toBe("Hello");
  });
});
