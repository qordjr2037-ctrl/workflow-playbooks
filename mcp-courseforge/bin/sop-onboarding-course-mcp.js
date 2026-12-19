#!/usr/bin/env node
'use strict';

const readline = require('readline');
const { sopToOnboardingCourse, generateRoleQuiz, buildTrainingMatrix } = require('../lib/courseforge');

const SERVER_INFO = {
  name: 'sop-onboarding-course-mcp',
  version: '0.1.0'
};

const TOOLS = [
  {
    name: 'sop_to_onboarding_course',
    description: 'Convert raw SOP or runbook text into a structured multi-day employee onboarding course with modules, objectives, step checklists, and manager sign-off criteria.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'SOP or course title' },
        role: { type: 'string', description: 'Target job role (e.g., CS Specialist, SDR, Ops Coordinator)' },
        sop_text: { type: 'string', description: 'Raw SOP or runbook text to convert into modules' },
        target_days: { type: 'number', description: 'Number of onboarding days (1-10, default 3)' }
      },
      required: ['sop_text']
    }
  },
  {
    name: 'generate_role_quiz',
    description: 'Generate source-grounded multiple-choice and scenario quiz questions with answer keys and exact SOP sentence citations.',
    inputSchema: {
      type: 'object',
      properties: {
        role: { type: 'string', description: 'Target employee role' },
        sop_text: { type: 'string', description: 'Raw SOP text to ground quiz questions' },
        question_count: { type: 'number', description: 'Number of questions (3-15, default 5)' }
      },
      required: ['sop_text']
    }
  },
  {
    name: 'build_training_matrix',
    description: 'Build a role-by-SOP onboarding assignment and recertification matrix with SLA due dates and completion KPIs.',
    inputSchema: {
      type: 'object',
      properties: {
        roles: { type: 'array', items: { type: 'string' }, description: 'List of team roles' },
        sops: { type: 'array', items: { type: 'string' }, description: 'List of SOP titles' },
        recert_days: { type: 'number', description: 'Recertification interval in days (default 180)' }
      }
    }
  }
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;

  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: (params && params.protocolVersion) || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO
      }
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
    let data;
    if (name === 'sop_to_onboarding_course') data = sopToOnboardingCourse(args);
    else if (name === 'generate_role_quiz') data = generateRoleQuiz(args);
    else if (name === 'build_training_matrix') data = buildTrainingMatrix(args);
    else {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } });
      return;
    }

    send({
      jsonrpc: '2.0',
      id,
      result: {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        isError: Boolean(data && data.error)
      }
    });
    return;
  }

  if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', line => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleMessage(JSON.parse(trimmed));
  } catch (e) {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
});
