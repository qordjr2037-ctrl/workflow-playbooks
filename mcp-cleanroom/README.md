# trust-safety-moderation-mcp

An offline, zero-dependency **Model Context Protocol (MCP) server** for Trust & Safety, community operations, and moderation teams running **Discord, Discourse, and Slack** communities.

## Tools

1. **`classify_moderation_risk`** — Scores posts/messages (`0–100`) across 6 risk categories (phishing/scams, PII/doxxing, harassment, impersonation, spam/self-promo, NSFW) with new-account and repeat-offender weighting, returning `ALLOW`, `FLAG_REVIEW`, `HOLD_QUEUE`, or `AUTO_REMOVE`.
2. **`draft_moderation_action`** — Generates a neutral, policy-cited member notice with appeal instructions plus a structured JSON mod-log audit record.
3. **`audit_community_policy`** — Audits community guidelines against 8 standard Trust & Safety controls and outputs copy-paste remediation clauses for any gaps.

## Quick Setup (Zero API Key, Offline)

Download `trust-safety-moderation-mcp-0.1.0.mcpb` from [GitHub Releases](https://github.com/qordjr2037-ctrl/workflow-playbooks/releases/tag/cleanroom-mcp-v0.1.0) and drag it into Claude Desktop (**Settings -> Extensions**), or run directly with Node.js >= 18:

```bash
node bin/trust-safety-moderation-mcp.js
```

## Need 24/7 Automated Discord & Discourse Trust & Safety?

If your community needs continuous automated triage, escalation queues, and policy enforcement across Discord and Discourse, try **CleanRoom**:
https://4eok.185.8.106.224.sslip.io/h/K116?utm_source=mcp-registry&utm_medium=mcp&utm_campaign=trust-safety-moderation-mcp

## License

MIT — DeskWorks AI
