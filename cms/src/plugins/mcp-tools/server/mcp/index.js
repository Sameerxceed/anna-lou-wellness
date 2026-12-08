'use strict';

/**
 * ALW MCP Tools — registration dispatcher.
 *
 * Imports each tool module and calls its register() function with the
 * native MCP server's registerTool.
 *
 * Pattern follows Strapi's official plugin guide:
 * https://strapi.io/blog/how-to-extend-strapi-s-mcp-server-with-a-custom-tools-via-a-plugin
 */

const resolveBySlug = require('./tools/resolve-by-slug.js');
const resolveRelationBySlug = require('./tools/resolve-relation-by-slug.js');
const uploadMediaFromUrl = require('./tools/upload-media-from-url.js');
const appendToBlocksField = require('./tools/append-to-blocks-field.js');
const triggerRevalidation = require('./tools/trigger-revalidation.js');
const getRecentWrites = require('./tools/get-recent-writes.js');

const TOOLS = [
  resolveBySlug,
  resolveRelationBySlug,
  uploadMediaFromUrl,
  appendToBlocksField,
  triggerRevalidation,
  getRecentWrites,
];

function registerAllTools(strapi) {
  for (const tool of TOOLS) {
    try {
      tool.register(strapi.ai.mcp.registerTool, strapi);
    } catch (err) {
      strapi.log.warn(`[mcp-tools] tool "${tool.name || 'unknown'}" failed to register: ${err.message}`);
    }
  }
}

module.exports = { registerAllTools };
