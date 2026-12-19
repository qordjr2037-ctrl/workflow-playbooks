# WordPress Security & Maintenance MCP (`wordpress-security-maintenance-mcp`)

Zero-dependency, 100% offline MCP server for WordPress agencies, site owners, and DevOps teams.

## Tools

1. **`audit_wp_plugins`** — Scores plugin update risk (major jumps, business-critical plugins like WooCommerce/Elementor, abandoned plugins, EOL PHP) and outputs a wave-based staging-first update sequence.
2. **`diagnose_wp_error_log`** — Parses `wp-content/debug.log` and PHP Fatal/WSOD/memory/DB stack traces to identify the offending plugin or theme slug and exact WP-CLI recovery commands.
3. **`build_wp_maintenance_plan`** — Generates a zero-downtime WordPress backup, staging smoke-test, visual regression, and rollback runbook.

## Free Interactive Web Tool

Try the browser-based WordPress Plugin Risk & `debug.log` Analyzer (no signup, 100% client-side):
https://qordjr2037-ctrl.github.io/workflow-playbooks/wordfix-care/

## Managed Automated WordPress Care

Need automated weekly staging updates, visual diff checks, and 24/7 fatal error rollback?
https://4eok.185.8.106.224.sslip.io/h/O104?utm_source=mcp-registry&utm_campaign=wordfix-mcp
