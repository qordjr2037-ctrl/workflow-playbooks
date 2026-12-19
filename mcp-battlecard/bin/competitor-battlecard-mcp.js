#!/usr/bin/env node
"use strict";

const readline = require("readline");
const {
  buildBattlecard,
  comparePricingTiers,
  scoreCompetitorSignals,
} = require("../src/engine");

const SERVER_INFO = {
  name: "competitor-battlecard-mcp",
  version: "0.1.0",
};

const TOOLS = [
  {
    name: "build_battlecard",
    description:
      "Generate a B2B SaaS competitive battlecard in Markdown with elevator positioning, strengths/weaknesses, discovery landmine questions, and an objection-handling matrix.",
    inputSchema: {
      type: "object",
      properties: {
        competitor: { type: "string", description: "Competitor company or product name" },
        our_product: { type: "string", description: "Your product name" },
        segment: { type: "string", description: "Target buyer segment (e.g. US B2B SaaS mid-market)" },
        competitor_pricing: { type: "string", description: "Competitor public pricing summary" },
        our_pricing: { type: "string", description: "Your pricing summary" },
        competitor_strengths: { type: "array", items: { type: "string" }, description: "Competitor strengths" },
        competitor_weaknesses: { type: "array", items: { type: "string" }, description: "Competitor weaknesses" },
        our_differentiators: { type: "array", items: { type: "string" }, description: "Key reasons you win" },
        common_objections: { type: "array", items: { type: "string" }, description: "Common buyer objections" },
      },
      required: ["competitor"],
    },
  },
  {
    name: "compare_pricing_tiers",
    description:
      "Compare B2B SaaS pricing tiers across vendors for a given seat count, calculating monthly cost, annual TCO with discount, effective $/seat/mo, and price spread.",
    inputSchema: {
      type: "object",
      properties: {
        seats: { type: "number", description: "Number of user seats (default 25)" },
        tiers: {
          type: "array",
          description: "Array of vendor pricing tiers to compare",
          items: {
            type: "object",
            properties: {
              vendor: { type: "string" },
              plan: { type: "string" },
              monthly_per_seat: { type: "number" },
              flat_monthly: { type: "number" },
              annual_discount_pct: { type: "number" },
            },
          },
        },
      },
      required: ["tiers"],
    },
  },
  {
    name: "score_competitor_signals",
    description:
      "Score recent competitor market signals (pricing_increase, pricing_cut, major_feature_launch, outage_or_incident, funding_or_acquisition, exec_change, review_decline) into a 0-100 threat score and sales action plan.",
    inputSchema: {
      type: "object",
      properties: {
        competitor: { type: "string", description: "Competitor name" },
        events: {
          type: "array",
          items: {
            type: "object",
            properties: {
              type: { type: "string" },
              date: { type: "string" },
              summary: { type: "string" },
            },
          },
        },
      },
      required: ["competitor", "events"],
    },
  },
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

function handleRequest(req) {
  if (!req || typeof req !== "object") return;
  const { id, method, params } = req;

  if (method === "notifications/initialized" || id === undefined) {
    return;
  }

  if (method === "initialize") {
    const clientVersion = params && params.protocolVersion ? params.protocolVersion : "2024-11-05";
    send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: clientVersion,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    });
    return;
  }

  if (method === "ping") {
    send({ jsonrpc: "2.0", id, result: {} });
    return;
  }

  if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    return;
  }

  if (method === "tools/call") {
    const toolName = params && params.name;
    const args = (params && params.arguments) || {};
    try {
      let out;
      if (toolName === "build_battlecard") {
        out = buildBattlecard(args);
      } else if (toolName === "compare_pricing_tiers") {
        out = comparePricingTiers(args);
      } else if (toolName === "score_competitor_signals") {
        out = scoreCompetitorSignals(args);
      } else {
        send({
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Unknown tool: ${toolName}` },
        });
        return;
      }
      send({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: out.markdown }],
          structuredContent: out,
        },
      });
    } catch (err) {
      send({
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: `Tool error: ${err.message}` }],
        },
      });
    }
    return;
  }

  send({
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  });
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const req = JSON.parse(trimmed);
    handleRequest(req);
  } catch (err) {
    send({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32700, message: `Parse error: ${err.message}` },
    });
  }
});
