#!/usr/bin/env node
"use strict";

const readline = require("readline");
const {
  classifyModerationRisk,
  draftModerationAction,
  auditCommunityPolicy,
} = require("../src/engine");

const SERVER_INFO = {
  name: "trust-safety-moderation-mcp",
  version: "0.1.0",
};

const TOOLS = [
  {
    name: "classify_moderation_risk",
    description:
      "Score a Discord, Discourse, or Slack community post/message for phishing/scams, PII/doxxing, harassment, impersonation, spam, and NSFW risk offline (0-100) with recommended moderation action.",
    inputSchema: {
      type: "object",
      properties: {
        content: { type: "string", description: "Message or post text to triage" },
        platform: {
          type: "string",
          enum: ["discord", "discourse", "slack", "forum", "other"],
          description: "Community platform (default: discord)",
        },
        account_age_days: {
          type: "number",
          description: "Optional author account age in days for new-account risk weighting",
        },
        prior_warnings: {
          type: "number",
          description: "Optional count of prior moderation warnings",
        },
      },
      required: ["content"],
    },
  },
  {
    name: "draft_moderation_action",
    description:
      "Draft a neutral, policy-cited member moderation notice with appeal instructions plus a structured JSON mod-log audit record.",
    inputSchema: {
      type: "object",
      properties: {
        violation_category: {
          type: "string",
          description: "Category (e.g. phishing_scam, harassment_abuse, spam_promo)",
        },
        action: {
          type: "string",
          enum: ["warning", "content_removed", "timeout", "mute", "temp_ban", "perm_ban"],
          description: "Enforcement action taken",
        },
        platform: { type: "string", description: "Platform name (discord, discourse, slack)" },
        community_name: { type: "string", description: "Name of the community" },
        username: { type: "string", description: "Member handle or name" },
        policy_rule: { type: "string", description: "Rule section cited (e.g. Rule 2: No Spam or Scams)" },
        appeal_url: { type: "string", description: "Optional appeal form or channel URL" },
        moderator_note: { type: "string", description: "Optional brief factual context" },
      },
      required: ["violation_category", "action"],
    },
  },
  {
    name: "audit_community_policy",
    description:
      "Audit community guidelines text against 8 standard Trust & Safety controls (harassment, spam/scams, PII/doxxing, NSFW, impersonation, ban evasion, appeals, enforcement ladder) and output missing clauses.",
    inputSchema: {
      type: "object",
      properties: {
        policy_text: {
          type: "string",
          description: "Full text of the community rules / guidelines to audit",
        },
      },
      required: ["policy_text"],
    },
  },
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

function handleRequest(req) {
  if (!req || typeof req !== "object") return;
  const { id, method, params } = req;

  if (method === "notifications/initialized") {
    return;
  }
  if (method === "initialize") {
    return send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: (params && params.protocolVersion) || "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    });
  }
  if (method === "ping") {
    return send({ jsonrpc: "2.0", id, result: {} });
  }
  if (method === "tools/list") {
    return send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  }
  if (method === "tools/call") {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    try {
      let out;
      if (name === "classify_moderation_risk") {
        out = classifyModerationRisk(args);
      } else if (name === "draft_moderation_action") {
        out = draftModerationAction(args);
      } else if (name === "audit_community_policy") {
        out = auditCommunityPolicy(args);
      } else {
        return send({
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Unknown tool: ${name}` },
        });
      }
      return send({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: out.markdown }],
          structuredContent: out,
        },
      });
    } catch (err) {
      return send({
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: `Error: ${err.message}` }],
        },
      });
    }
  }
  if (id !== undefined) {
    return send({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleRequest(JSON.parse(trimmed));
  } catch (err) {
    send({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32700, message: "Parse error" },
    });
  }
});
