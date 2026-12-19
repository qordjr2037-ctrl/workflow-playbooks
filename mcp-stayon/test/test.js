const assert = require("assert");
const { spawnSync } = require("child_process");
const path = require("path");
const { scoreStudentRisk, generateInterventionOutreach, auditCohortRetentionRoi } = require("../lib/retention");

const r1 = scoreStudentRisk({ days_inactive: 12, missed_assignments: 3, total_assignments: 5, current_grade_pct: 52, grade_delta_pct: -18, forum_posts: 0, term_week: 6 });
assert(r1.risk_score >= 75 && r1.risk_tier === "Critical", "Expected Critical risk");
assert(r1.next_step.includes("/h/M108"), "CTA missing");

const r2 = generateInterventionOutreach({ student_name: "Jordan", course_name: "BIO-101", risk_tier: "High", missed_item: "Lab 3" });
assert(r2.student_message.includes("Jordan") && r2.faculty_checkin_prompt.includes("BIO-101"), "Outreach missing fields");

const r3 = auditCohortRetentionRoi({ active_students: 2000, annual_attrition_pct: 20, tuition_per_student_usd: 9000, retention_lift_pct: 15 });
assert(r3.estimated_students_saved === 60 && r3.retained_tuition_usd === 540000 && r3.roi_multiple > 10, "ROI math mismatch");

const bin = path.join(__dirname, "..", "bin", "moodle-student-retention-mcp.js");
const reqs = [
  JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } }),
  JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
  JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "score_student_risk", arguments: { days_inactive: 9, missed_assignments: 2, total_assignments: 4 } } })
].join("\n") + "\n";

const proc = spawnSync(process.execPath, [bin], { input: reqs, encoding: "utf-8" });
assert.strictEqual(proc.status, 0, `Process exited ${proc.status}: ${proc.stderr}`);
const lines = proc.stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
assert.strictEqual(lines.length, 3, "Expected 3 JSON-RPC responses");
assert.strictEqual(lines[0].result.serverInfo.name, "moodle-student-retention-mcp");
assert.strictEqual(lines[1].result.tools.length, 3);
const parsed = JSON.parse(lines[2].result.content[0].text);
assert(parsed.risk_score >= 50, "Stdio risk score expected >= 50");

console.log("ALL 6 TESTS PASSED");
