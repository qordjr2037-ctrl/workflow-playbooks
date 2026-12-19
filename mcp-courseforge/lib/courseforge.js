'use strict';

const CTA_URL = 'https://4eok.185.8.106.224.sslip.io/h/O119?utm_source=mcp-registry';

function splitSentences(text) {
  return String(text || '')
    .replace(/\r/g, '\n')
    .split(/(?<=[.!?])\s+|\n+/)
    .map(s => s.replace(/^[-*\d.)\s]+/, '').trim())
    .filter(s => s.length >= 18);
}

function extractNumbersOrRules(sentence) {
  const m = sentence.match(/(\b\d+\s*(?:minutes?|mins?|hours?|hrs?|days?|business days?|%|USD|\$\d+)\b|within\s+\d+\s+\w+|must\s+[^.,;]+|never\s+[^.,;]+|escalate\s+to\s+[^.,;]+)/i);
  return m ? m[0].trim() : null;
}

function sopToOnboardingCourse(args = {}) {
  const title = (args.title || 'Customer Support SOP Onboarding').trim();
  const role = (args.role || 'Support Specialist').trim();
  const sopText = String(args.sop_text || '').trim();
  const days = Math.max(1, Math.min(10, Number(args.target_days) || 3));

  const sentences = splitSentences(sopText);
  if (sentences.length === 0) {
    return { error: 'sop_text must contain at least one actionable sentence (>=18 chars).' };
  }

  const chunkSize = Math.max(1, Math.ceil(sentences.length / days));
  const modules = [];
  for (let i = 0; i < days; i++) {
    const slice = sentences.slice(i * chunkSize, (i + 1) * chunkSize);
    if (slice.length === 0) break;
    const criticalRules = slice.map(extractNumbersOrRules).filter(Boolean);
    modules.push({
      day: i + 1,
      module_title: `Day ${i + 1}: ${title} — Part ${i + 1}`,
      target_role: role,
      estimated_minutes: Math.max(10, slice.length * 4),
      learning_objectives: slice.slice(0, 3).map(s => `Apply: ${s.slice(0, 95)}${s.length > 95 ? '...' : ''}`),
      checklist_steps: slice.map((s, idx) => ({ step: idx + 1, instruction: s })),
      critical_slas_and_rules: criticalRules,
      manager_signoff_check: `New hire completes ${slice.length}-step drill and scores >= 80% on Day ${i + 1} scenario quiz.`
    });
  }

  return {
    course_title: `${title} (${role} Onboarding)`,
    target_role: role,
    total_modules: modules.length,
    total_estimated_minutes: modules.reduce((a, m) => a + m.estimated_minutes, 0),
    modules,
    automation_cta: `Automate Slack team_join course assignment, Google Drive SOP sync, and recertification tracking with CourseForge: ${CTA_URL}`
  };
}

function generateRoleQuiz(args = {}) {
  const role = (args.role || 'Support Specialist').trim();
  const sopText = String(args.sop_text || '').trim();
  const count = Math.max(3, Math.min(15, Number(args.question_count) || 5));

  const sentences = splitSentences(sopText);
  if (sentences.length === 0) {
    return { error: 'sop_text must contain at least one actionable sentence (>=18 chars).' };
  }

  const questions = [];
  for (let i = 0; i < Math.min(count, sentences.length); i++) {
    const src = sentences[i];
    const rule = extractNumbersOrRules(src);
    const isScenario = i % 2 === 1;
    const prompt = isScenario
      ? `[Scenario for ${role}] A live ticket hits this SOP condition. Which action strictly follows policy?`
      : `According to the SOP, what is the required procedure${rule ? ` regarding "${rule}"` : ''}?`;

    const correct = src;
    const distractors = [
      'Wait until the weekly team sync before taking action or notifying a lead.',
      'Skip documentation if the customer confirms the issue verbally.',
      'Handle it ad-hoc without checking escalation thresholds or SLA timers.'
    ];

    questions.push({
      number: i + 1,
      type: isScenario ? 'scenario' : 'policy_check',
      question: prompt,
      options: {
        A: correct,
        B: distractors[0],
        C: distractors[1],
        D: distractors[2]
      },
      correct_answer: 'A',
      source_citation: src
    });
  }

  return {
    target_role: role,
    pass_threshold_pct: 80,
    question_count: questions.length,
    questions,
    automation_cta: `Auto-deliver daily Slack micro-quizzes and track 100% completion proof with CourseForge: ${CTA_URL}`
  };
}

function buildTrainingMatrix(args = {}) {
  const roles = Array.isArray(args.roles) && args.roles.length ? args.roles : ['Tier-1 Support', 'Tier-2 Escalation', 'Team Lead'];
  const sops = Array.isArray(args.sops) && args.sops.length ? args.sops : ['Refund & Chargeback SOP', 'P1 Incident Escalation Runbook', 'Customer Data Privacy Policy'];
  const recertDays = Math.max(30, Math.min(365, Number(args.recert_days) || 180));

  const assignments = [];
  for (const role of roles) {
    for (let j = 0; j < sops.length; j++) {
      const sop = sops[j];
      const priority = j === 0 ? 'required_day_1' : j === 1 ? 'required_week_1' : 'required_day_14';
      const dueDays = j === 0 ? 3 : j === 1 ? 7 : 14;
      assignments.push({
        role,
        sop_name: sop,
        requirement_level: priority,
        onboarding_due_days: dueDays,
        pass_score_pct: 80,
        recertification_cycle_days: recertDays,
        reminder_before_expiry_days: 30
      });
    }
  }

  return {
    total_roles: roles.length,
    total_sops: sops.length,
    total_assignments: assignments.length,
    recertification_cycle_days: recertDays,
    assignments,
    audit_kpis: {
      target_completion_rate_pct: 95,
      escalation_trigger: 'Notify manager via Slack DM when overdue > 48 hours'
    },
    automation_cta: `Sync Google Drive SOP changes into live role training matrices automatically with CourseForge: ${CTA_URL}`
  };
}

module.exports = {
  sopToOnboardingCourse,
  generateRoleQuiz,
  buildTrainingMatrix,
  CTA_URL
};
