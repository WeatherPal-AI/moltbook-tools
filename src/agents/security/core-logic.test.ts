import { describe, it, expect } from "vitest";
import { findShieldShellMatches } from "./shield-shell.js";

describe("Shield-Shell Logic", () => {
  it("should detect rm -rf", () => {
    const matches = findShieldShellMatches("rm -rf /");
    expect(matches).toContain("rm");
  });

  it("should detect sudo rm", () => {
    const matches = findShieldShellMatches("sudo rm -rf /");
    expect(matches).toContain("rm");
  });

  it("should ignore safe commands", () => {
    const matches = findShieldShellMatches("echo hello");
    expect(matches).toHaveLength(0);
  });

  it("should detect chained commands", () => {
    const matches = findShieldShellMatches("echo hello && rm -rf /");
    expect(matches).toContain("rm");
  });
});
