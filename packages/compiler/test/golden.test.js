import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { compileXaml } from "../src/index.js";

const GOLDEN_DIR = path.join(import.meta.dirname, "golden");

/**
 * Get all golden test cases from the golden directory.
 * Each test case is a .xaml file with a corresponding .expected.js file.
 */
function getGoldenTestCases() {
  const files = fs.readdirSync(GOLDEN_DIR);
  const xamlFiles = files.filter((f) => f.endsWith(".xaml"));

  return xamlFiles.map((xamlFile) => {
    const baseName = xamlFile.replace(/\.xaml$/, "");
    const expectedFile = `${baseName}.expected.js`;

    return {
      name: baseName,
      xamlPath: path.join(GOLDEN_DIR, xamlFile),
      expectedPath: path.join(GOLDEN_DIR, expectedFile),
    };
  });
}

/**
 * Normalize generated code for comparison.
 * Removes trailing whitespace and normalizes line endings.
 */
function normalize(code) {
  return code
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

describe("Golden Tests", () => {
  const testCases = getGoldenTestCases();

  for (const testCase of testCases) {
    it(`compiles ${testCase.name}.xaml correctly`, () => {
      const xaml = fs.readFileSync(testCase.xamlPath, "utf8");
      const expected = fs.readFileSync(testCase.expectedPath, "utf8");

      const result = compileXaml(xaml, {
        filename: `${testCase.name}.xaml`,
      });

      const normalizedActual = normalize(result.code);
      const normalizedExpected = normalize(expected);

      expect(normalizedActual).toBe(normalizedExpected);
    });
  }

  it("has at least one golden test case", () => {
    expect(testCases.length).toBeGreaterThan(0);
  });
});

describe("Golden Test Utilities", () => {
  it("can regenerate golden files (run with UPDATE_GOLDEN=1)", () => {
    if (process.env.UPDATE_GOLDEN !== "1") {
      // Skip unless explicitly updating
      return;
    }

    const testCases = getGoldenTestCases();

    for (const testCase of testCases) {
      const xaml = fs.readFileSync(testCase.xamlPath, "utf8");
      const result = compileXaml(xaml, {
        filename: `${testCase.name}.xaml`,
      });

      fs.writeFileSync(testCase.expectedPath, result.code);
      console.log(`Updated: ${testCase.expectedPath}`);
    }
  });
});
