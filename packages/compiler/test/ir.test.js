import { describe, it, expect } from "vitest";
import { parseXaml } from "../src/parser.js";
import { generateIR } from "../src/ir-generator.js";
import { BindingMode } from "../src/ir.js";

describe("generateIR", () => {
  it("emits element IR with namespace and attributes", () => {
    const xml = `<Button xmlns="urn:controls" Content="Click" Grid.Row="1"/>`;
    const ast = parseXaml(xml);
    const ir = generateIR(ast);

    expect(ir.kind).toBe("Document");
    const button = ir.children[0];
    expect(button.kind).toBe("Element");
    expect(button.typeName).toBe("Button");
    expect(button.namespaceUri).toBe("urn:controls");

    const content = button.attributes.find((a) => a.property === "Content");
    expect(content.value).toBe("Click");
    const gridRow = button.attributes.find((a) => a.property === "Row");
    expect(gridRow.owner).toBe("Grid");
  });

  it("captures binding metadata", () => {
    const xml = `<TextBlock xmlns="urn:controls" Text="{Binding Path=Title, Mode=TwoWay}"/>`;
    const ast = parseXaml(xml);
    const ir = generateIR(ast);
    const textAttr = ir.children[0].attributes.find((a) => a.property === "Text");
    expect(textAttr.binding).toBeTruthy();
    expect(textAttr.binding.mode).toBe(BindingMode.TwoWay);
    expect(textAttr.binding.path).toBe("Title");
    expect(textAttr.value).toBeNull();
  });
});
