#!/usr/bin/env node
'use strict';

const readline = require('readline');
const {
  generateClassroomQuiz,
  buildSpacedRepetitionSchedule,
  auditClassMasteryGaps,
} = require('../src/engine');

const SERVER_INFO = {
  name: 'classroom-quiz-spaced-repetition-mcp',
  version: '0.1.0',
};

const TOOLS = [
  {
    name: 'generate_classroom_quiz',
    description: 'Convert lesson notes or key terms into a Google Classroom multiple-choice review quiz with answer key, distractors, and Kahoot/Forms CSV export.',
    inputSchema: {
      type: 'object',
      properties: {
        unit_topic: { type: 'string' },
        grade_level: { type: 'string' },
        lesson_notes: { type: 'string', description: 'Lines of "Term: definition" or key facts.' },
        num_questions: { type: 'number' },
      },
      required: ['lesson_notes'],
    },
  },
  {
    name: 'build_spaced_repetition_schedule',
    description: 'Build a 1-3-7-21 day spaced-repetition Classroom assignment calendar from unit start date and lesson topics.',
    inputSchema: {
      type: 'object',
      properties: {
        course_name: { type: 'string' },
        start_date: { type: 'string', description: 'YYYY-MM-DD' },
        topics: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'audit_class_mastery_gaps',
    description: 'Analyze student quiz scores by standard/question to pinpoint reteach priorities and auto-generate next-week review quiz targets.',
    inputSchema: {
      type: 'object',
      properties: {
        course_name: { type: 'string' },
        question_results: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              standard: { type: 'string' },
              pct_correct: { type: 'number' },
            },
          },
        },
      },
      required: ['question_results'],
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
      if (name === 'generate_classroom_quiz') data = generateClassroomQuiz(args);
      else if (name === 'build_spaced_repetition_schedule') data = buildSpacedRepetitionSchedule(args);
      else if (name === 'audit_class_mastery_gaps') data = auditClassMasteryGaps(args);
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
