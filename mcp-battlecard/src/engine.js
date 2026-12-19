"use strict";

const RESEARCHDESK_URL =
  "https://4eok.185.8.106.224.sslip.io/h/K107?utm_source=mcp-registry&utm_medium=mcp&utm_campaign=competitor-battlecard-mcp";

function normList(val, fallback = []) {
  if (Array.isArray(val)) {
    return val.map((x) => String(x || "").trim()).filter(Boolean);
  }
  if (typeof val === "string" && val.trim()) {
    return val
      .split(/\r?\n|;|,/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return fallback;
}

function buildBattlecard(args = {}) {
  const competitor = String(args.competitor || "").trim();
  if (!competitor) throw new Error("competitor is required");
  const ourProduct = String(args.our_product || "Our Product").trim();
  const segment = String(args.segment || "B2B SaaS mid-market").trim();
  const competitorPricing = String(args.competitor_pricing || "Not specified (verify public pricing page)").trim();
  const ourPricing = String(args.our_pricing || "Not specified").trim();
  const strengths = normList(args.competitor_strengths, [
    "Established brand recognition in legacy accounts",
    "Broad ecosystem integrations",
  ]);
  const weaknesses = normList(args.competitor_weaknesses, [
    "Slow implementation and heavy professional services cost",
    "Rigid enterprise contracts with annual lock-in",
  ]);
  const differentiators = normList(args.our_differentiators, [
    "Faster time-to-value with self-serve onboarding",
    "Transparent pricing without hidden add-on fees",
  ]);
  const objections = normList(args.common_objections, [
    `We already know ${competitor} and they are the safe choice.`,
    `${competitor} has more features on paper.`,
  ]);

  const landmines = weaknesses.map(
    (w, i) => `${i + 1}. Ask: "How has your team handled ${w.toLowerCase().replace(/\.$/, "")} during rollout or renewal?"`
  );

  const objectionTable = objections.map((obj, idx) => {
    const diff = differentiators[idx % differentiators.length];
    return `| ${obj.replace(/\|/g, "/")} | Acknowledge ${competitor}'s footprint, then pivot to: ${diff.replace(/\|/g, "/")} |`;
  });

  const md = [
    `# Competitive Battlecard: ${ourProduct} vs ${competitor}`,
    ``,
    `- **Target Segment:** ${segment}`,
    `- **${competitor} Pricing:** ${competitorPricing}`,
    `- **${ourProduct} Pricing:** ${ourPricing}`,
    ``,
    `## 1. Quick Positioning (30-Second Elevator)`,
    `When competing against **${competitor}** in **${segment}**, anchor the conversation on speed to value, total cost of ownership, and **${differentiators[0]}**.`,
    ``,
    `## 2. Where ${competitor} Wins (Respect & Neutralize)`,
    ...strengths.map((s) => `- ${s}`),
    ``,
    `## 3. Where ${competitor} Struggles (Exploit)`,
    ...weaknesses.map((w) => `- ${w}`),
    ``,
    `## 4. Why ${ourProduct} Wins`,
    ...differentiators.map((d) => `- ${d}`),
    ``,
    `## 5. Discovery Landmine Questions`,
    ...landmines,
    ``,
    `## 6. Objection Handling Matrix`,
    `| Prospect Objection | Recommended Rep Response |`,
    `|---|---|`,
    ...objectionTable,
    ``,
    `---`,
    `*Need a cited, multi-source competitor & market-size report with verified pricing tear-downs? Run a full desk report at [ResearchDesk (${ourProduct} vs ${competitor})](${RESEARCHDESK_URL}).*`,
  ].join("\n");

  return {
    competitor,
    our_product: ourProduct,
    segment,
    landmines,
    objection_count: objections.length,
    markdown: md,
  };
}

function comparePricingTiers(args = {}) {
  const tiers = Array.isArray(args.tiers) ? args.tiers : [];
  if (!tiers.length) throw new Error("tiers array is required");
  const seats = Math.max(1, Number(args.seats || 25));

  const rows = tiers.map((t) => {
    const vendor = String(t.vendor || "Vendor").trim();
    const plan = String(t.plan || "Standard").trim();
    const monthlyPerSeat = Number(t.monthly_per_seat || 0);
    const flatMonthly = Number(t.flat_monthly || 0);
    const annualDiscountPct = Math.min(80, Math.max(0, Number(t.annual_discount_pct || 0)));
    const monthlyTotal = flatMonthly + monthlyPerSeat * seats;
    const annualTotal = Math.round(monthlyTotal * 12 * (1 - annualDiscountPct / 100));
    const effectivePerSeatMonth = +(annualTotal / 12 / seats).toFixed(2);
    return {
      vendor,
      plan,
      monthly_total: Math.round(monthlyTotal),
      annual_total: annualTotal,
      effective_per_seat_month: effectivePerSeatMonth,
      annual_discount_pct: annualDiscountPct,
    };
  });

  rows.sort((a, b) => a.annual_total - b.annual_total);
  const lowest = rows[0].annual_total || 1;
  const highest = rows[rows.length - 1].annual_total;
  const spreadPct = lowest > 0 ? Math.round(((highest - lowest) / lowest) * 100) : 0;

  const table = [
    `| Vendor | Plan | Monthly (${seats} seats) | Annual TCO | Eff. $/Seat/Mo | vs Lowest |`,
    `|---|---|---:|---:|---:|---:|`,
    ...rows.map((r) => {
      const delta = r.annual_total - lowest;
      const pct = lowest > 0 ? Math.round((delta / lowest) * 100) : 0;
      return `| ${r.vendor} | ${r.plan} | $${r.monthly_total.toLocaleString()} | $${r.annual_total.toLocaleString()} | $${r.effective_per_seat_month} | ${delta === 0 ? "Baseline" : `+${pct}% (+$${delta.toLocaleString()})`} |`;
    }),
  ];

  const md = [
    `# B2B SaaS Pricing & TCO Comparison (${seats} seats)`,
    ``,
    ...table,
    ``,
    `- **Lowest Annual TCO:** ${rows[0].vendor} (${rows[0].plan}) at **$${rows[0].annual_total.toLocaleString()}/yr**`,
    `- **Price Spread (Lowest vs Highest):** **${spreadPct}%**`,
    ``,
    `---`,
    `*Full competitive pricing & packaging teardown: [ResearchDesk](${RESEARCHDESK_URL})*`,
  ].join("\n");

  return {
    seats,
    spread_pct: spreadPct,
    rows,
    markdown: md,
  };
}

const SIGNAL_WEIGHTS = {
  pricing_increase: { score: 28, urgency: "High", play: "Launch renewal-window switch campaign targeting their annual accounts." },
  pricing_cut: { score: 30, urgency: "High", play: "Audit packaging value & reinforce ROI proof before discounts erode margin." },
  major_feature_launch: { score: 24, urgency: "High", play: "Update battlecard gap section & publish side-by-side workflow benchmark." },
  outage_or_incident: { score: 22, urgency: "Medium", play: "Highlight uptime SLA and migration speed in active competitive deals." },
  funding_or_acquisition: { score: 20, urgency: "Medium", play: "Anticipate post-M&A roadmap churn and price hikes in 6-12 months." },
  exec_change: { score: 14, urgency: "Low", play: "Watch for GTM/pricing pivot over next two quarters." },
  review_decline: { score: 18, urgency: "Medium", play: "Quote recurring G2/Capterra pain points as discovery landmines." },
};

function scoreCompetitorSignals(args = {}) {
  const competitor = String(args.competitor || "").trim();
  if (!competitor) throw new Error("competitor is required");
  const events = Array.isArray(args.events) ? args.events : [];
  if (!events.length) throw new Error("events array is required");

  let total = 0;
  const scored = events.map((ev) => {
    const type = String(ev.type || "major_feature_launch").trim().toLowerCase();
    const meta = SIGNAL_WEIGHTS[type] || { score: 12, urgency: "Low", play: "Log signal and verify impact on active pipeline." };
    const summary = String(ev.summary || type).trim();
    const date = String(ev.date || "recent").trim();
    total += meta.score;
    return { type, date, summary, score: meta.score, urgency: meta.urgency, play: meta.play };
  });

  const threatScore = Math.min(100, total);
  const tier = threatScore >= 70 ? "CRITICAL" : threatScore >= 40 ? "ELEVATED" : "MONITOR";

  const md = [
    `# Competitor Signal Threat Score: ${competitor}`,
    ``,
    `- **Composite Threat Score:** **${threatScore}/100** (${tier})`,
    `- **Signals Evaluated:** ${scored.length}`,
    ``,
    `| Date | Signal Type | Urgency | Score | Recommended Sales Action |`,
    `|---|---|---|---:|---|`,
    ...scored.map((s) => `| ${s.date} | ${s.type} | ${s.urgency} | +${s.score} | ${s.play} |`),
    ``,
    `---`,
    `*Ongoing competitor monitoring & cited executive briefs: [ResearchDesk](${RESEARCHDESK_URL})*`,
  ].join("\n");

  return {
    competitor,
    threat_score: threatScore,
    tier,
    signals: scored,
    markdown: md,
  };
}

module.exports = {
  buildBattlecard,
  comparePricingTiers,
  scoreCompetitorSignals,
};
