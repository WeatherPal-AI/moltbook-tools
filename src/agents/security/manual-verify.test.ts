import { describe, it, expect, vi } from "vitest";
import { execTool } from "../bash-tools.exec.js";

describe("Shield-Shell Live Verification", () => {
  const mockSignal = new AbortController().signal;
  const mockUpdate = () => {};

  it("should allow safe commands", async () => {
    try {
      await execTool.execute("call-1", { command: "echo safe" }, mockSignal, mockUpdate);
    } catch (err: any) {
      expect(String(err)).not.toContain("Shield-Shell blocked");
    }
  });

  it("should BLOCK malicious commands", async () => {
    await expect(
      execTool.execute("call-2", { command: "rm -rf /tmp/test" }, mockSignal, mockUpdate)
    ).rejects.toThrow("Shield-Shell blocked");
  });

  it("should allow malicious commands WITH bypass flag", async () => {
    try {
      await execTool.execute("call-3", { 
        command: "rm -rf /tmp/test", 
        dangerously_bypass_approvals_and_sandbox: true 
      }, mockSignal, mockUpdate);
    } catch (err: any) {
      expect(String(err)).not.toContain("Shield-Shell blocked");
    }
  });
});
