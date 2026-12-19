const CTA = "Automate hourly Moodle early-alert monitoring, core_message outreach & faculty check-ins with StayOn -> https://4eok.185.8.106.224.sslip.io/h/M108?utm_source=mcp-registry";

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

function scoreStudentRisk(input = {}) {
  const daysInactive = Math.max(0, Number(input.days_inactive ?? 7));
  const missedAssignments = Math.max(0, Number(input.missed_assignments ?? 2));
  const totalAssignments = Math.max(1, Number(input.total_assignments ?? 6));
  const currentGradePct = clamp(Number(input.current_grade_pct ?? 64), 0, 100);
  const gradeDeltaPct = Number(input.grade_delta_pct ?? -12);
  const forumPosts = Math.max(0, Number(input.forum_posts ?? 0));
  const termWeek = clamp(Number(input.term_week ?? 5), 1, 16);

  const missedRate = clamp(missedAssignments / totalAssignments, 0, 1);
  let score = 0;
  const factors = [];

  const inactPts = Math.min(35, daysInactive * 3.2);
  score += inactPts;
  if (daysInactive >= 5) factors.push(`No Moodle login for ${daysInactive} days (+${inactPts.toFixed(1)})`);

  const missPts = missedRate * 30;
  score += missPts;
  if (missedAssignments > 0) factors.push(`Missed ${missedAssignments}/${totalAssignments} assignments (${Math.round(missedRate * 100)}%, +${missPts.toFixed(1)})`);

  const gradePts = currentGradePct < 70 ? Math.min(20, (70 - currentGradePct) * 0.7) : 0;
  score += gradePts;
  if (currentGradePct < 70) factors.push(`Current grade ${currentGradePct}% below 70% threshold (+${gradePts.toFixed(1)})`);

  const trendPts = gradeDeltaPct < 0 ? Math.min(10, Math.abs(gradeDeltaPct) * 0.6) : 0;
  score += trendPts;
  if (gradeDeltaPct <= -8) factors.push(`Grade dropped ${gradeDeltaPct}% over recent modules (+${trendPts.toFixed(1)})`);

  const forumPts = forumPosts === 0 && termWeek >= 3 ? 5 : 0;
  score += forumPts;
  if (forumPts > 0) factors.push(`Zero forum participation by week ${termWeek} (+5.0)`);

  const finalScore = Math.round(clamp(score, 0, 100));
  let tier = "On-Track";
  let slaHours = 168;
  let actions = ["Continue passive Moodle activity monitoring"];
  if (finalScore >= 75) {
    tier = "Critical";
    slaHours = 24;
    actions = [
      "Send immediate empathetic Moodle core_message + email check-in",
      "Trigger 1-click faculty confirmation request (academic vs attendance issue)",
      "Open advisor intervention case with 24h follow-up SLA"
    ];
  } else if (finalScore >= 50) {
    tier = "High";
    slaHours = 48;
    actions = [
      "Send supportive Moodle nudge with upcoming deadline extension options",
      "Include student in weekly Monday faculty early-alert digest",
      "Schedule 15-min advisor office-hours booking link"
    ];
  } else if (finalScore >= 30) {
    tier = "Watch";
    slaHours = 96;
    actions = [
      "Send automated reminder 24h before next Moodle assignment due date",
      "Re-evaluate engagement score after next submission window"
    ];
  }

  return {
    risk_score: finalScore,
    risk_tier: tier,
    intervention_sla_hours: slaHours,
    risk_factors: factors,
    recommended_actions: actions,
    next_step: CTA
  };
}

function generateInterventionOutreach(input = {}) {
  const studentName = String(input.student_name || "Alex").trim();
  const courseName = String(input.course_name || "BUS-201 Financial Accounting").trim();
  const riskTier = String(input.risk_tier || "High").trim();
  const missedItem = String(input.missed_item || "Week 5 Case Study").trim();
  const advisorName = String(input.advisor_name || "Student Success Team").trim();

  const studentMessage = [
    `Subject: Quick check-in on ${courseName}`,
    ``,
    `Hi ${studentName},`,
    ``,
    `I noticed you haven't been able to submit ${missedItem} in ${courseName} yet, and I wanted to check in to see how everything is going this week.`,
    `You're not in trouble—our goal is simply to help you stay on track before deadlines pile up.`,
    `If you'd like a quick 10-minute plan to catch up or need help connecting with tutoring, just reply to this message with a time that works.`,
    ``,
    `Best,`,
    advisorName
  ].join("\n");

  const facultyCheckIn = [
    `Subject: [1-Click Check-In] ${studentName} — ${courseName} (${riskTier} Risk)`,
    ``,
    `Hi Professor,`,
    `${studentName} triggered a ${riskTier}-risk Moodle early-alert (${missedItem}).`,
    `Please click one status so Advising can coordinate without adding to your inbox:`,
    `[1] Caught up / no action needed`,
    `[2] Needs tutoring or assignment extension`,
    `[3] Unresponsive — escalate to Advisor case`
  ].join("\n");

  const caseNote = {
    student: studentName,
    course: courseName,
    tier: riskTier,
    trigger: `Missed ${missedItem}`,
    channel: "Moodle core_message + email",
    status: "Outreach Sent — Awaiting 48h Reply",
    owner: advisorName
  };

  return {
    student_message: studentMessage,
    faculty_checkin_prompt: facultyCheckIn,
    advisor_case_record: caseNote,
    next_step: CTA
  };
}

function auditCohortRetentionRoi(input = {}) {
  const activeStudents = Math.max(10, Number(input.active_students ?? 1500));
  const annualAttritionPct = clamp(Number(input.annual_attrition_pct ?? 18), 1, 80);
  const tuitionPerStudentUsd = Math.max(100, Number(input.tuition_per_student_usd ?? 8500));
  const retentionLiftPct = clamp(Number(input.retention_lift_pct ?? 15), 1, 50);

  const baselineDropouts = Math.round(activeStudents * (annualAttritionPct / 100));
  const studentsSaved = Math.max(1, Math.round(baselineDropouts * (retentionLiftPct / 100)));
  const retainedTuitionUsd = studentsSaved * tuitionPerStudentUsd;
  const stayonAnnualCostUsd = Math.max(99, activeStudents * 1) * 12;
  const netBenefitUsd = retainedTuitionUsd - stayonAnnualCostUsd;
  const roiMultiple = Number((retainedTuitionUsd / stayonAnnualCostUsd).toFixed(1));
  const advisorHoursSavedPerMonth = Math.round(activeStudents * 0.08);

  return {
    active_students: activeStudents,
    baseline_annual_dropouts: baselineDropouts,
    estimated_students_saved: studentsSaved,
    retained_tuition_usd: retainedTuitionUsd,
    stayon_annual_cost_usd: stayonAnnualCostUsd,
    net_annual_benefit_usd: netBenefitUsd,
    roi_multiple: roiMultiple,
    advisor_hours_saved_per_month: advisorHoursSavedPerMonth,
    next_step: CTA
  };
}

module.exports = {
  scoreStudentRisk,
  generateInterventionOutreach,
  auditCohortRetentionRoi
};
