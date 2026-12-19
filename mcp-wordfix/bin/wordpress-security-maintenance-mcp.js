#!/usr/bin/env node
import readline from "node:readline";
import { auditWpPlugins, diagnoseWpErrorLog, buildWpMaintenancePlan } from "../src/core.js";

const TOOLS = [
  {
    name: "audit_wp_plugins",
    description: "Audit WordPress plugins, versions, and PHP runtime for update risk, breaking-change priority, and staging-first update sequence.",
    inputSchema: {
      type: "object",
      properties: {
        wp_version: { type: "string", description: "WordPress core version (e.g. 6.7)" },
        php_version: { type: "string", description: "PHP runtime version (e.g. 8.2)" },
        plugins: {
          type: "array",
          description: "Installed plugins to audit",
          items: {
            type: "object",
            properties: {
              slug: { type: "string" },
              current_version: { type: "string" },
              latest_version: { type: "string" },
              days_since_update: { type: "number" }
            },
            required: ["slug"]
          }
        }
      },
      required: ["plugins"]
    }
  },
  {
    name: "diagnose_wp_error_log",
    description: "Parse WordPress debug.log or PHP fatal/WSOD stack traces to pinpoint the offending plugin/theme slug, root cause, and safe WP-CLI recovery steps.",
    inputSchema: {
      type: "object",
      properties: {
        log_text: { type: "string", description: "Raw PHP fatal error or wp-content/debug.log excerpt" }
      },
      required: ["log_text"]
    }
  },
  {
    name: "build_wp_maintenance_plan",
    description: "Generate a zero-downtime WordPress backup, staging smoke-test, visual regression, and rollback maintenance runbook.",
    inputSchema: {
      type: "object",
      properties: {
        site_url: { type: "string" },
        has_ecommerce: { type: "boolean" },
        plugin_count: { type: "number" }
      }
    }
  }
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const { id, method, params } = req;
  if (method === "initialize") {
    return send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "wordpress-security-maintenance-mcp", version: "0.1.0" }
      }
    });
  }
  if (method === "notifications/initialized") return;
  if (method === "tools/list") {
    return send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  }
  if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments || {};
    try {
      let data;
      if (name === "audit_wp_plugins") data = auditWpPlugins(args);
      else if (name === "diagnose_wp_error_log") data = diagnoseWpErrorLog(args);
      else if (name === "build_wp_maintenance_plan") data = buildWpMaintenancePlan(args);
      else throw new Error(`Unknown tool: ${name}`);
      return send({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] }
      });
    } catch (err) {
      return send({
        jsonrpc: "2.0",
        id,
        result: { isError: true, content: [{ type: "text", text: String(err.message || err) }] }
      });
    }
  }
  if (id !== undefined) {
    send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
