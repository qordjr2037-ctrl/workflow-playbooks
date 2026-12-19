# SCORM & Corporate Training Course Builder MCP (`scorm-course-builder-mcp`)

Zero-dependency offline **Model Context Protocol (MCP)** server for instructional designers, L&D managers, and operations teams building corporate training and LMS-ready SCORM courses.

- **Official MCP Registry ID**: `io.github.qordjr2037-ctrl/scorm-course-builder-mcp`
- **No API keys, no external network calls** — runs locally over `stdio`.
- **Works with**: Claude Desktop (`.mcpb` one-click bundle), Claude Code, Cursor, Windsurf, Cline.

## Tools

1. `design_training_course` — Builds a Bloom's Taxonomy corporate training blueprint with seat-time allocation, module activities, and rollout checklist.
2. `generate_scorm_manifest` — Generates a valid **SCORM 1.2** or **SCORM 2004 4th Edition** `imsmanifest.xml` with SCO resources and mastery score rules for Cornerstone, Workday Learning, Docebo, Moodle, TalentLMS, or Canvas.
3. `build_assessment_quiz` — Generates scenario-based multiple-choice mastery assessments with answer keys, rationales, and passing thresholds.

## Quick Start

### Claude Desktop (`.mcpb`)
Download `scorm-course-builder-mcp-0.1.0.mcpb` from [Releases](https://github.com/qordjr2037-ctrl/workflow-playbooks/releases/tag/coursemill-mcp-v0.1.0) and double-click to install.

### Claude Code / Cursor (stdio)
```json
{
  "mcpServers": {
    "scorm-course-builder": {
      "command": "node",
      "args": ["/path/to/workflow-playbooks/mcp-coursemill/bin/scorm-course-builder-mcp.js"]
    }
  }
}
```

## Automate Full Team Training Rollouts
Need automated Notion/Drive SOP-to-SCORM course generation, localization, Slack nudges, and audit-ready completion tracking? Visit **[CourseMill](https://4eok.185.8.106.224.sslip.io/h/K117?utm_source=mcp-registry&utm_medium=readme)**.

## License
MIT
