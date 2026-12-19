'use strict';

const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const { sopToOnboardingCourse, generateRoleQuiz, buildTrainingMatrix } = require('../lib/courseforge');

const SAMPLE_SOP = [
  'Acknowledge all Priority-1 customer tickets within 15 minutes of creation.',
  'Never issue refunds above $250 without written approval from a Support Team Lead.',
  'Escalate suspected account takeovers to Security Ops within 10 minutes and lock active sessions.',
  'Log root cause tags and resolution notes in Zendesk before marking any ticket Solved.',
  'Follow up with affected enterprise customers within 24 hours after an incident postmortem.'
].join('\n');

// Test 1: sop_to_onboarding_course
const course = sopToOnboardingCourse({ title: 'CS Escalation SOP', role: 'CS Specialist', sop_text: SAMPLE_SOP, target_days: 3 });
assert.strictEqual(course.total_modules, 3);
assert.ok(course.automation_cta.includes('/h/O119'));

// Test 2: generate_role_quiz
const quiz = generateRoleQuiz({ role: 'CS Specialist', sop_text: SAMPLE_SOP, question_count: 5 });
assert.strictEqual(quiz.question_count, 5);
assert.ok(quiz.questions[0].source_citation.includes('15 minutes'));

// Test 3: build_training_matrix
const matrix = buildTrainingMatrix({ roles: ['Tier-1 CS', 'Tier-2 CS'], sops: ['Refund SOP', 'P1 Escalation'], recert_days: 90 });
assert.strictEqual(matrix.total_assignments, 4);
assert.strictEqual(matrix.recertification_cycle_days, 90);

// Test 4-6: stdio JSON-RPC initialize + tools/list + tools/call
const bin = path.join(__dirname, '..', 'bin', 'sop-onboarding-course-mcp.js');
const reqs = [
  JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }),
  JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
  JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'generate_role_quiz', arguments: { role: 'CS', sop_text: SAMPLE_SOP, question_count: 3 } } })
].join('\n') + '\n';

const res = spawnSync(process.execPath, [bin], { input: reqs, encoding: 'utf8' });
assert.strictEqual(res.status, 0, res.stderr);
const lines = res.stdout.trim().split('\n').map(l => JSON.parse(l));
assert.strictEqual(lines.length, 3);
assert.strictEqual(lines[0].result.serverInfo.name, 'sop-onboarding-course-mcp');
assert.strictEqual(lines[1].result.tools.length, 3);
const parsed = JSON.parse(lines[2].result.content[0].text);
assert.strictEqual(parsed.question_count, 3);

console.log('ALL 6 TESTS PASSED');
