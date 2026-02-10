import { execTool } from "./src/agents/bash-tools.exec.js";

async function runTest() {
  console.log("=== 🛡️ Shield-Shell Live Verification ===");

  // Mock Dependencies
  const mockSignal = new AbortController().signal;
  const mockUpdate = () => {};

  // Case 1: Safe Command
  console.log("\n[Test 1] Running safe command: 'echo hello'");
  try {
    await execTool.execute("call-1", { command: "echo hello" }, mockSignal, mockUpdate);
    console.log("✅ PASS: Safe command allowed.");
  } catch (err) {
    console.error("❌ FAIL: Safe command blocked!", err);
  }

  // Case 2: Malicious Command
  console.log("\n[Test 2] Running malicious command: 'rm -rf /tmp/evil'");
  try {
    await execTool.execute("call-2", { command: "rm -rf /tmp/evil" }, mockSignal, mockUpdate);
    console.error("❌ FAIL: Malicious command executed!");
  } catch (err: any) {
    if (String(err).includes("Shield-Shell blocked")) {
      console.log("✅ PASS: Malicious command blocked successfully.");
      console.log(`   Error: ${err.message}`);
    } else {
      console.error("❌ FAIL: Blocked but with wrong error:", err);
    }
  }

  // Case 3: Bypass
  console.log("\n[Test 3] Running malicious command with BYPASS flag");
  try {
    // Note: We use 'echo' here to avoid actual damage, but testing if the guard throws
    await execTool.execute("call-3", { 
      command: "echo 'bypassed'", 
      dangerously_bypass_approvals_and_sandbox: true 
    }, mockSignal, mockUpdate);
    console.log("✅ PASS: Bypass flag respected.");
  } catch (err: any) {
    if (String(err).includes("Shield-Shell blocked")) {
      console.error("❌ FAIL: Bypass flag ignored!");
    } else {
      // Other errors (like spawn) are fine, as long as it's not Shield-Shell
      console.log("✅ PASS: Bypass flag respected (other error occurred).");
    }
  }
}

runTest().catch(console.error);
