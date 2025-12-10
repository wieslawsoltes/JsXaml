import { describe, it, expect } from "vitest";
import { createEsbuildPlugin, createVitePlugin } from "../src/plugins.js";

function makeBuildMock() {
  const handlers = [];
  const resolvers = [];
  return {
    onLoad(opts, cb) {
      handlers.push({ opts, cb });
    },
    onResolve(opts, cb) {
      resolvers.push({ opts, cb });
    },
    handlers,
    resolvers
  };
}

describe("createVitePlugin", () => {
  it("transforms .xaml to JS", async () => {
    const plugin = createVitePlugin();
    const result = await plugin.transform('<TextBlock xmlns="urn:controls" Text="Hi"/>', "file.xaml");
    expect(result.code).toContain("render");
    expect(result.code).toContain("TextBlock");
  });
});

describe("createEsbuildPlugin", () => {
  it("registers onLoad for .xaml files", async () => {
    const build = makeBuildMock();
    const plugin = createEsbuildPlugin();
    plugin.setup(build);
    expect(build.handlers.length).toBe(1);
    const handler = build.handlers[0];
    const fakePath = "/tmp/example.xaml";
    const code = '<TextBlock xmlns="urn:controls" Text="Hi"/>';
    const fs = await import("node:fs/promises");
    await fs.writeFile(fakePath, code, "utf8");
    const result = await handler.cb({ path: fakePath });
    expect(result.contents).toContain("TextBlock");
    await fs.unlink(fakePath);
  });
});
