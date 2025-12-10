import { describe, it, expect } from "vitest";
import { parseXaml } from "../src/parser.js";
import { generateIR } from "../src/ir-generator.js";
import { generateModule } from "../src/codegen.js";

async function importCode(code) {
  const url = `data:text/javascript,${encodeURIComponent(code)}`;
  return import(url);
}

describe("codegen generateModule", () => {
  it("emits a render function that returns element tree with bindings", async () => {
    const xml = `<TextBlock xmlns="urn:controls" Text="{Binding Path=Title}" />`;
    const ir = generateIR(parseXaml(xml));
    const { code } = generateModule(ir);
    const mod = await importCode(code);
    const tree = mod.render();

    expect(tree.kind).toBe("Element");
    expect(tree.typeName).toBe("TextBlock");
    const textAttr = tree.attributes.find((a) => a.property === "Text");
    expect(textAttr.binding).toBeTruthy();
    expect(textAttr.binding.path).toBe("Title");
  });

  it("handles attached properties in emitted tree", async () => {
    const xml = `<Button xmlns="urn:controls" Grid.Row="1" Content="Go" />`;
    const ir = generateIR(parseXaml(xml));
    const { code } = generateModule(ir);
    const mod = await importCode(code);
    const tree = mod.render();
    const rowAttr = tree.attributes.find((a) => a.property === "Row");
    expect(rowAttr.owner).toBe("Grid");
    expect(rowAttr.value).toBe("1");
  });
});
