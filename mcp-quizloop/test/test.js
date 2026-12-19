'use strict';

const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const {
  generateClassroomQuiz,
  buildSpacedRepetitionSchedule,
  auditClassMasteryGaps,
} = require('../src/engine');

const r1 = generateClassroomQuiz({
  unit_topic: 'Cell Biology',
  grade_level: 'Grade 7',
  lesson_notes: 'Mitochondria: Powerhouse that produces ATP\nChloroplast: Site of photosynthesis in plant cells\nNucleus: Stores genetic DNA instructions',
  num_questions: 3,
});
assert.strictEqual(r1.question_count, 3);
assert.ok(r1.kahoot_csv.includes('Mitochondria'));
assert.ok(r1.next_step.includes('/h/M116'));

const r2 = buildSpacedRepetitionSchedule({
  course_name: 'Grade 7 Science',
  start_date: '2026-12-21',
  topics: ['Cell Organelles', 'Mitosis'],
});
assert.strictEqual(r2.total_scheduled_quizzes, 8);

const r3 = auditClassMasteryGaps({
  course_name: 'Grade 7 Science',
  question_results: [
    { standard: 'MS-LS1-2', pct_correct: 42 },
    { standard: 'MS-LS1-3', pct_correct: 88 },
  ],
});
assert.strictEqual(r3.reteach_count, 1);
assert.strictEqual(r3.mastered_count, 1);

const bin = path.join(__dirname, '..', 'bin', 'classroom-quiz-spaced-repetition-mcp.js');
const payload = [
  JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
  JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
  JSON.stringify({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'build_spaced_repetition_schedule', arguments: { course_name: 'Bio 7', start_date: '2026-12-21' } },
  }),
].join('\n') + '\n';

const proc = spawnSync(process.execPath, [bin], { input: payload, encoding: 'utf8' });
assert.strictEqual(proc.status, 0, proc.stderr);
const lines = proc.stdout.trim().split('\n').map(l => JSON.parse(l));
assert.strictEqual(lines.length, 3);
assert.strictEqual(lines[0].result.serverInfo.name, 'classroom-quiz-spaced-repetition-mcp');
assert.strictEqual(lines[1].result.tools.length, 3);
assert.ok(lines[2].result.content[0].text.includes('Bio 7'));

console.log('ALL 6 TESTS PASSED');
