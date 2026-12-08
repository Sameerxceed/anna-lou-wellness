'use strict';

/**
 * ALW MCP Tools — registration dispatcher.
 * Defensive: each tool is required + registered independently. One tool
 * failing to load doesn't take down the others.
 */

const TOOL_MODULES = [
  './tools/resolve-by-slug.js',
  './tools/resolve-relation-by-slug.js',
  './tools/upload-media-from-url.js',
  './tools/append-to-blocks-field.js',
  './tools/trigger-revalidation.js',
  './tools/get-recent-writes.js',
];

function registerAllTools(strapi) {
  let registered = 0;
  for (const path of TOOL_MODULES) {
    try {
      const tool = require(path);
      if (!tool || typeof tool.register !== 'function') {
        strapi.log.warn(`[mcp-tools] module "${path}" has no register() — skipping`);
        continue;
      }
      tool.register(strapi.ai.mcp.registerTool, strapi);
      registered++;
    } catch (err) {
      strapi.log.warn(`[mcp-tools] tool "${path}" failed to register: ${err.message}`);
    }
  }
  strapi.log.info(`[mcp-tools] registered ${registered}/${TOOL_MODULES.length} tools`);
}

module.exports = { registerAllTools };
