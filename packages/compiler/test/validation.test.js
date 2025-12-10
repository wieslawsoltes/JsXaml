import { describe, it, expect } from "vitest";
import { parseXaml } from "../src/parser.js";
import { validateXaml, DIAGNOSTIC_CODES } from "../src/validator.js";

const KNOWN = ["urn:controls", "clr-namespace:App"];

describe("validateXaml", () => {
  it("flags unknown namespaces", () => {
    const xml = `<root xmlns="urn:controls" xmlns:bad="urn:bad">
  <bad:Child />
</root>`;
    const doc = parseXaml(xml);
    const diags = validateXaml(doc, { knownNamespaces: KNOWN });
    const unknown = diags.find((d) => d.code === DIAGNOSTIC_CODES.UnknownNamespace);
    expect(unknown).toBeDefined();
    expect(unknown.message).toContain("urn:bad");
  });

  it("flags duplicate x:Name", () => {
    const xml = `<root xmlns="urn:controls" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml">
  <TextBlock x:Name="Title"/>
  <TextBlock x:Name="Title"/>
</root>`;
    const doc = parseXaml(xml);
    const diags = validateXaml(doc, { knownNamespaces: KNOWN });
    const dup = diags.find((d) => d.code === DIAGNOSTIC_CODES.DuplicateName);
    expect(dup).toBeDefined();
    expect(dup.message).toContain("Title");
  });

  it("flags invalid markup extension syntax", () => {
    const xml = `<root xmlns="urn:controls">
  <TextBlock Text="{Binding MissingBrace"/>
</root>`;
    const doc = parseXaml(xml);
    const diags = validateXaml(doc, { knownNamespaces: KNOWN });
    const invalid = diags.find((d) => d.code === DIAGNOSTIC_CODES.InvalidMarkupExtension);
    expect(invalid).toBeDefined();
    // Updated message to match the improved error message
    expect(invalid.message).toContain("Unbalanced braces");
  });
});
