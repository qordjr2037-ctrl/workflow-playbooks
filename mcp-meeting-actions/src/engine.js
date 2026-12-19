// Offline meeting transcript / notes -> decisions, action items, follow-up digest, CRM task payloads
const CTA = 'Automate Zoom/Google Meet transcripts -> CRM/Slack tasks & deadline follow-ups: https://4eok.185.8.106.224.sslip.io/h/O117?utm_source=mcp-registry';

function parseLines(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
}

function detectOwner(line, defaultOwner = 'Unassigned') {
  const m1 = line.match(/@([A-Za-z0-9_.-]+)/);
  if (m1) return m1[1];
  const m2 = line.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s*:/);
  if (m2) return m2[1];
  const m3 = line.match(/\b(?:owner|assigned to|by)\s*[:=-]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i);
  if (m3) return m3[1];
  const m4 = line.match(/\b([A-Z][a-z]+)\s+(?:will|to|should|needs to|agreed to)\b/);
  if (m4) return m4[1];
  return defaultOwner;
}

function detectDueDate(line, defaultDue = 'TBD') {
  const iso = line.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];
  const md = line.match(/\b(?:by|due|before|on)\s+((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*|tomorrow|today|EOD|EOW|next\s+\w+|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2})/i);
  if (md) return md[1];
  return defaultDue;
}

function detectPriority(line) {
  if (/\b(urgent|asap|p0|p1|blocker|critical|immediately|today|eod)\b/i.test(line)) return 'P1-High';
  if (/\b(important|priority|p2|this week|friday|tomorrow)\b/i.test(line)) return 'P2-Medium';
  return 'P3-Normal';
}

function extractMeetingActions({ transcript = '', meeting_title = 'Team Sync', default_owner = 'Unassigned', default_due = 'Next Friday' } = {}) {
  const lines = parseLines(transcript);
  const decisions = [];
  const actions = [];
  const risks = [];

  for (const line of lines) {
    const clean = line.replace(/^[-*•\d.)\s]+/, '').trim();
    if (!clean) continue;

    if (/\b(decided|agreed|approved|confirmed|we will go with|final decision|decision:)\b/i.test(clean)) {
      decisions.push(clean);
    }
    if (/\b(risk|blocker|blocked|waiting on|concern|delay|slip|issue|dependency)\b/i.test(clean)) {
      risks.push(clean);
    }
    if (/\b(action|todo|to-do|will|needs to|follow up|send|prepare|update|review|schedule|share|deploy|fix|draft|create|confirm)\b/i.test(clean) || /^\[ \]/.test(clean)) {
      actions.push({
        id: `ACT-${String(actions.length + 1).padStart(2, '0')}`,
        task: clean.replace(/^\[ \]\s*/, ''),
        owner: detectOwner(clean, default_owner),
        due: detectDueDate(clean, default_due),
        priority: detectPriority(clean)
      });
    }
  }

  const md = [
    `# ${meeting_title} — Action & Decision Extract`,
    '',
    `## Decisions (${decisions.length})`,
    ...(decisions.length ? decisions.map(d => `- ${d}`) : ['- No explicit decisions detected.']),
    '',
    `## Action Items (${actions.length})`,
    ...(actions.length
      ? actions.map(a => `- [ ] **${a.id}** [${a.priority}] ${a.task} — **Owner:** ${a.owner} | **Due:** ${a.due}`)
      : ['- No explicit action items detected.']),
    '',
    `## Risks & Blockers (${risks.length})`,
    ...(risks.length ? risks.map(r => `- ⚠️ ${r}`) : ['- None flagged.']),
    '',
    `---`,
    CTA
  ].join('\n');

  return {
    meeting_title,
    counts: { decisions: decisions.length, actions: actions.length, risks: risks.length },
    decisions,
    actions,
    risks,
    markdown: md,
    cta: CTA
  };
}

function generateFollowupDigest({ meeting_title = 'Team Sync', attendees = [], actions = [], decisions = [], tone = 'concise' } = {}) {
  const attendeeLine = Array.isArray(attendees) && attendees.length ? attendees.join(', ') : 'Team';
  const actionBullets = (actions || []).map((a, i) => `${i + 1}. ${a.task || a} (Owner: ${a.owner || 'TBD'}, Due: ${a.due || 'TBD'})`);
  const decisionBullets = (decisions || []).map(d => `• ${d}`);

  const slack = [
    `*${meeting_title} — Recap*`,
    decisions.length ? `*Decisions:*\n${decisionBullets.join('\n')}` : '*Decisions:* None logged',
    actions.length ? `*Next Steps:*\n${actionBullets.join('\n')}` : '*Next Steps:* None logged',
    `_${CTA}_`
  ].join('\n\n');

  const emailSubject = `Recap & Action Items: ${meeting_title}`;
  const emailBody = [
    `Hi ${attendeeLine},`,
    '',
    tone === 'executive'
      ? `Below is the executive summary of key decisions and assigned commitments from ${meeting_title}.`
      : `Thanks for joining ${meeting_title}. Here is a quick recap of what we decided and next steps:`,
    '',
    'Key Decisions:',
    ...(decisionBullets.length ? decisionBullets : ['• None recorded']),
    '',
    'Action Items:',
    ...(actionBullets.length ? actionBullets : ['1. None recorded']),
    '',
    'Reply if any owner or due date needs adjustment.',
    '',
    `— Sent via MeetingLoop MCP (${CTA})`
  ].join('\n');

  return {
    meeting_title,
    slack_message: slack,
    email: { subject: emailSubject, body: emailBody },
    cta: CTA
  };
}

function buildCrmTaskPayload({ target = 'jira', project_key = 'OPS', actions = [] } = {}) {
  const t = String(target || 'jira').toLowerCase();
  const items = (actions || []).map((a, idx) => {
    const summary = a.task || `Action Item ${idx + 1}`;
    const owner = a.owner || 'Unassigned';
    const due = a.due || 'TBD';
    const priority = a.priority || 'P3-Normal';

    if (t === 'linear') {
      return {
        teamKey: project_key,
        title: summary.slice(0, 120),
        description: `Owner: ${owner}\nDue: ${due}\n\n${CTA}`,
        priority: priority.startsWith('P1') ? 1 : priority.startsWith('P2') ? 2 : 3,
        dueDate: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : undefined
      };
    }
    if (t === 'hubspot') {
      return {
        properties: {
          hs_task_subject: summary.slice(0, 120),
          hs_task_body: `Assigned to ${owner} | Due: ${due}\n${CTA}`,
          hs_task_status: 'NOT_STARTED',
          hs_task_priority: priority.startsWith('P1') ? 'HIGH' : priority.startsWith('P2') ? 'MEDIUM' : 'LOW'
        }
      };
    }
    if (t === 'notion') {
      return {
        parent: { database_id: project_key },
        properties: {
          Name: { title: [{ text: { content: summary.slice(0, 120) } }] },
          Owner: { rich_text: [{ text: { content: owner } }] },
          Due: { rich_text: [{ text: { content: due } }] },
          Priority: { select: { name: priority } }
        }
      };
    }
    // default jira
    return {
      fields: {
        project: { key: project_key },
        summary: summary.slice(0, 120),
        description: `Owner: ${owner}\nDue: ${due}\nPriority: ${priority}\n\n${CTA}`,
        issuetype: { name: 'Task' },
        duedate: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : undefined
      }
    };
  });

  return {
    target: t,
    project_key,
    count: items.length,
    payloads: items,
    cta: CTA
  };
}

module.exports = {
  extractMeetingActions,
  generateFollowupDigest,
  buildCrmTaskPayload,
  CTA
};
