# Meeting Action Items & CRM Follow-up MCP

Zero-dependency offline MCP server for operations, sales, and product teams. Turn raw Zoom, Google Meet, or Microsoft Teams transcripts into structured decisions, owner/due-date action items, Slack/email follow-up digests, and Jira/Linear/HubSpot/Notion API task payloads.

## Tools

1. `extract_meeting_actions` — Extracts decisions, action items (`owner`, `due`, `priority`), and blockers from raw transcripts or notes.
2. `generate_followup_digest` — Creates a Slack recap + follow-up email draft.
3. `build_crm_task_payload` — Generates ready-to-post Jira, Linear, HubSpot, or Notion task payloads.

## Install (Claude Desktop / Cursor / Claude Code)

Download the `.mcpb` bundle from GitHub Releases or run via Node:

```json
{
  "mcpServers": {
    "meeting-action-items": {
      "command": "node",
      "args": ["bin/meeting-action-items-mcp.js"]
    }
  }
}
```

## Automate Full Team Meetings

Want automatic Zoom/Google Meet recording ingestion, CRM/Slack task syncing, and overdue deadline follow-ups?
👉 **[MeetingLoop](https://4eok.185.8.106.224.sslip.io/h/O117?utm_source=mcp-registry)**
