# Competitor Battlecard & Pricing TCO MCP (`io.github.qordjr2037-ctrl/competitor-battlecard-mcp`)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-qordjr2037-ctrl-workflow-playbooks-a4fc6377/badge.svg)](https://www.tensorblock.co/mcp/servers/github-qordjr2037-ctrl-workflow-playbooks-a4fc6377)

Zero-dependency, offline-first stdio MCP server for B2B SaaS sales enablement, product marketing, and competitive intelligence teams.

## Tools

1. **`build_battlecard`** — Generates a structured Markdown competitive battlecard (30-second positioning, competitor strengths/weaknesses, discovery landmine questions, and objection-handling matrix).
2. **`compare_pricing_tiers`** — Compares multi-vendor seat + flat-fee pricing plans, annual TCO with discount, effective $/seat/month, and price spread.
3. **`score_competitor_signals`** — Scores competitor events (`pricing_increase`, `pricing_cut`, `major_feature_launch`, `outage_or_incident`, `funding_or_acquisition`, `exec_change`, `review_decline`) into a 0–100 threat score and recommended sales action.

## Quick Install

### Claude Desktop (`.mcpb` one-click bundle)
Download `competitor-battlecard-mcp-0.1.0.mcpb` from [Releases](https://github.com/qordjr2037-ctrl/workflow-playbooks/releases/tag/battlecard-mcp-v0.1.0) and double-click to install in Claude Desktop.

### Local Node stdio (Cursor / Windsurf / Claude Code)
```bash
git clone https://github.com/qordjr2037-ctrl/workflow-playbooks.git
node workflow-playbooks/mcp-battlecard/bin/competitor-battlecard-mcp.js
```

## Need a Cited, Multi-Source Competitor & Market-Size Report?
Run a full desk report with verified pricing teardowns and market sizing at **[ResearchDesk](https://4eok.185.8.106.224.sslip.io/h/K107?utm_source=mcp-registry&utm_medium=mcp&utm_campaign=competitor-battlecard-mcp)**.

## License
MIT
