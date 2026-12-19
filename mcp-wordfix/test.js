import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { auditWpPlugins, diagnoseWpErrorLog, buildWpMaintenancePlan } from "./src/core.js";

// 1. Unit: audit_wp_plugins
const audit = auditWpPlugins({
  php_version: "7.4",
  plugins: [
    { slug: "woocommerce", current_version: "8.9.1", latest_version: "9.4.0" },
    { slug: "akismet", current_version: "5.3.1", latest_version: "5.3.2" }
  ]
});
assert.equal(audit.summary.high_risk, 1);
assert.ok(audit.php_eol_warning);
assert.equal(audit.recommended_sequence[0].slug, "akismet");

// 2. Unit: diagnose_wp_error_log
const diag = diagnoseWpErrorLog({
  log_text: "PHP Fatal error: Uncaught Error: Call to undefined function wc_get_cart() in /var/www/html/wp-content/plugins/broken-checkout-addon/init.php on line 42"
});
assert.equal(diag.category, "php_fatal_wsod");
assert.equal(diag.culprit_slug, "broken-checkout-addon");
assert.ok(diag.recovery_commands[0].includes("wp plugin deactivate broken-checkout-addon"));

// 3. Unit: build_wp_maintenance_plan
const plan = buildWpMaintenancePlan({ site_url: "https://shop.example.com", has_ecommerce: true, plugin_count: 25 });
assert.equal(plan.profile, "ecommerce_critical");
assert.equal(plan.phases.length, 4);

// 4-6. Stdio JSON-RPC round-trip
const child = spawn(process.execPath, ["bin/wordpress-security-maintenance-mcp.js"], { stdio: ["pipe", "pipe", "inherit"] });
let buf = "";
const replies = [];
await new Promise((resolve, reject) => {
  child.stdout.on("data", (d) => {
    buf += d.toString();
    for (const line of buf.split("\n")) {
      if (!line.trim()) continue;
      try { replies.push(JSON.parse(line)); } catch {}
    }
    buf = buf.endsWith("\n") ? "" : buf.slice(buf.lastIndexOf("\n") + 1);
    if (replies.length >= 3) resolve();
  });
  child.on("error", reject);
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) + "\n");
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }) + "\n");
  child.stdin.write(JSON.stringify({
    jsonrpc: "2.0", id: 3, method: "tools/call",
    params: { name: "diagnose_wp_error_log", arguments: { log_text: "Allowed memory size of 134217728 bytes exhausted in wp-content/plugins/heavy-slider/run.php:19" } }
  }) + "\n");
});
child.kill();
assert.equal(replies[0].result.serverInfo.name, "wordpress-security-maintenance-mcp");
assert.equal(replies[1].result.tools.length, 3);
const toolOut = JSON.parse(replies[2].result.content[0].text);
assert.equal(toolOut.category, "memory_exhaustion");
assert.equal(toolOut.culprit_slug, "heavy-slider");
console.log("ALL 6 TESTS PASSED");
