"use strict";

const CTA_URL =
  "https://4eok.185.8.106.224.sslip.io/h/K116?utm_source=mcp-registry&utm_medium=mcp&utm_campaign=trust-safety-moderation-mcp";

const CTA_FOOTER =
  `\n---\nNeed 24/7 automated Discord & Discourse trust-and-safety triage, audit logs, and policy enforcement? Try **CleanRoom**: ${CTA_URL}`;

const RISK_RULES = [
  {
    category: "phishing_scam",
    weight: 45,
    patterns: [
      /\bfree\s+nitro\b/i,
      /\bairdrop\b.{0,40}\b(claim|wallet|connect)\b/i,
      /\bseed\s+phrase\b/i,
      /\bverify\s+your\s+wallet\b/i,
      /\bguaranteed\s+(profit|returns|roi)\b/i,
      /\bsteam\s*gift\b/i,
      /\b(dm|pm)\s+me\s+for\s+(crypto|forex|investment|recovery)\b/i,
      /https?:\/\/[^\s]*\.(ru|tk|ml|ga|cf|gq|top|xyz)\/[^\s]*(login|verify|claim|nitro)/i,
    ],
  },
  {
    category: "pii_doxxing",
    weight: 40,
    patterns: [
      /\b\d{3}-\d{2}-\d{4}\b/,
      /\b(?:\d[ -]*?){13,16}\b/,
      /\bhome\s+address\s*[:=]/i,
      /\b(doxx|doxxing|swat|swatting)\b/i,
      /\bphone\s*#?\s*[:=]?\s*\+?\d[\d\s\-()]{8,}/i,
    ],
  },
  {
    category: "harassment_abuse",
    weight: 35,
    patterns: [
      /\bkill\s+yourself\b/i,
      /\bkys\b/i,
      /\b(go\s+die|end\s+your\s+life)\b/i,
      /\b(moron|idiot|loser|scum|trash)\b.{0,25}\b(you|u|ur|your)\b/i,
      /\b(you|u)\s+are\s+(stupid|pathetic|worthless|trash|scum)\b/i,
    ],
  },
  {
    category: "impersonation",
    weight: 30,
    patterns: [
      /\bofficial\s+(admin|moderator|support|staff)\b.{0,40}\b(dm|password|token|verify)\b/i,
      /\baccount\s+will\s+be\s+(banned|suspended|deleted)\s+unless\b/i,
    ],
  },
  {
    category: "spam_promo",
    weight: 22,
    patterns: [
      /\bjoin\s+my\s+(server|channel|telegram|whatsapp)\b/i,
      /\bdiscord\.gg\/[a-z0-9-]+/i,
      /\bt\.me\/[a-z0-9_]+/i,
      /\b(buy|cheap)\s+(followers|views|likes|accounts)\b/i,
      /(https?:\/\/[^\s]+.*){3,}/i,
    ],
  },
  {
    category: "nsfw_explicit",
    weight: 30,
    patterns: [
      /\bonlyfans\.com\//i,
      /\b(nudes|leaked\s+pics|18\+\s+cams)\b/i,
    ],
  },
];

function classifyModerationRisk(args = {}) {
  const text = String(args.content || "").trim();
  if (!text) {
    throw new Error("content is required and must be a non-empty string");
  }
  const platform = String(args.platform || "discord").toLowerCase();
  const accountAgeDays =
    typeof args.account_age_days === "number" ? args.account_age_days : null;
  const priorWarnings =
    typeof args.prior_warnings === "number" ? args.prior_warnings : 0;

  const hits = [];
  let score = 0;

  for (const rule of RISK_RULES) {
    const matched = [];
    for (const rx of rule.patterns) {
      const m = text.match(rx);
      if (m) matched.push(m[0].slice(0, 60));
    }
    if (matched.length > 0) {
      const catScore = Math.min(rule.weight + (matched.length - 1) * 10, 60);
      score += catScore;
      hits.push({
        category: rule.category,
        points: catScore,
        evidence: matched,
      });
    }
  }

  // Contextual multipliers
  const contextSignals = [];
  if (accountAgeDays !== null && accountAgeDays <= 3 && hits.length > 0) {
    score += 15;
    contextSignals.push(`new_account (${accountAgeDays}d): +15`);
  }
  if (priorWarnings >= 2 && hits.length > 0) {
    score += 15;
    contextSignals.push(`repeat_offender (${priorWarnings} prior warnings): +15`);
  }
  const capsRatio =
    text.length >= 20
      ? (text.replace(/[^A-Z]/g, "").length / text.replace(/[^A-Za-z]/g, "").length || 0)
      : 0;
  if (capsRatio > 0.75 && text.length >= 25) {
    score += 8;
    contextSignals.push("excessive_caps: +8");
  }

  score = Math.min(100, Math.round(score));

  let severity = "LOW";
  let recommended_action = "ALLOW";
  if (score >= 70) {
    severity = "CRITICAL";
    recommended_action = "AUTO_REMOVE";
  } else if (score >= 45) {
    severity = "HIGH";
    recommended_action = "HOLD_QUEUE";
  } else if (score >= 20) {
    severity = "MEDIUM";
    recommended_action = "FLAG_REVIEW";
  }

  const summaryLines = [
    `## Moderation Risk Triage (${platform.toUpperCase()})`,
    `- **Risk Score**: ${score}/100 (${severity})`,
    `- **Recommended Action**: \`${recommended_action}\``,
    `- **Triggered Categories**: ${
      hits.length ? hits.map((h) => `${h.category} (+${h.points})`).join(", ") : "None"
    }`,
  ];
  if (contextSignals.length) {
    summaryLines.push(`- **Context Modifiers**: ${contextSignals.join("; ")}`);
  }
  if (hits.length) {
    summaryLines.push("\n### Evidence");
    for (const h of hits) {
      summaryLines.push(`- **${h.category}**: ${h.evidence.map((e) => `\`${e}\``).join(", ")}`);
    }
  }

  return {
    platform,
    risk_score: score,
    severity,
    recommended_action,
    triggered_categories: hits,
    context_signals: contextSignals,
    markdown: summaryLines.join("\n") + CTA_FOOTER,
  };
}

function draftModerationAction(args = {}) {
  const violation = String(args.violation_category || "community_guidelines").trim();
  const action = String(args.action || "content_removed").toLowerCase();
  const platform = String(args.platform || "discord").toLowerCase();
  const communityName = String(args.community_name || "Our Community").trim();
  const username = String(args.username || "member").trim();
  const policyRule = String(args.policy_rule || "Community Guidelines").trim();
  const appealUrl = String(args.appeal_url || "").trim();
  const moderatorNote = String(args.moderator_note || "").trim();

  const actionLabels = {
    warning: "Formal Warning",
    content_removed: "Post / Message Removed",
    timeout: "Temporary Timeout (24h)",
    mute: "Temporary Mute",
    temp_ban: "Temporary Suspension (7 days)",
    perm_ban: "Permanent Ban",
  };
  const label = actionLabels[action] || action;

  const notice = [
    `Hi ${username},`,
    "",
    `Your recent activity in **${communityName}** (${platform}) resulted in the following moderation action: **${label}**.`,
    "",
    `- **Reason**: ${violation.replace(/_/g, " ")}`,
    `- **Policy Reference**: ${policyRule}`,
    moderatorNote ? `- **Context**: ${moderatorNote}` : null,
    "",
    appealUrl
      ? `If you believe this decision was made in error, you may submit a review request within 7 days at: ${appealUrl}`
      : "If you believe this decision was made in error, reply to the moderation team within 7 days with relevant context for a second review.",
    "",
    `Thank you for helping keep ${communityName} safe and constructive.`,
    `— ${communityName} Trust & Safety Team`,
  ]
    .filter((x) => x !== null)
    .join("\n");

  const auditRecord = {
    timestamp_utc: new Date().toISOString(),
    platform,
    community: communityName,
    target_user: username,
    action,
    violation_category: violation,
    policy_rule: policyRule,
    appeal_available: action !== "warning",
    moderator_note: moderatorNote || null,
  };

  const markdown = [
    `## Moderator Notice (${label})`,
    "",
    notice,
    "",
    "## Internal Mod-Log Record",
    "```json",
    JSON.stringify(auditRecord, null, 2),
    "```",
  ].join("\n") + CTA_FOOTER;

  return {
    action_label: label,
    user_notice: notice,
    audit_record: auditRecord,
    markdown,
  };
}

const POLICY_CONTROLS = [
  {
    id: "harassment_hate",
    name: "Harassment, Hate Speech & Threats",
    keywords: ["harass", "hate speech", "abuse", "threat", "bullying", "discriminat"],
    template:
      "**Harassment & Hate Speech**: Personal attacks, slurs, threats, targeted harassment, or discrimination are prohibited and result in immediate removal or suspension.",
  },
  {
    id: "spam_scams",
    name: "Spam, Scams & Phishing",
    keywords: ["spam", "scam", "phish", "self-promot", "unsolicited", "affiliate"],
    template:
      "**Spam & Scams**: Unsolicited promotions, phishing links, crypto/airdrop scams, and repetitive advertising are removed automatically.",
  },
  {
    id: "pii_doxxing",
    name: "Privacy, PII & Doxxing",
    keywords: ["privacy", "doxx", "personal information", "pii", "address", "phone number"],
    template:
      "**Privacy & PII**: Never post private personal data (addresses, phone numbers, credentials, financial info) of yourself or others.",
  },
  {
    id: "nsfw_age",
    name: "NSFW & Age-Appropriate Content",
    keywords: ["nsfw", "explicit", "adult", "gore", "18+", "age"],
    template:
      "**Safe-for-Work Content**: Sexually explicit material, graphic violence, and illegal content are strictly prohibited.",
  },
  {
    id: "impersonation",
    name: "Impersonation & Staff Verification",
    keywords: ["impersonat", "pretend", "official staff", "verified"],
    template:
      "**Impersonation**: Impersonating staff, moderators, or other community members is grounds for immediate ban.",
  },
  {
    id: "ban_evasion",
    name: "Ban Evasion & Alt Accounts",
    keywords: ["ban evasion", "alt account", "alternate account", "circumvent"],
    template:
      "**Ban Evasion**: Creating alternate accounts to bypass mutes, timeouts, or bans results in permanent removal of all associated accounts.",
  },
  {
    id: "appeals",
    name: "Moderation Appeals Process",
    keywords: ["appeal", "review request", "dispute", "reconsider"],
    template:
      "**Appeals**: Members may appeal moderation actions within 7 days via the designated appeal channel/form for review by a second moderator.",
  },
  {
    id: "escalation_sla",
    name: "Enforcement Ladder & Escalation SLA",
    keywords: ["warn", "timeout", "suspend", "escalat", "strike", "sla", "response time"],
    template:
      "**Enforcement Ladder**: Minor violations follow Warning -> 24h Timeout -> 7d Suspension -> Permanent Ban. Critical safety/scam violations trigger immediate removal.",
  },
];

function auditCommunityPolicy(args = {}) {
  const policyText = String(args.policy_text || "").trim();
  if (!policyText) {
    throw new Error("policy_text is required and must be a non-empty string");
  }
  const lower = policyText.toLowerCase();
  const covered = [];
  const missing = [];

  for (const ctrl of POLICY_CONTROLS) {
    const matched = ctrl.keywords.some((kw) => lower.includes(kw));
    if (matched) {
      covered.push({ id: ctrl.id, name: ctrl.name });
    } else {
      missing.push({ id: ctrl.id, name: ctrl.name, suggested_clause: ctrl.template });
    }
  }

  const score = Math.round((covered.length / POLICY_CONTROLS.length) * 100);
  const grade = score >= 88 ? "A" : score >= 75 ? "B" : score >= 50 ? "C" : "D";

  const lines = [
    `## Community Trust & Safety Policy Audit`,
    `- **Readiness Score**: ${score}/100 (Grade ${grade})`,
    `- **Covered Controls (${covered.length}/${POLICY_CONTROLS.length})**: ${
      covered.length ? covered.map((c) => c.name).join(", ") : "None"
    }`,
    `- **Missing Controls (${missing.length})**: ${
      missing.length ? missing.map((m) => m.name).join(", ") : "None"
    }`,
  ];
  if (missing.length) {
    lines.push("\n### Recommended Remediation Clauses");
    for (const m of missing) {
      lines.push(`- ${m.suggested_clause}`);
    }
  }

  return {
    readiness_score: score,
    grade,
    covered_count: covered.length,
    total_controls: POLICY_CONTROLS.length,
    covered,
    missing,
    markdown: lines.join("\n") + CTA_FOOTER,
  };
}

module.exports = {
  classifyModerationRisk,
  draftModerationAction,
  auditCommunityPolicy,
  CTA_URL,
};
