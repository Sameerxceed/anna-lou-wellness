'use strict';

/**
 * ALW MCP Tools plugin — entry point.
 *
 * Registers custom tools on top of Strapi's native MCP server (ships with
 * Strapi 5.47+). The native server exposes generic CRUD; this plugin adds
 * the ALW-specific behaviour generic CRUD can't do:
 *
 * - resolve_by_slug: slug -> documentId lookup (Claude thinks in slugs,
 *   native MCP takes documentIds)
 * - resolve_relation_by_slug: same but for relation fields (category,
 *   additional_categories, etc.)
 * - upload_media_from_url: download an image URL, upload to Strapi media
 *   library, return media id
 * - append_to_blocks_field: append nodes to body_v2 / description_v2 /
 *   any array-shaped field WITHOUT resending the whole field
 * - trigger_revalidation: call /api/revalidate on Next.js directly after
 *   a write (defensive — if the native MCP write misses the lifecycle
 *   hook, edits take 24h to appear on the live site)
 * - get_recent_writes: audit view of MCP writes made in the last N hours
 *
 * All custom logic is ported from cms/config/tasks/drive-bridge.js where
 * it's been proven against ALW's exact schemas for 2+ months.
 *
 * Load order:
 *   bootstrap() runs AFTER Strapi's native MCP service is initialised,
 *   so strapi.ai.mcp.registerTool() is available.
 *
 * Kill switch:
 *   env MCP_DISABLED=true → whole native MCP server disabled in
 *   config/server.js. This plugin becomes a no-op because strapi.ai.mcp
 *   is not available.
 */

module.exports = {
  register({ strapi }) {
    // Nothing to do at register time. Native MCP service isn't ready yet.
  },

  bootstrap({ strapi }) {
    // Guard: if native MCP isn't enabled (either missing in 5.46-, or
    // disabled via config), silently skip. Don't throw — don't break
    // the CMS if someone turns off MCP for a maintenance window.
    if (!strapi.ai || !strapi.ai.mcp || !strapi.ai.mcp.isEnabled || !strapi.ai.mcp.isEnabled()) {
      strapi.log.info('[mcp-tools] native MCP not enabled, skipping custom tool registration');
      return;
    }

    try {
      const { registerAllTools } = require('./server/mcp/index.js');
      registerAllTools(strapi);
      strapi.log.info('[mcp-tools] custom tools registered');
    } catch (err) {
      strapi.log.error(`[mcp-tools] failed to register custom tools: ${err.message}`);
      strapi.log.error(err.stack);
    }
  },
};
