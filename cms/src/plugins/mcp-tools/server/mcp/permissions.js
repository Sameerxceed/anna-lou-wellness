'use strict';

/**
 * Permissions registry for the mcp-tools plugin.
 *
 * Strapi's native MCP server REQUIRES every custom tool to declare an
 * auth.policies array OR be marked devModeOnly. We register one permission
 * action (`plugin::mcp-tools.use`) and attach it to all 6 custom tools.
 *
 * Admin tokens need this permission ticked (Plugins tab -> MCP Tools -> Use)
 * before Claude can invoke the custom tools. Native CRUD tools still work
 * without this permission (they use Strapi's content-manager permissions).
 *
 * Trade-off: one permission for all 6 tools vs one per tool. We chose one
 * because: (a) all 6 are support tools for content editing workflows, not
 * independently dangerous, (b) simpler token setup for Anna + Sameer,
 * (c) can refine later by splitting if we add a destructive tool.
 */

const MCP_ACTIONS = {
  USE: 'plugin::mcp-tools.use',
};

async function registerMcpPermissions(strapi) {
  try {
    const actionProvider = strapi.service('admin::permission').actionProvider;
    if (!actionProvider || typeof actionProvider.registerMany !== 'function') {
      strapi.log.warn('[mcp-tools] admin::permission.actionProvider not available — custom tool permissions will not appear in token UI');
      return;
    }
    await actionProvider.registerMany([
      {
        section: 'plugins',
        pluginName: 'mcp-tools',
        uid: 'use',
        displayName: 'Use MCP custom tools',
      },
    ]);
    strapi.log.info('[mcp-tools] registered permission plugin::mcp-tools.use');
  } catch (err) {
    strapi.log.warn(`[mcp-tools] permission registration failed: ${err.message}`);
  }
}

module.exports = { MCP_ACTIONS, registerMcpPermissions };
