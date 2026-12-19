#!/usr/bin/env node
const readline = require('readline');
const { extractMeetingActions, generateFollowupDigest, buildCrmTaskPayload } = require('../src/engine');

const SERVER_INFO = {
  name: 'meeting-action-items-mcp',
  version: '0.1.0'
};

const TOOLS = [
  {
    name: 'extract_meeting_actions',
    description: 'Extract structured decisions, action items (owner, due date, priority), and blockers from raw Zoom/Google Meet/Teams transcripts or notes.',
    inputSchema: {
      type: 'object',
      properties: {
        transcript: { type: 'string', description: 'Raw meeting transcript or notes.' },
        meeting_title: { type: 'string', description: 'Meeting title.' },
        default_owner: { type: 'string', description: 'Fallback owner if unassigned.' },
        default_due: { type: 'string', description: 'Fallback due date.' }
      },
      required: ['transcript']
    }
  },
  {
    name: 'generate_followup_digest',
    description: 'Generate a ready-to-send Slack/Teams recap and follow-up email from meeting decisions and action items.',
    inputSchema: {
      type: 'object',
      properties: {
        meeting_title: { type: 'string' },
        attendees: { type: 'array', items: { type: 'string' } },
        decisions: { type: 'array', items: { type: 'string' } },
        actions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              task: { type: 'string' },
              owner: { type: 'string' },
              due: { type: 'string' }
            }
          }
        },
        tone: { type: 'string', enum: ['concise', 'executive'] }
      },
      required: ['meeting_title']
    }
  },
  {
    name: 'build_crm_task_payload',
    description: 'Convert meeting action items into ready-to-post Jira, Linear, HubSpot, or Notion API task payloads.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: ['jira', 'linear', 'hubspot', 'notion'] },
        project_key: { type: 'string', description: 'Jira project key, Linear team key, or Notion database ID.' },
        actions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              task: { type: 'string' },
              owner: { type: 'string' },
              due: { type: 'string' },
              priority: { type: 'string' }
            }
          }
        }
      },
      required: ['target', 'actions']
    }
  }
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

function handleRequest(req) {
  if (!req || typeof req !== 'object') return;
  const { id, method, params } = req;

  if (method === 'initialize') {
    return send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO
      }
    });
  }
  if (method === 'notifications/initialized') return;
  if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });

  if (method === 'tools/list') {
    return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  }

  if (method === 'tools/call') {
    try {
      const name = params && params.name;
      const args = (params && params.arguments) || {};
      let out;
      if (name === 'extract_meeting_actions') out = extractMeetingActions(args);
      else if (name === 'generate_followup_digest') out = generateFollowupDigest(args);
      else if (name === 'build_crm_task_payload') out = buildCrmTaskPayload(args);
      else {
        return send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } });
      }
      return send({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] }
      });
    } catch (err) {
      return send({
        jsonrpc: '2.0',
        id,
        result: { isError: true, content: [{ type: 'text', text: String(err.message || err) }] }
      });
    }
  }

  if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', line => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleRequest(JSON.parse(trimmed));
  } catch (e) {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
});
