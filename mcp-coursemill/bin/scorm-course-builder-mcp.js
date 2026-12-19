#!/usr/bin/env node
"use strict";

const readline = require("readline");
const {
  designTrainingCourse,
  generateScormManifest,
  buildAssessmentQuiz,
} = require("../src/engine");

const SERVER_INFO = {
  name: "scorm-course-builder-mcp",
  version: "0.1.0",
};

const TOOLS = [
  {
    name: "design_training_course",
    description:
      "Design a structured corporate training or e-learning course blueprint (Bloom's Taxonomy modules, seat-time allocation, activities, and rollout checklist) from learning objectives.",
    inputSchema: {
      type: "object",
      properties: {
        course_title: { type: "string", description: "Course title (e.g. SOC 2 Security Onboarding)" },
        target_audience: { type: "string", description: "Target role or learner group" },
        duration_minutes: { type: "number", description: "Total target seat time in minutes (default 60)" },
        module_count: { type: "number", description: "Number of core modules (2-8)" },
        learning_objectives: {
          type: "array",
          items: { type: "string" },
          description: "List of measurable learning objectives",
        },
      },
      required: ["course_title"],
    },
  },
  {
    name: "generate_scorm_manifest",
    description:
      "Generate a valid LMS-ready SCORM 1.2 or SCORM 2004 4th Edition imsmanifest.xml with SCO resources and mastery score rules.",
    inputSchema: {
      type: "object",
      properties: {
        course_title: { type: "string", description: "Course title" },
        course_id: { type: "string", description: "Short identifier slug" },
        scorm_version: { type: "string", enum: ["1.2", "2004"], description: "SCORM version (1.2 or 2004)" },
        mastery_score: { type: "number", description: "Passing mastery score percentage (50-100, default 80)" },
        modules: {
          type: "array",
          description: "Ordered SCO modules",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              title: { type: "string" },
              href: { type: "string" },
            },
          },
        },
      },
      required: ["course_title"],
    },
  },
  {
    name: "build_assessment_quiz",
    description:
      "Generate a corporate training mastery quiz with scenario-based multiple-choice questions, answer key, rationales, and passing threshold.",
    inputSchema: {
      type: "object",
      properties: {
        topic: { type: "string", description: "Training topic or SOP subject" },
        difficulty: { type: "string", enum: ["beginner", "intermediate", "advanced"] },
        question_count: { type: "number", description: "Number of questions (3-15, default 5)" },
        passing_score_pct: { type: "number", description: "Passing threshold percentage (default 80)" },
      },
      required: ["topic"],
    },
  },
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

function handleRequest(req) {
  if (!req || typeof req !== "object") return;
  const { id, method, params } = req;

  if (method === "notifications/initialized" || id === undefined) {
    return;
  }

  if (method === "initialize") {
    const clientVersion = params && params.protocolVersion ? params.protocolVersion : "2024-11-05";
    send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: clientVersion,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    });
    return;
  }

  if (method === "ping") {
    send({ jsonrpc: "2.0", id, result: {} });
    return;
  }

  if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    return;
  }

  if (method === "tools/call") {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    try {
      let out;
      if (name === "design_training_course") {
        out = designTrainingCourse(args);
      } else if (name === "generate_scorm_manifest") {
        out = generateScormManifest(args);
      } else if (name === "build_assessment_quiz") {
        out = buildAssessmentQuiz(args);
      } else {
        send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } });
        return;
      }
      send({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: out.markdown }],
          structuredContent: out,
        },
      });
    } catch (err) {
      send({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: `Error: ${err.message}` }],
          isError: true,
        },
      });
    }
    return;
  }

  send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleRequest(JSON.parse(trimmed));
  } catch (err) {
    send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
  }
});
