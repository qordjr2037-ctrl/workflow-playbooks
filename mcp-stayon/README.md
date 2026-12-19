# Moodle Student Retention & Early-Alert MCP Server

[![Glama MCP Server](https://glama.ai/mcp/servers/qordjr2037-ctrl/moodle-student-retention-mcp/badge.svg)](https://glama.ai/mcp/servers/qordjr2037-ctrl/moodle-student-retention-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Offline **Model Context Protocol (MCP)** server and free browser calculator for **Moodle student success & retention teams** (EAB Navigate360-style early-alert risk scoring, empathetic student outreach, 1-click faculty check-ins, and tuition retention ROI).

- **Free Browser Calculator (No Login):** https://qordjr2037-ctrl.github.io/workflow-playbooks/stayon/
- **Automated 24/7 Moodle Early-Alert Agent (StayOn):** https://4eok.185.8.106.224.sslip.io/h/M108?utm_source=github-readme

## Tools

1. `score_student_risk` — Computes early-alert dropout risk (0–100), risk tier (`Critical` / `High` / `Watch` / `On-Track`), contributing factors, and intervention SLA from Moodle inactivity, missed assignments, grade drop, and forum participation.
2. `generate_intervention_outreach` — Drafts a supportive student Moodle `core_message`/email check-in, a 1-click faculty confirmation prompt, and an advisor case record.
3. `audit_cohort_retention_roi` — Estimates students saved, retained tuition revenue, advisor hours saved, and ROI multiple for Moodle institutions.

## Quick Start

```bash
node bin/moodle-student-retention-mcp.js
```

Or install the `.mcpb` bundle from [GitHub Releases](https://github.com/qordjr2037-ctrl/workflow-playbooks/releases/tag/stayon-mcp-v0.1.0) in Claude Desktop / Cursor.
