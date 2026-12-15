'use strict';

/**
 * get_recent_writes — read the MCP write log.
 */

const { MCP_ACTIONS } = require('../permissions.js');

module.exports = {
  name: 'get_recent_writes',
  register(registerTool, strapi) {
    registerTool({
      name: 'get_recent_writes',
      title: 'Get recent MCP writes',
      description: 'Read recent entries from the MCP write log (90-day retention). Filter by token_name, tool_name, result_status, time window hours.',
      auth: { policies: [{ action: MCP_ACTIONS.USE }] },
      resolveInputSchema: () => ({
        type: 'object',
        properties: {
          token_name: { type: 'string' },
          tool_name: { type: 'string' },
          result_status: { type: 'string' },
          hours_back: { type: 'number' },
          limit: { type: 'number' },
        },
      }),
      resolveOutputSchema: () => ({
        type: 'object',
        properties: {
          count: { type: 'number' },
          writes: { type: 'array' },
        },
      }),
      createHandler: (strapi) => async ({ args }) => {
        const { token_name, tool_name, result_status, hours_back = 24, limit = 50 } = args || {};
        const effectiveLimit = Math.min(500, Math.max(1, Math.floor(limit)));
        const since = new Date(Date.now() - hours_back * 3600 * 1000);
        const filters = { createdAt: { $gte: since.toISOString() } };
        if (token_name) filters.token_name = { $eq: token_name };
        if (tool_name) filters.tool_name = { $eq: tool_name };
        if (result_status) filters.result_status = { $eq: result_status };
        try {
          const writes = await strapi.documents('api::mcp-write-log.mcp-write-log').findMany({
            filters,
            sort: { createdAt: 'desc' },
            limit: effectiveLimit,
          });
          const payload = { count: writes.length, writes };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        } catch (err) {
          const payload = { count: 0, writes: [], error: err.message };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
      },
    });
  },
};
