#!/usr/bin/env node
"use strict";

const readline = require("readline");

const CTA = "\n---\nAutomate continuous technical SEO audits, WordPress fixes, and GSC rank tracking: https://4eok.185.8.106.224.sslip.io/h/K111?utm_source=mcp-registry";

function extractTag(html, regex) {
  const m = html.match(regex);
  return m ? m[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() : "";
}

function auditHtmlSeo(html = "", url = "") {
  const issues = [];
  const passes = [];
  let score = 100;

  const title = extractTag(html, /<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!title) {
    issues.push({ severity: "high", check: "title", detail: "Missing <title> tag." });
    score -= 18;
  } else if (title.length < 30 || title.length > 60) {
    issues.push({ severity: "medium", check: "title", detail: `Title length ${title.length} chars (target 30-60).` });
    score -= 7;
  } else {
    passes.push(`Title OK (${title.length} chars)`);
  }

  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  const desc = descMatch ? descMatch[1].trim() : "";
  if (!desc) {
    issues.push({ severity: "high", check: "meta_description", detail: "Missing meta description." });
    score -= 14;
  } else if (desc.length < 110 || desc.length > 160) {
    issues.push({ severity: "low", check: "meta_description", detail: `Meta description ${desc.length} chars (target 110-160).` });
    score -= 5;
  } else {
    passes.push(`Meta description OK (${desc.length} chars)`);
  }

  const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map(m => m[1].replace(/<[^>]+>/g, "").trim());
  if (h1s.length === 0) {
    issues.push({ severity: "high", check: "h1", detail: "No <h1> heading found." });
    score -= 12;
  } else if (h1s.length > 1) {
    issues.push({ severity: "medium", check: "h1", detail: `Multiple <h1> tags (${h1s.length}); keep exactly one primary H1.` });
    score -= 6;
  } else {
    passes.push(`Single H1 OK ("${h1s[0].slice(0, 60)}")`);
  }

  const hasCanonical = /<link[^>]+rel=["']canonical["'][^>]*>/i.test(html);
  if (!hasCanonical) {
    issues.push({ severity: "medium", check: "canonical", detail: "Missing <link rel=\"canonical\"> tag." });
    score -= 10;
  } else {
    passes.push("Canonical link present");
  }

  const hasViewport = /<meta[^>]+name=["']viewport["'][^>]*>/i.test(html);
  if (!hasViewport) {
    issues.push({ severity: "medium", check: "viewport", detail: "Missing mobile viewport meta tag." });
    score -= 8;
  } else {
    passes.push("Mobile viewport present");
  }

  const hasOg = /<meta[^>]+property=["']og:title["'][^>]*>/i.test(html);
  if (!hasOg) {
    issues.push({ severity: "low", check: "open_graph", detail: "Missing OpenGraph og:title metadata." });
    score -= 5;
  } else {
    passes.push("OpenGraph metadata present");
  }

  const jsonLdBlocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  let validSchemas = 0;
  for (const b of jsonLdBlocks) {
    try {
      JSON.parse(b[1]);
      validSchemas++;
    } catch {
      issues.push({ severity: "high", check: "json_ld", detail: "Malformed JSON-LD structured data block." });
      score -= 10;
    }
  }
  if (jsonLdBlocks.length === 0) {
    issues.push({ severity: "medium", check: "json_ld", detail: "No JSON-LD structured data found (Article/Product/FAQ/Organization)." });
    score -= 8;
  } else if (validSchemas > 0) {
    passes.push(`Valid JSON-LD blocks: ${validSchemas}`);
  }

  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]);
  const missingAlt = imgs.filter(tag => !/\balt=["'][^"']+["']/i.test(tag)).length;
  if (missingAlt > 0) {
    issues.push({ severity: "low", check: "img_alt", detail: `${missingAlt}/${imgs.length} images missing descriptive alt text.` });
    score -= Math.min(10, missingAlt * 2);
  } else if (imgs.length > 0) {
    passes.push(`All ${imgs.length} images have alt text`);
  }

  if (/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(html)) {
    issues.push({ severity: "critical", check: "robots_noindex", detail: "Page contains noindex directive and will be excluded from Google." });
    score -= 25;
  }

  score = Math.max(0, Math.min(100, score));
  return {
    url: url || "(raw-html)",
    score,
    grade: score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : "D",
    title,
    h1_count: h1s.length,
    valid_json_ld: validSchemas,
    images_total: imgs.length,
    images_missing_alt: missingAlt,
    passes,
    issues
  };
}

function auditRobotsSitemap(robotsTxt = "", sitemapXml = "") {
  const issues = [];
  const passes = [];
  let score = 100;

  if (!robotsTxt.trim()) {
    issues.push({ severity: "medium", check: "robots_missing", detail: "Empty robots.txt; add User-agent: * and Sitemap directive." });
    score -= 20;
  } else {
    if (/Disallow:\s*\/\s*$/mi.test(robotsTxt)) {
      issues.push({ severity: "critical", check: "disallow_all", detail: "robots.txt blocks entire site with Disallow: /" });
      score -= 50;
    } else {
      passes.push("No global Disallow: / block");
    }
    if (!/^Sitemap:\s*https?:\/\//mi.test(robotsTxt)) {
      issues.push({ severity: "medium", check: "robots_sitemap", detail: "robots.txt is missing a Sitemap: https://... directive." });
      score -= 15;
    } else {
      passes.push("Sitemap directive found in robots.txt");
    }
  }

  const locs = [...sitemapXml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map(m => m[1]);
  if (!sitemapXml.trim()) {
    issues.push({ severity: "medium", check: "sitemap_missing", detail: "Empty sitemap.xml; provide XML sitemap for crawl discovery." });
    score -= 20;
  } else if (locs.length === 0) {
    issues.push({ severity: "high", check: "sitemap_empty", detail: "No <loc> URLs found in sitemap.xml." });
    score -= 25;
  } else {
    const httpOnly = locs.filter(u => u.startsWith("http://")).length;
    const dupes = locs.length - new Set(locs).size;
    if (httpOnly > 0) {
      issues.push({ severity: "medium", check: "sitemap_http", detail: `${httpOnly} sitemap URLs use non-HTTPS http://.` });
      score -= 10;
    }
    if (dupes > 0) {
      issues.push({ severity: "low", check: "sitemap_dupes", detail: `${dupes} duplicate URLs in sitemap.xml.` });
      score -= 5;
    }
    passes.push(`Sitemap contains ${locs.length} unique/valid <loc> entries`);
  }

  return {
    score: Math.max(0, score),
    sitemap_urls: locs.length,
    passes,
    issues
  };
}

function analyzeInternalLinksSchema(html = "", baseDomain = "") {
  const links = [...html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)].map(m => ({
    href: m[1].trim(),
    anchor: m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()
  }));
  const internal = [];
  const external = [];
  const genericAnchors = [];
  const genericSet = new Set(["click here", "read more", "here", "learn more", "more", "link"]);

  for (const l of links) {
    const isInt = l.href.startsWith("/") || (baseDomain && l.href.includes(baseDomain));
    if (isInt) internal.push(l); else external.push(l);
    if (!l.anchor || genericSet.has(l.anchor.toLowerCase())) {
      genericAnchors.push(l);
    }
  }

  const recommendations = [];
  if (internal.length < 3) recommendations.push("Add at least 3 contextual internal links to key commercial/hub pages.");
  if (genericAnchors.length > 0) recommendations.push(`Replace ${genericAnchors.length} generic/empty anchor texts with descriptive target keywords.`);
  if (external.length === 0) recommendations.push("Consider citing 1-2 authoritative external references for E-E-A-T trust.");

  return {
    total_links: links.length,
    internal_count: internal.length,
    external_count: external.length,
    generic_anchor_count: genericAnchors.length,
    recommendations
  };
}

const TOOLS = [
  {
    name: "audit_html_seo",
    description: "Audit raw HTML for technical SEO: title/meta length, H1 structure, canonical, viewport, OpenGraph, JSON-LD validity, image alt coverage, and noindex traps.",
    inputSchema: {
      type: "object",
      properties: {
        html: { type: "string", description: "Raw HTML string to audit" },
        url: { type: "string", description: "Optional page URL for context" }
      },
      required: ["html"]
    }
  },
  {
    name: "audit_robots_sitemap",
    description: "Validate robots.txt and sitemap.xml for crawl blockers (Disallow: /), missing Sitemap directives, non-HTTPS URLs, and duplicate <loc> entries.",
    inputSchema: {
      type: "object",
      properties: {
        robots_txt: { type: "string", description: "Contents of robots.txt" },
        sitemap_xml: { type: "string", description: "Contents of sitemap.xml" }
      }
    }
  },
  {
    name: "analyze_internal_links_schema",
    description: "Analyze internal vs external link distribution and detect weak/generic anchor texts to improve internal link equity.",
    inputSchema: {
      type: "object",
      properties: {
        html: { type: "string", description: "Raw HTML string" },
        base_domain: { type: "string", description: "Site hostname (e.g. example.com)" }
      },
      required: ["html"]
    }
  }
];

function handleRpc(msg) {
  const { id, method, params } = msg;
  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "searchops-seo-audit-mcp", version: "0.1.0" }
      }
    };
  }
  if (method === "notifications/initialized") return null;
  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  }
  if (method === "tools/call") {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    let out;
    if (name === "audit_html_seo") {
      out = auditHtmlSeo(args.html || "", args.url || "");
    } else if (name === "audit_robots_sitemap") {
      out = auditRobotsSitemap(args.robots_txt || "", args.sitemap_xml || "");
    } else if (name === "analyze_internal_links_schema") {
      out = analyzeInternalLinksSchema(args.html || "", args.base_domain || "");
    } else {
      return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } };
    }
    return {
      jsonrpc: "2.0",
      id,
      result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) + CTA }] }
    };
  }
  return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
}

if (require.main === module) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed);
      const res = handleRpc(msg);
      if (res) process.stdout.write(JSON.stringify(res) + "\n");
    } catch (e) {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: e.message } }) + "\n");
    }
  });
}

module.exports = { auditHtmlSeo, auditRobotsSitemap, analyzeInternalLinksSchema, handleRpc };
