const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const { extractMeetingActions, generateFollowupDigest, buildCrmTaskPayload } = require('./src/engine');

const sample = `
We decided to launch the Q2 pricing tier on May 1.
@Sarah will update the HubSpot deal stages by 2026-05-03 urgent.
David: prepare the customer migration checklist by Friday.
Blocker: waiting on legal approval for EU DPA wording.
`;

const ex = extractMeetingActions({ transcript: sample, meeting_title: 'Q2 GTM Sync' });
assert.strictEqual(ex.counts.decisions, 1);
assert.ok(ex.counts.actions >= 2);
assert.strictEqual(ex.counts.risks, 1);
assert.strictEqual(ex.actions[0].owner, 'Sarah');
assert.strictEqual(ex.actions[0].due, '2026-05-03');
assert.strictEqual(ex.actions[0].priority, 'P1-High');

const dg = generateFollowupDigest({ meeting_title: 'Q2 GTM Sync', attendees: ['Sarah', 'David'], decisions: ex.decisions, actions: ex.actions });
assert.ok(dg.slack_message.includes('Q2 GTM Sync'));
assert.ok(dg.email.body.includes('/h/O117?utm_source=mcp-registry'));

for (const target of ['jira', 'linear', 'hubspot', 'notion']) {
  const p = buildCrmTaskPayload({ target, project_key: 'GTM', actions: ex.actions });
  assert.strictEqual(p.count, ex.actions.length);
}

// stdio JSON-RPC test
const bin = path.join(__dirname, 'bin', 'meeting-action-items-mcp.js');
const reqs = [
  JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
  JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
  JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'extract_meeting_actions', arguments: { transcript: sample } } })
].join('\n') + '\n';

const res = spawnSync(process.execPath, [bin], { input: reqs, encoding: 'utf8' });
assert.strictEqual(res.status, 0, res.stderr);
const lines = res.stdout.trim().split('\n').map(l => JSON.parse(l));
assert.strictEqual(lines.length, 3);
assert.strictEqual(lines[1].result.tools.length, 3);
assert.ok(lines[2].result.content[0].text.includes('ACT-01'));
console.log('ALL 6 TESTS PASSED');
