"use strict";

const assert = require("assert");
const { spawnSync } = require("child_process");
const path = require("path");
const {
  buildBattlecard,
  comparePricingTiers,
  scoreCompetitorSignals,
} = require("./src/engine");

const bc = buildBattlecard({
  competitor: "AcmeCRM",
  our_product: "SignalRoom",
  segment: "US B2B SaaS 50-200 seats",
  competitor_pricing: "$79/seat/mo annual only",
  our_pricing: "$49/seat/mo",
});
assert(bc.markdown.includes("AcmeCRM"));
assert(bc.markdown.includes("/h/K107"));

const pt = comparePricingTiers({
  seats: 50,
  tiers: [
    { vendor: "SignalRoom", plan: "Pro", monthly_per_seat: 49, annual_discount_pct: 15 },
    { vendor: "AcmeCRM", plan: "Enterprise", monthly_per_seat: 79, flat_monthly: 500, annual_discount_pct: 10 },
  ],
});
assert(pt.rows[0].vendor === "SignalRoom");
assert(pt.spread_pct > 50);

const sc = scoreCompetitorSignals({
  competitor: "AcmeCRM",
  events: [
    { type: "pricing_increase", date: "2026-12-10", summary: "Raised Pro tier by 18%" },
    { type: "outage_or_incident", date: "2026-12-15", summary: "4h API downtime" },
  ],
});
assert(sc.threat_score === 50);
assert(sc.tier === "ELEVATED");

const binPath = path.join(__dirname, "bin", "competitor-battlecard-mcp.js");
const reqs = [
  JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } }),
  JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
  JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "build_battlecard", arguments: { competitor: "AcmeCRM" } } }),
].join("\n") + "\n";

const res = spawnSync(process.execPath, [binPath], { input: reqs, encoding: "utf8" });
assert.strictEqual(res.status, 0, res.stderr);
const lines = res.stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
assert.strictEqual(lines.length, 3);
assert.strictEqual(lines[1].result.tools.length, 3);
assert(lines[2].result.content[0].text.includes("AcmeCRM"));
console.log("ALL TESTS PASSED (unit + JSON-RPC stdio 3 tools)");
