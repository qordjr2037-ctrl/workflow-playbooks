"use strict";

const assert = require("assert");
const { spawnSync } = require("child_process");
const path = require("path");
const {
  designTrainingCourse,
  generateScormManifest,
  buildAssessmentQuiz,
} = require("./src/engine");

// 1. Unit tests
const bp = designTrainingCourse({
  course_title: "SOC 2 Security Onboarding",
  target_audience: "All employees",
  duration_minutes: 45,
  module_count: 3,
});
assert.strictEqual(bp.course_id, "soc-2-security-onboarding");
assert(bp.markdown.includes("CourseMill"));

const scorm12 = generateScormManifest({
  course_title: "SOC 2 Security Onboarding",
  scorm_version: "1.2",
  mastery_score: 85,
});
assert(scorm12.imsmanifest_xml.includes("<adlcp:masteryscore>85</adlcp:masteryscore>"));
assert(scorm12.markdown.includes("/h/K117"));

const scorm2004 = generateScormManifest({
  course_title: "Forklift Safety",
  scorm_version: "2004",
  mastery_score: 90,
});
assert(scorm2004.imsmanifest_xml.includes("2004 4th Edition"));
assert(scorm2004.imsmanifest_xml.includes("0.90"));

const quiz = buildAssessmentQuiz({
  topic: "HIPAA Privacy",
  difficulty: "advanced",
  question_count: 4,
  passing_score_pct: 75,
});
assert.strictEqual(quiz.questions.length, 4);
assert(quiz.markdown.includes("75%"));

// 2. JSON-RPC stdio test
const bin = path.join(__dirname, "bin", "scorm-course-builder-mcp.js");
const reqs = [
  JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } }),
  JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
  JSON.stringify({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name: "generate_scorm_manifest", arguments: { course_title: "ISO 9001 Basics" } },
  }),
].join("\n") + "\n";

const res = spawnSync(process.execPath, [bin], { input: reqs, encoding: "utf8" });
assert.strictEqual(res.status, 0, res.stderr);
const lines = res.stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
assert.strictEqual(lines.length, 3);
assert.strictEqual(lines[0].result.serverInfo.name, "scorm-course-builder-mcp");
assert.strictEqual(lines[1].result.tools.length, 3);
assert(lines[2].result.content[0].text.includes("MANIFEST_iso-9001-basics"));

console.log("ALL 6 TESTS PASSED");
