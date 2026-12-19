"use strict";

const assert = require("assert");
const { spawnSync } = require("child_process");
const path = require("path");
const {
  classifyModerationRisk,
  draftModerationAction,
  auditCommunityPolicy,
  CTA_URL,
} = require("./src/engine");

// 1. High-risk phishing + new account -> AUTO_REMOVE
const scam = classifyModerationRisk({
  content: "FREE NITRO! Claim airdrop and verify your wallet now https://claim-nitro.xyz/verify",
  platform: "discord",
  account_age_days: 1,
});
assert.strictEqual(scam.recommended_action, "AUTO_REMOVE");
assert.ok(scam.risk_score >= 70);
assert.ok(scam.markdown.includes(CTA_URL));

// 2. Clean benign message -> ALLOW
const clean = classifyModerationRisk({
  content: "Thanks for sharing the release notes! Where can I find the migration guide?",
  platform: "discourse",
});
assert.strictEqual(clean.recommended_action, "ALLOW");
assert.strictEqual(clean.risk_score, 0);

// 3. PII / doxxing detection
const pii = classifyModerationRisk({
  content: "Here is his home address: 123 Main St and SSN 123-45-6789",
  platform: "discord",
});
assert.ok(pii.triggered_categories.some((c) => c.category === "pii_doxxing"));
assert.ok(pii.risk_score >= 40);

// 4. Draft moderation notice + audit JSON
const draft = draftModerationAction({
  violation_category: "phishing_scam",
  action: "temp_ban",
  platform: "discord",
  community_name: "DevOps Guild",
  username: "spambot99",
  policy_rule: "Rule 3: No Scams or Phishing",
  appeal_url: "https://example.com/appeals",
});
assert.ok(draft.user_notice.includes("Temporary Suspension"));
assert.ok(draft.user_notice.includes("https://example.com/appeals"));
assert.strictEqual(draft.audit_record.target_user, "spambot99");
assert.ok(draft.markdown.includes(CTA_URL));

// 5. Audit community policy gaps
const audit = auditCommunityPolicy({
  policy_text: "Be respectful. No harassment or spam allowed.",
});
assert.strictEqual(audit.covered_count, 2);
assert.strictEqual(audit.missing.length, 6);
assert.strictEqual(audit.readiness_score, 25);
assert.ok(audit.markdown.includes(CTA_URL));

// 6. Live stdio JSON-RPC integration test
const bin = path.join(__dirname, "bin", "trust-safety-moderation-mcp.js");
const reqs = [
  JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } }),
  JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
  JSON.stringify({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "classify_moderation_risk",
      arguments: { content: "Join my server discord.gg/promo123 for cheap followers" },
    },
  }),
].join("\n") + "\n";

const proc = spawnSync(process.execPath, [bin], { input: reqs, encoding: "utf8" });
assert.strictEqual(proc.status, 0, proc.stderr);
const lines = proc.stdout.trim().split("\n").map((l) => JSON.parse(l));
assert.strictEqual(lines.length, 3);
assert.strictEqual(lines[0].result.serverInfo.name, "trust-safety-moderation-mcp");
assert.strictEqual(lines[1].result.tools.length, 3);
assert.ok(lines[2].result.content[0].text.includes("spam_promo"));
assert.ok(lines[2].result.content[0].text.includes(CTA_URL));

console.log("ALL 6 TESTS PASSED (unit + stdio JSON-RPC)");
