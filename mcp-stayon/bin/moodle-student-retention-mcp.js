#!/usr/bin/env node
const readline = require("readline");
const {
  scoreStudentRisk,
  generateInterventionOutreach,
  auditCohortRetentionRoi
} = require("../lib/retention");

const SERVER_INFO = {
  name: "moodle-student-retention-mcp",
  version: "0.1.0"
};

const TOOLS = [
  {
    name: "score_student_risk",
    description: "Score a Moodle student's early-alert dropout risk (0-100), risk tier, factors, and recommended intervention SLA.",
    inputSchema: {
      type: "object",
      properties: {
        days_inactive: { type: "number", description: "Days since last Moodle login" },
        missed_assignments: { type: "number", description: "Number of missed assignments" },
        total_assignments: { type: "number", description: "Total assignments assigned so far" },
        current_grade_pct: { type: "number", description: "Current course grade percentage (0-100)" },
        grade_delta_pct: { type: "number", description: "Recent grade change percentage (negative means drop)" },
        forum_posts: { type: "number", description: "Number of forum posts in the course" },
        term_week: { type: "number", description: "Current week of the term (1-16)" }
      }
    }
  },
  {
    name: "generate_intervention_outreach",
    description: "Generate an empathetic student Moodle/email check-in, 1-click faculty confirmation prompt, and advisor case note.",
    inputSchema: {
      type: "object",
      properties: {
        student_name: { type: "string" },
        course_name: { type: "string" },
        risk_tier: { type: "string", enum: ["Critical", "High", "Watch"] },
        missed_item: { type: "string" },
        advisor_name: { type: "string" }
      }
    }
  },
  {
    name: "audit_cohort_retention_roi",
    description: "Calculate saved students, retained tuition revenue, advisor hours saved, and ROI of Moodle early-alert automation.",
    inputSchema: {
      type: "object",
      properties: {
        active_students: { type: "number", description: "Active Moodle students" },
        annual_attrition_pct: { type: "number", description: "Current annual attrition percentage" },
        tuition_per_student_usd: { type: "number", description: "Annual tuition per student (USD)" },
        retention_lift_pct: { type: "number", description: "Expected relative reduction in dropouts (%)" }
      }
    }
  }
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

function handle(msg) {
  if (!msg || typeof msg !== "object") return;
  const { id, method, params } = msg;
  if (method === "notifications/initialized") return;
  if (method === "ping") {
    return send({ jsonrpc: "2.0", id, result: {} });
  }
  if (method === "initialize") {
    return send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: (params && params.protocolVersion) || "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO
      }
    });
  }
  if (method === "tools/list") {
    return send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  }
  if (method === "tools/call") {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    let out;
    if (name === "score_student_risk") out = scoreStudentRisk(args);
    else if (name === "generate_intervention_outreach") out = generateInterventionOutreach(args);
    else if (name === "audit_cohort_retention_roi") out = auditCohortRetentionRoi(args);
    else {
      return send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } });
    }
    return send({
      jsonrpc: "2.0",
      id,
      result: {
        content: [{ type: "text", text: JSON.stringify(out, null, 2) }]
      }
    });
  }
  if (id !== undefined) {
    send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const s = line.trim();
  if (!s) return;
  try {
    handle(JSON.parse(s));
  } catch (err) {
    send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } });
  }
});
