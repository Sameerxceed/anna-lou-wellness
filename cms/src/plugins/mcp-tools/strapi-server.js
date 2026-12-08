'use strict';

/**
 * ALW MCP Tools plugin — entry point.
 *
 * Defensive by design. Any failure in custom-tool loading logs + returns
 * without crashing Strapi boot. The plugin exists even when native MCP
 * is disabled — it's a no-op in that case.
 */

module.exports = {
  register() {
    // Nothing to do at register time. Native MCP service isn't ready yet.
  },

  bootstrap({ strapi }) {
    try {
      // Check native MCP availability. Null-safe at every step.
      if (!strapi || !strapi.ai || !strapi.ai.mcp) {
        strapi.log && strapi.log.info('[mcp-tools] strapi.ai.mcp not present — skipping');
        return;
      }
      if (typeof strapi.ai.mcp.isEnabled !== 'function' || !strapi.ai.mcp.isEnabled()) {
        strapi.log.info('[mcp-tools] native MCP disabled — skipping custom tool registration');
        return;
      }
      if (typeof strapi.ai.mcp.registerTool !== 'function') {
        strapi.log.warn('[mcp-tools] strapi.ai.mcp.registerTool not a function — skipping');
        return;
      }

      const { registerAllTools } = require('./server/mcp/index.js');
      registerAllTools(strapi);
      strapi.log.info('[mcp-tools] custom tools registered');
    } catch (err) {
      // Never let a plugin error crash boot. Log and continue.
      try {
        strapi.log.error(`[mcp-tools] bootstrap failed: ${err.message}`);
        strapi.log.error(err.stack);
      } catch {}
    }
  },
};
