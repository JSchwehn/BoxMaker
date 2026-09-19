import { describe, expect, it } from "vitest";

// @ts-expect-error Node fs types are not in this tsconfig
import { readFileSync } from "fs";

describe("docker Traefik stack", () => {
  it("serves the built app on box.ldk.net behind Traefik", () => {
    const compose = readFileSync("docker-compose.yml", "utf8");
    expect(compose).toContain("Host(`box.ldk.net`)");
    expect(compose).toContain("http_resolver");
    expect(compose).toContain("entrypoints=websecure");
    expect(compose).toContain("proxy");
    expect(readFileSync("Dockerfile", "utf8")).toContain("nginx:alpine");
  });
});
