"use strict";
const assert = require("assert");
const { spawnSync } = require("child_process");
const path = require("path");
const { auditHtmlSeo, auditRobotsSitemap, analyzeInternalLinksSchema } = require("./bin/searchops-seo-audit-mcp");

// 1. Healthy HTML
const goodHtml = `<html><head><title>Technical SEO Audit Checklist for SaaS Growth Teams</title>
<meta name="description" content="Complete technical SEO checklist covering canonical tags, JSON-LD structured data, robots.txt crawl hygiene, and internal link equity for B2B sites.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta property="og:title" content="Technical SEO Audit">
<link rel="canonical" href="https://example.com/seo">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Article"}</script>
</head><body><h1>Technical SEO Audit Guide</h1><img src="a.png" alt="SEO diagram"></body></html>`;
const r1 = auditHtmlSeo(goodHtml, "https://example.com/seo");
assert.strictEqual(r1.score, 100, "Healthy HTML should score 100");

// 2. Broken HTML with noindex
const badHtml = `<html><head><meta name="robots" content="noindex"></head><body><h1>A</h1><h1>B</h1><img src="x.png"></body></html>`;
const r2 = auditHtmlSeo(badHtml);
assert.ok(r2.score < 50, "Broken HTML should score < 50");
assert.ok(r2.issues.some(i => i.check === "robots_noindex"), "Should catch noindex");

// 3. robots.txt + sitemap.xml
const r3 = auditRobotsSitemap("User-agent: *\nDisallow: /", "<urlset><url><loc>http://example.com/a</loc></url><url><loc>http://example.com/a</loc></url></urlset>");
assert.ok(r3.issues.some(i => i.check === "disallow_all"), "Should catch Disallow: /");
assert.ok(r3.issues.some(i => i.check === "sitemap_http"), "Should catch non-HTTPS");

// 4. Internal links analysis
const r4 = analyzeInternalLinksSchema(`<a href="/pricing">Pricing</a><a href="/docs">Click here</a><a href="https://ext.org">Ref</a>`, "example.com");
assert.strictEqual(r4.internal_count, 2);
assert.strictEqual(r4.generic_anchor_count, 1);

// 5 & 6. Stdio JSON-RPC initialize + tools/list + tools/call
const bin = path.join(__dirname, "bin", "searchops-seo-audit-mcp.js");
const reqs = [
  JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
  JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
  JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "audit_html_seo", arguments: { html: goodHtml } } })
].join("\n") + "\n";
const proc = spawnSync(process.execPath, [bin], { input: reqs, encoding: "utf8" });
assert.strictEqual(proc.status, 0, proc.stderr);
const lines = proc.stdout.trim().split("\n").map(l => JSON.parse(l));
assert.strictEqual(lines.length, 3);
assert.strictEqual(lines[1].result.tools.length, 3);
assert.ok(lines[2].result.content[0].text.includes("/h/K111?utm_source=mcp-registry"));
console.log("ALL 6 SEARCHOPS MCP TESTS PASSED");
