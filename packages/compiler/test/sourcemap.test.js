import { describe, it, expect } from "vitest";
import {
  SourceMapGenerator,
  encodeVLQ,
  decodeVLQ,
  createSourceMapFromIR,
} from "../src/sourcemap.js";
import { parseXaml } from "../src/parser.js";
import { generateIR } from "../src/ir-generator.js";
import { generateModule } from "../src/codegen.js";

describe("VLQ encoding", () => {
  it("encodes positive numbers", () => {
    expect(encodeVLQ(0)).toBe("A");
    expect(encodeVLQ(1)).toBe("C");
    expect(encodeVLQ(15)).toBe("e");
    expect(encodeVLQ(16)).toBe("gB");
  });

  it("encodes negative numbers", () => {
    expect(encodeVLQ(-1)).toBe("D");
    expect(encodeVLQ(-15)).toBe("f");
  });

  it("decodes VLQ values", () => {
    expect(decodeVLQ("A").value).toBe(0);
    expect(decodeVLQ("C").value).toBe(1);
    expect(decodeVLQ("D").value).toBe(-1);
    expect(decodeVLQ("gB").value).toBe(16);
  });

  it("roundtrips values", () => {
    const values = [0, 1, -1, 15, -15, 16, 100, -100, 1000];
    for (const v of values) {
      const encoded = encodeVLQ(v);
      const decoded = decodeVLQ(encoded);
      expect(decoded.value).toBe(v);
    }
  });
});

describe("SourceMapGenerator", () => {
  it("creates a valid source map structure", () => {
    const gen = new SourceMapGenerator("output.js");
    gen.setSourceContent("input.xaml", "<Button/>");

    const map = gen.toJSON();
    expect(map.version).toBe(3);
    expect(map.file).toBe("output.js");
    expect(map.sources).toContain("input.xaml");
    expect(map.sourcesContent[0]).toBe("<Button/>");
  });

  it("adds mappings", () => {
    const gen = new SourceMapGenerator("output.js");
    gen.addMapping({
      generatedLine: 1,
      generatedColumn: 0,
      source: "input.xaml",
      sourceLine: 1,
      sourceColumn: 0,
    });

    const map = gen.toJSON();
    expect(map.mappings).not.toBe("");
  });

  it("generates inline data URL", () => {
    const gen = new SourceMapGenerator("output.js");
    gen.setSourceContent("input.xaml", "<Button/>");

    const url = gen.toDataUrl();
    expect(url).toMatch(/^data:application\/json;charset=utf-8;base64,/);
  });

  it("generates source map comment", () => {
    const gen = new SourceMapGenerator("output.js");
    
    const external = gen.toComment(false, "output.js.map");
    expect(external).toBe("//# sourceMappingURL=output.js.map");

    const inline = gen.toComment(true);
    expect(inline).toMatch(/^\/\/# sourceMappingURL=data:/);
  });
});

describe("createSourceMapFromIR", () => {
  it("creates mappings from IR with locations", () => {
    const xaml = `<Button xmlns="urn:controls" Content="Hello"/>`;
    const ast = parseXaml(xaml);
    const ir = generateIR(ast);
    const { code } = generateModule(ir, { filename: "test.xaml" });

    const gen = createSourceMapFromIR(ir, code, "test.xaml", xaml);
    const map = gen.toJSON();

    expect(map.sources).toContain("test.xaml");
    expect(map.sourcesContent[0]).toBe(xaml);
    expect(map.names).toContain("Button");
    expect(map.mappings.length).toBeGreaterThan(0);
  });
});

describe("generateModule with source maps", () => {
  it("generates source map when enabled", () => {
    const xaml = `<TextBlock xmlns="urn:controls" Text="Hi"/>`;
    const ast = parseXaml(xaml);
    const ir = generateIR(ast);

    const result = generateModule(ir, {
      filename: "test.xaml",
      sourceMap: true,
      sourceContent: xaml,
    });

    expect(result.code).toContain("TextBlock");
    expect(result.map).toBeDefined();
    expect(result.mapObject).toBeDefined();
    expect(result.mapObject.version).toBe(3);
  });

  it("inlines source map when requested", () => {
    const xaml = `<TextBlock xmlns="urn:controls" Text="Hi"/>`;
    const ast = parseXaml(xaml);
    const ir = generateIR(ast);

    const result = generateModule(ir, {
      filename: "test.xaml",
      sourceMap: true,
      sourceContent: xaml,
      inlineSourceMap: true,
    });

    expect(result.code).toContain("//# sourceMappingURL=data:");
  });
});
