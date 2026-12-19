const HIGH_RISK_PLUGINS = new Set([
  "woocommerce", "elementor", "elementor-pro", "wpbakery", "js_composer",
  "revslider", "acf", "advanced-custom-fields", "advanced-custom-fields-pro",
  "wpml", "sitepress-multilingual-cms", "learndash", "sfwd-lms", "memberpress",
  "gravityforms", "wpforms-lite", "wordfence", "jetpack", "yoast-seo", "wordpress-seo"
]);

const CTA_URL = "https://4eok.185.8.106.224.sslip.io/h/O104?utm_source=mcp-registry&utm_campaign=wordfix-mcp";

function parseSemver(v) {
  const m = String(v || "0.0.0").match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!m) return [0, 0, 0];
  return [Number(m[1] || 0), Number(m[2] || 0), Number(m[3] || 0)];
}

export function auditWpPlugins({ plugins = [], wp_version = "6.7", php_version = "8.2" } = {}) {
  const [phpMaj, phpMin] = parseSemver(php_version);
  const phpEol = phpMaj < 8 || (phpMaj === 8 && phpMin < 1);
  const findings = [];
  let highCount = 0;
  let mediumCount = 0;

  for (const p of plugins) {
    const slug = String(p.slug || p.name || "unknown").toLowerCase().trim();
    const cur = parseSemver(p.current_version);
    const lat = parseSemver(p.latest_version || p.current_version);
    const majorJump = lat[0] > cur[0];
    const minorJump = !majorJump && lat[1] > cur[1];
    const patchJump = !majorJump && !minorJump && lat[2] > cur[2];
    const daysSinceUpdate = Number(p.days_since_update || 0);
    const isCoreBiz = HIGH_RISK_PLUGINS.has(slug);

    let risk = "low";
    const reasons = [];
    if (majorJump) {
      risk = "high";
      reasons.push(`Major version jump (${p.current_version} -> ${p.latest_version}) may introduce breaking hooks/templates`);
    }
    if (isCoreBiz && (majorJump || minorJump)) {
      risk = "high";
      reasons.push("Business-critical plugin (checkout/page-builder/auth) — requires staging visual diff & smoke test");
    }
    if (daysSinceUpdate >= 730) {
      risk = "high";
      reasons.push(`No upstream update for ${daysSinceUpdate} days (abandoned plugin risk)`);
    } else if (daysSinceUpdate >= 365 && risk === "low") {
      risk = "medium";
      reasons.push(`Stale plugin (${daysSinceUpdate} days since last release)`);
    }
    if (minorJump && risk === "low") {
      risk = "medium";
      reasons.push(`Minor version update (${p.current_version} -> ${p.latest_version})`);
    }
    if (patchJump && reasons.length === 0) {
      reasons.push(`Security/bugfix patch (${p.current_version} -> ${p.latest_version}) — safe after DB snapshot`);
    }
    if (!majorJump && !minorJump && !patchJump && reasons.length === 0) {
      reasons.push("Up to date");
    }

    if (risk === "high") highCount++;
    else if (risk === "medium") mediumCount++;

    const order = risk === "low" ? 1 : (risk === "medium" ? 2 : 3);
    findings.push({
      slug,
      current_version: p.current_version || "unknown",
      latest_version: p.latest_version || p.current_version || "unknown",
      risk,
      update_wave: order,
      staging_required: risk === "high" || isCoreBiz,
      reasons
    });
  }

  findings.sort((a, b) => a.update_wave - b.update_wave);
  const overallScore = Math.max(0, 100 - highCount * 22 - mediumCount * 8 - (phpEol ? 25 : 0));

  return {
    wp_version,
    php_version,
    php_eol_warning: phpEol ? `PHP ${php_version} is EOL — upgrade to PHP 8.2+ on staging first` : null,
    summary: {
      total_plugins: plugins.length,
      high_risk: highCount,
      medium_risk: mediumCount,
      low_risk: plugins.length - highCount - mediumCount,
      safety_score: overallScore
    },
    recommended_sequence: findings,
    automation_note: `Automate weekly staging updates, visual regression checks & instant rollback with WordFix Care: ${CTA_URL}`
  };
}

export function diagnoseWpErrorLog({ log_text = "" } = {}) {
  const text = String(log_text || "");
  const lines = text.split(/\r?\n/).filter(Boolean);
  const pluginMatch = text.match(/wp-content\/plugins\/([a-zA-Z0-9_-]+)/);
  const themeMatch = text.match(/wp-content\/themes\/([a-zA-Z0-9_-]+)/);
  const fileLineMatch = text.match(/(wp-content\/[^\s:()]+)(?::|\s+on line\s+)(\d+)/i);

  let category = "unknown_error";
  let severity = "medium";
  let rootCause = "Unclassified PHP/WordPress warning or error.";
  const steps = [];

  if (/Allowed memory size of \d+ bytes exhausted/i.test(text)) {
    category = "memory_exhaustion";
    severity = "critical";
    rootCause = "PHP memory_limit exceeded during WordPress execution.";
    steps.push("Increase WP_MEMORY_LIMIT to 256M in wp-config.php (or 512M for WooCommerce/Elementor).");
    steps.push("Inspect heavy autoloaded options: wp db query \"SELECT option_name, LENGTH(option_value) FROM wp_options WHERE autoload='yes' ORDER BY 2 DESC LIMIT 10;\"");
  } else if (/PHP Fatal error|Uncaught Error|Call to undefined function|Class .* not found/i.test(text)) {
    category = "php_fatal_wsod";
    severity = "critical";
    rootCause = "PHP Fatal Error causing White Screen of Death (WSOD) or 500 Internal Server Error.";
  } else if (/Error establishing a database connection|MySQL server has gone away|Deadlock found/i.test(text)) {
    category = "database_error";
    severity = "critical";
    rootCause = "Database connectivity or lock failure.";
    steps.push("Verify DB_HOST/DB_USER/DB_PASSWORD in wp-config.php and run: wp db check");
  } else if (/Maximum execution time of \d+ seconds exceeded/i.test(text)) {
    category = "timeout";
    severity = "high";
    rootCause = "PHP max_execution_time exceeded (often caused by runaway WP-Cron or external HTTP call).";
  } else if (/Deprecated:|Creation of dynamic property/i.test(text)) {
    category = "php82_deprecation";
    severity = "low";
    rootCause = "PHP 8.2+ deprecation notice from an older plugin or theme.";
  }

  const culpritType = pluginMatch ? "plugin" : (themeMatch ? "theme" : "core_or_server");
  const culpritSlug = pluginMatch ? pluginMatch[1] : (themeMatch ? themeMatch[1] : null);

  if (culpritType === "plugin" && culpritSlug) {
    steps.unshift(`Safely deactivate offending plugin without wp-admin: wp plugin deactivate ${culpritSlug}`);
    steps.push(`Roll back to previous stable release or inspect ${fileLineMatch ? fileLineMatch[1] + ":" + fileLineMatch[2] : "plugin files"}.`);
  } else if (culpritType === "theme" && culpritSlug) {
    steps.unshift(`Switch to default theme via WP-CLI: wp theme activate twentytwentyfour`);
  } else if (steps.length === 0) {
    steps.push("Enable WP_DEBUG_LOG and inspect full stack trace with: wp core verify-checksums");
  }

  return {
    severity,
    category,
    culprit_type: culpritType,
    culprit_slug: culpritSlug,
    location: fileLineMatch ? `${fileLineMatch[1]}:${fileLineMatch[2]}` : null,
    root_cause: rootCause,
    lines_analyzed: lines.length,
    recovery_commands: steps,
    automation_note: `24/7 uptime + fatal error auto-rollback & plugin care: ${CTA_URL}`
  };
}

export function buildWpMaintenancePlan({ site_url = "https://example.com", has_ecommerce = false, plugin_count = 20 } = {}) {
  const smokeTests = [
    "HTTP 200 on homepage, /wp-login.php, and top 3 landing pages",
    "Zero PHP Fatal/Parse errors appended to wp-content/debug.log",
    "Contact form submission + SMTP mail delivery check",
    "Mobile & desktop layout visual diff (<1% pixel delta)"
  ];
  if (has_ecommerce) {
    smokeTests.push("WooCommerce add-to-cart -> checkout page load -> payment gateway script check");
    smokeTests.push("Verify wp-cron scheduled actions & webhook delivery");
  }

  return {
    site_url,
    profile: has_ecommerce ? "ecommerce_critical" : "standard_business",
    estimated_window_minutes: Math.min(45, 10 + Math.ceil(Number(plugin_count || 10) * 0.6)),
    phases: [
      {
        phase: 1,
        name: "Pre-Update Snapshot",
        commands: [
          "wp db export pre-update-$(date +%F).sql",
          "wp plugin list --format=json > pre-update-plugins.json"
        ]
      },
      {
        phase: 2,
        name: "Staged Wave Updates",
        commands: [
          "wp plugin update --minor --exclude=woocommerce,elementor",
          "wp cache flush"
        ]
      },
      {
        phase: 3,
        name: "Smoke & Visual Verification",
        checks: smokeTests
      },
      {
        phase: 4,
        name: "Instant Rollback Trigger",
        commands: [
          "wp db import pre-update-$(date +%F).sql",
          "wp plugin install <slug> --version=<prev_version> --force"
        ]
      }
    ],
    automation_note: `Delegate automated WordPress staging updates, backups & error diagnosis with WordFix Care: ${CTA_URL}`
  };
}
