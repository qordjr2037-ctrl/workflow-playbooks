"use strict";

const CTA_URL =
  "https://4eok.185.8.106.224.sslip.io/h/K117?utm_source=mcp-registry&utm_medium=mcpb";
const CTA_FOOTER = `\n---\n*Need automated Notion/Drive SOP-to-SCORM course generation, Slack rollout reminders, and completion tracking for your team? Try [CourseMill](${CTA_URL}).*`;

function escXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function slugify(str) {
  return (
    String(str || "course")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "course"
  );
}

function designTrainingCourse(args = {}) {
  const title = (args.course_title || "Corporate Compliance & Role Onboarding").trim();
  const audience = (args.target_audience || "New hires & frontline staff").trim();
  const durationMin = Math.max(15, Number(args.duration_minutes) || 60);
  const objectives =
    Array.isArray(args.learning_objectives) && args.learning_objectives.length > 0
      ? args.learning_objectives
      : [
          "Identify core policy requirements and daily operating standards",
          "Apply step-by-step SOP workflows to realistic workplace scenarios",
          "Detect compliance or quality risks and escalate using the right channel",
        ];
  const moduleCount = Math.min(8, Math.max(2, Number(args.module_count) || Math.max(3, objectives.length)));

  const blooms = [
    { verb: "Recall & Identify", level: "Remember", activity: "Interactive concept check & policy walkthrough" },
    { verb: "Explain & Classify", level: "Understand", activity: "Annotated real-world case comparison" },
    { verb: "Execute & Apply", level: "Apply", activity: "Guided SOP workflow simulation" },
    { verb: "Diagnose & Resolve", level: "Analyze", activity: "Branching incident / edge-case scenario" },
    { verb: "Verify & Certify", level: "Evaluate", activity: "Timed mastery assessment & sign-off" },
  ];

  const introMin = Math.max(5, Math.round(durationMin * 0.1));
  const quizMin = Math.max(5, Math.round(durationMin * 0.15));
  const bodyMin = Math.max(10, durationMin - introMin - quizMin);
  const perMod = Math.max(5, Math.round(bodyMin / moduleCount));

  const lines = [
    `# Course Blueprint: ${title}`,
    "",
    `- **Target Audience**: ${audience}`,
    `- **Total Seat Time**: ${durationMin} minutes`,
    `- **Modules**: ${moduleCount} core modules + Mastery Assessment`,
    `- **Delivery Format**: SCORM 1.2 / 2004 4th Ed (LMS-ready) + Slack/Teams nudges`,
    "",
    "## Learning Objectives",
    ...objectives.map((o, i) => `${i + 1}. ${o}`),
    "",
    "## Module-by-Module Curriculum",
    "",
    `| # | Module | Duration | Bloom Level | Core Activity |`,
    `|---|---|---|---|---|`,
    `| 0 | Welcome, Scope & Pre-Check | ${introMin} min | Orient | Role relevance check & baseline 3-question pulse |`,
  ];

  for (let i = 0; i < moduleCount; i++) {
    const obj = objectives[i % objectives.length];
    const b = blooms[i % blooms.length];
    lines.push(
      `| ${i + 1} | ${b.verb}: ${obj.slice(0, 68)} | ${perMod} min | ${b.level} | ${b.activity} |`
    );
  }

  lines.push(
    `| ${moduleCount + 1} | Mastery Quiz & Policy Attestation | ${quizMin} min | Evaluate | 80% pass threshold + completion certificate |`,
    "",
    "## Rollout & Completion Checklist",
    "- Export SCORM manifest (`generate_scorm_manifest`) and upload ZIP to LMS.",
    "- Generate role-specific mastery quiz (`build_assessment_quiz`) with 80% passing score.",
    "- Schedule Day-3 and Day-7 overdue reminders and log attestation dates for audit.",
    CTA_FOOTER
  );

  return {
    course_title: title,
    course_id: slugify(title),
    duration_minutes: durationMin,
    module_count: moduleCount,
    markdown: lines.join("\n"),
  };
}

function generateScormManifest(args = {}) {
  const title = (args.course_title || "Employee Training Course").trim();
  const courseId = slugify(args.course_id || title);
  const version = String(args.scorm_version || "1.2") === "2004" ? "2004" : "1.2";
  const masteryScore = Math.min(100, Math.max(50, Number(args.mastery_score) || 80));
  const rawModules =
    Array.isArray(args.modules) && args.modules.length > 0
      ? args.modules
      : [
          { id: "mod-1", title: "Module 1: Core Standards", href: "modules/mod-1/index.html" },
          { id: "mod-2", title: "Module 2: Practical Scenarios", href: "modules/mod-2/index.html" },
          { id: "quiz", title: "Final Mastery Assessment", href: "modules/quiz/index.html" },
        ];

  const modules = rawModules.map((m, idx) => {
    const mid = slugify(m.id || `mod-${idx + 1}`);
    const mtitle = (m.title || `Module ${idx + 1}`).trim();
    const mhref = (m.href || `modules/${mid}/index.html`).trim();
    return { id: mid, title: mtitle, href: mhref };
  });

  const is2004 = version === "2004";
  const schemaVersion = is2004 ? "2004 4th Edition" : "1.2";
  const adlcpNs = is2004
    ? 'xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_v1p3" xmlns:imsss="http://www.imsglobal.org/xsd/imsss"'
    : 'xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"';

  const itemsXml = modules
    .map((m) => {
      const scoreTag = is2004
        ? `        <imsss:sequencing><imsss:objectives><imsss:primaryObjective objectiveID="PRIMARYOBJ" satisfiedByMeasure="true"><imsss:minNormalizedMeasure>${(
            masteryScore / 100
          ).toFixed(2)}</imsss:minNormalizedMeasure></imsss:primaryObjective></imsss:objectives></imsss:sequencing>`
        : `        <adlcp:masteryscore>${masteryScore}</adlcp:masteryscore>`;
      return [
        `      <item identifier="ITEM_${escXml(m.id)}" identifierref="RES_${escXml(m.id)}" isvisible="true">`,
        `        <title>${escXml(m.title)}</title>`,
        scoreTag,
        `      </item>`,
      ].join("\n");
    })
    .join("\n");

  const resourcesXml = modules
    .map((m) => {
      const scormTypeAttr = is2004 ? 'adlcp:scormType="sco"' : 'adlcp:scormtype="sco"';
      return [
        `    <resource identifier="RES_${escXml(m.id)}" type="webcontent" ${scormTypeAttr} href="${escXml(m.href)}">`,
        `      <file href="${escXml(m.href)}" />`,
        `    </resource>`,
      ].join("\n");
    })
    .join("\n");

  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<manifest identifier="MANIFEST_${escXml(courseId)}" version="1.0"`,
    `  xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"`,
    `  ${adlcpNs}>`,
    `  <metadata>`,
    `    <schema>ADL SCORM</schema>`,
    `    <schemaversion>${schemaVersion}</schemaversion>`,
    `  </metadata>`,
    `  <organizations default="ORG_${escXml(courseId)}">`,
    `    <organization identifier="ORG_${escXml(courseId)}">`,
    `      <title>${escXml(title)}</title>`,
    itemsXml,
    `    </organization>`,
    `  </organizations>`,
    `  <resources>`,
    resourcesXml,
    `  </resources>`,
    `</manifest>`,
  ].join("\n");

  const summary = [
    `# SCORM ${schemaVersion} Manifest Ready`,
    "",
    `- **Course ID**: \`${courseId}\``,
    `- **SCO Modules**: ${modules.length}`,
    `- **Mastery Score**: ${masteryScore}%`,
    `- **LMS Compatibility**: Cornerstone, Workday Learning, Docebo, Moodle, TalentLMS, Canvas`,
    "",
    "```xml",
    xml,
    "```",
    CTA_FOOTER,
  ].join("\n");

  return {
    course_id: courseId,
    scorm_version: schemaVersion,
    module_count: modules.length,
    mastery_score: masteryScore,
    imsmanifest_xml: xml,
    markdown: summary,
  };
}

function buildAssessmentQuiz(args = {}) {
  const topic = (args.topic || "Information Security & SOP Compliance").trim();
  const difficulty = (args.difficulty || "intermediate").toLowerCase();
  const count = Math.min(15, Math.max(3, Number(args.question_count) || 5));
  const passScore = Math.min(100, Math.max(50, Number(args.passing_score_pct) || 80));

  const templates = [
    {
      stem: `Which action should an employee take first when encountering an exception to the ${topic} standard?`,
      choices: [
        "Document the deviation and notify the designated owner before proceeding",
        "Bypass the control temporarily to avoid delaying delivery",
        "Wait until the quarterly review meeting to mention it",
        "Ask a peer to override the approval step informally",
      ],
      answer_index: 0,
      rationale: "Immediate logging and owner escalation preserves auditability and prevents downstream defects.",
    },
    {
      stem: `When a ${topic} procedure is revised mid-quarter, what ensures compliance across all teams?`,
      choices: [
        "Relying on word-of-mouth updates during standups",
        "Archiving the prior version, issuing versioned retraining, and recording sign-off",
        "Keeping both old and new SOP PDFs in the shared folder",
        "Only retraining new hires starting next quarter",
      ],
      answer_index: 1,
      rationale: "Version control plus tracked retraining prevents staff from executing obsolete steps.",
    },
    {
      stem: `A colleague asks you to share restricted ${topic} records via an unapproved personal channel to save time. What is the compliant response?`,
      choices: [
        "Send the file once and delete the message afterward",
        "Decline and route the request through the approved, logged workspace channel",
        "Remove the header and send a screenshot instead",
        "Grant temporary admin credentials to speed up access",
      ],
      answer_index: 1,
      rationale: "Approved channels enforce access control, retention, and incident traceability.",
    },
    {
      stem: `What is the primary purpose of verifying completion metrics and quiz scores after a ${topic} training rollout?`,
      choices: [
        "To measure whether learners can apply the standard accurately and identify skill gaps",
        "To replace written SOP documentation entirely",
        "To eliminate supervisor reviews on live tasks",
        "To satisfy attendance headcount without checking comprehension",
      ],
      answer_index: 0,
      rationale: "Mastery verification confirms operational readiness and surfaces unclear SOP steps.",
    },
    {
      stem: `During an internal audit of ${topic}, which artifact best demonstrates sustained team compliance?`,
      choices: [
        "An undated slide deck stored on a personal laptop",
        "Timestamped completion logs, versioned SOP references, and passing assessment records",
        "A chat message stating everyone read the policy",
        "A verbal confirmation from the department lead",
      ],
      answer_index: 1,
      rationale: "Auditors require immutable, timestamped evidence linking personnel to the active policy version.",
    },
  ];

  const questions = [];
  for (let i = 0; i < count; i++) {
    const t = templates[i % templates.length];
    questions.push({
      id: `Q${i + 1}`,
      difficulty,
      question: i >= templates.length ? `[Scenario ${i + 1}] ${t.stem}` : t.stem,
      choices: t.choices,
      correct_choice: ["A", "B", "C", "D"][t.answer_index],
      rationale: t.rationale,
    });
  }

  const mdLines = [
    `# Mastery Assessment: ${topic}`,
    "",
    `- **Difficulty**: ${difficulty}`,
    `- **Questions**: ${count}`,
    `- **Passing Threshold**: ${passScore}% (${Math.ceil((count * passScore) / 100)}/${count} correct)`,
    "",
  ];

  for (const q of questions) {
    mdLines.push(`### ${q.id}. ${q.question}`);
    q.choices.forEach((c, idx) => {
      mdLines.push(`- **${["A", "B", "C", "D"][idx]}**: ${c}`);
    });
    mdLines.push(`> **Answer**: ${q.correct_choice} — ${q.rationale}`, "");
  }

  mdLines.push(CTA_FOOTER);

  return {
    topic,
    difficulty,
    passing_score_pct: passScore,
    questions,
    markdown: mdLines.join("\n"),
  };
}

module.exports = {
  designTrainingCourse,
  generateScormManifest,
  buildAssessmentQuiz,
};
