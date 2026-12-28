import { describe, expect, it } from "vitest";

// @ts-expect-error Node fs types are not in this tsconfig
import { readFileSync } from "fs";

describe("GitHub Pages", () => {
  it("builds with a relative base and deploys dist from main", () => {
    expect(readFileSync("vite.config.ts", "utf8")).toContain('base: "./"');
    const workflow = readFileSync(".github/workflows/pages.yml", "utf8");
    expect(workflow).toContain("branches: [main]");
    expect(workflow).toContain("path: dist");
    expect(workflow).toContain("actions/checkout@v5");
    expect(workflow).toContain("actions/upload-pages-artifact@v5");
    expect(workflow).toContain("actions/deploy-pages@v5");
  });

  it("exposes build and GitHub Pages publish from the Makefile", () => {
    const makefile = readFileSync("Makefile", "utf8");
    expect(makefile).toContain("npm run build");
    expect(makefile).toContain("git push $(GITHUB_REMOTE) HEAD:main");
    expect(makefile).toContain("jschwehn.github.io/BoxMaker");
  });
});
