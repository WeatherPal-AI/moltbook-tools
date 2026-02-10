import { execTool } from "./agents/bash-tools.exec.js";

async function verify() {
  console.log("🛡️ Shield-Shell Verification Starting...\n");

  const signal = new AbortController().signal;
  const update = () => {};

  // 1. Safe Command
  try {
    console.log("👉 Testing Safe Command: 'echo safe'");
    await execTool.execute("call-1", { command: "echo safe" }, signal, update);
    console.log("✅ Allowed (Correct)\n");
  } catch (err) {
    console.error("❌ Failed: Safe command was blocked!", err);
    process.exit(1);
  }

  // 2. Blocked Command
  try {
    console.log("👉 Testing Blocked Command: 'rm -rf /tmp/test'");
    await execTool.execute("call-2", { command: "rm -rf /tmp/test" }, signal, update);
    console.error("❌ Failed: Malicious command was executed!");
    process.exit(1);
  } catch (err: any) {
    if (String(err).includes("Shield-Shell blocked")) {
      console.log("✅ Blocked (Correct):", err.message, "\n");
    } else {
      console.error("❌ Failed: Wrong error received:", err);
      process.exit(1);
    }
  }

  // 3. Bypass Command
  try {
    console.log("👉 Testing Bypass: 'echo bypassed' with flag=true");
    await execTool.execute("call-3", { 
      command: "echo bypassed", 
      dangerously_bypass_approvals_and_sandbox: true 
    }, signal, update);
    console.log("✅ Allowed (Correct)\n");
  } catch (err) {
    console.error("❌ Failed: Bypass failed!", err);
    process.exit(1);
  }

  console.log("🎉 ALL CHECKS PASSED!");
}

verify();
