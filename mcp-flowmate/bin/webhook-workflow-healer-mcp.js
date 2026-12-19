#!/usr/bin/env node
'use strict';

const readline = require('readline');
const {
  designWebhookWorkflow,
  diagnoseWorkflowFailure,
  auditWebhookReliability,
} = require('../src/engine');

const SERVER_INFO = {
  name: 'webhook-workflow-healer-mcp',
  version: '0.1.0',
};

const TOOLS = [
  {
    name: 'design_webhook_workflow',
    description: 'Generate a production Stripe/SaaS webhook to Slack/Sheets automation blueprint with signature verification, idempotency, retries, and DLQ healing.',
    inputSchema: {
      type: 'object',
      properties: {
        trigger_event: { type: 'string' },
        target_app: { type: 'string' },
        condition: { type: 'string' },
      },
      required: ['trigger_event'],
    },
  },
  {
    name: 'diagnose_workflow_failure',
    description: 'Diagnose broken webhook/Zapier/Make automation failures (429 rate limits, 401 OAuth expiry, 422 schema drift, 5xx) and output a self-healing fix.',
    inputSchema: {
      type: 'object',
      properties: {
        http_status: { type: 'number' },
        error_body: { type: 'string' },
        payload_keys: { type: 'array', items: { type: 'string' } },
      },
      required: ['http_status'],
    },
  },
  {
    name: 'audit_webhook_reliability',
    description: 'Audit webhook execution logs for SLA health, error code breakdown, and average latency.',
    inputSchema: {
      type: 'object',
      properties: {
        runs: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              ok: { type: 'boolean' },
              status: { type: 'number' },
              latency_ms: { type: 'number' },
            },
          },
        },
      },
      required: ['runs'],
    },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function handleRequest(req) {
  if (!req || typeof req !== 'object') return;
  const { id, method, params } = req;

  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    });
    return;
  }
  if (method === 'notifications/initialized') return;
  if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    return;
  }
  if (method === 'tools/call') {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    try {
      let data;
      if (name === 'design_webhook_workflow') data = designWebhookWorkflow(args);
      else if (name === 'diagnose_workflow_failure') data = diagnoseWorkflowFailure(args);
      else if (name === 'audit_webhook_reliability') data = auditWebhookReliability(args);
      else {
        send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } });
        return;
      }
      send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] } });
    } catch (err) {
      send({ jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: String(err.message || err) }] } });
    }
    return;
  }
  if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const t = line.trim();
  if (!t) return;
  try { handleRequest(JSON.parse(t)); }
  catch (e) { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
});
