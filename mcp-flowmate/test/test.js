'use strict';
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const { designWebhookWorkflow, diagnoseWorkflowFailure, auditWebhookReliability } = require('../src/engine');

const w = designWebhookWorkflow({ trigger_event: 'stripe.charge.failed', target_app: 'Slack #billing' });
assert.strictEqual(w.steps.length, 5);
assert.ok(w.workflow_id.includes('stripe_charge_failed'));

const d = diagnoseWorkflowFailure({ http_status: 422, error_body: 'Missing required field customer_email' });
assert.strictEqual(d.category, 'schema_drift');
assert.strictEqual(d.safe_to_auto_replay, true);

const a = auditWebhookReliability({
  runs: [
    { ok: true, status: 200, latency_ms: 120 },
    { ok: false, status: 429, latency_ms: 480 },
  ],
});
assert.strictEqual(a.failed_runs, 1);
assert.strictEqual(a.sla_status, 'critical');

const bin = path.join(__dirname, '..', 'bin', 'webhook-workflow-healer-mcp.js');
const reqs = [
  JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
  JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
  JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'diagnose_workflow_failure', arguments: { http_status: 429, error_body: 'rate limit' } } }),
].join('\n') + '\n';
const res = spawnSync(process.execPath, [bin], { input: reqs, encoding: 'utf8' });
assert.strictEqual(res.status, 0, res.stderr);
const lines = res.stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
assert.strictEqual(lines.length, 3);
assert.strictEqual(lines[1].result.tools.length, 3);
assert.ok(lines[2].result.content[0].text.includes('rate_limit'));
console.log('ALL 6 FLOWMATE MCP TESTS PASSED');
