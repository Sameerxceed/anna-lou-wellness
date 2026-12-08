'use strict';

/**
 * get_recent_writes — read the MCP write log.
 *
 * Returns the last N MCP writes recorded in the api::mcp-write-log
 * collection, optionally filtered by token name or tool name.
 *
 * Used by:
 * - Sameer's daily soft-launch log review (via the admin page too)
 * - Claude itself, if the user asks "what did you do yesterday?"
 * - A future Playwright spec that verifies writes land in the log
 *
 * The write log collection and the middleware that populates it are
 * defined separately. This tool only READS. Does not create log entries
 * of its own (would be an infinite loop — logging the log-reader).
 */

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 500;

module.exports = {
  name: 'get_recent_writes',
  register(registerTool, strapi) {
    registerTool({
      name: 'get_recent_writes',
      title: 'Get recent MCP writes',
      description:
        'Read recent entries from the MCP write log (last 90 days are retained). ' +
        'Supports filtering by token_name (e.g. "mcp-anna"), tool_name (e.g. ' +
        '"article.update"), result_status ("ok" or "error"), and time window in ' +
        'hours. Most recent first. Default limit 50, max 500.',
      resolveInputSchema: () => ({
        type: 'object',
        properties: {
          token_name: {
            type: 'string',
            description: 'Filter by the admin token name (e.g. mcp-anna, mcp-dev-2).',
          },
          tool_name: {
            type: 'string',
            description: 'Filter by tool name (e.g. "article.update", "resolve_by_slug").',
          },
          result_status: {
            type: 'string',
            enum: ['ok', 'error'],
            description: 'Filter by success/failure.',
          },
          hours_back: {
            type: 'number',
            description: 'Time window in hours back from now. Default 24.',
          },
          limit: {
            type: 'number',
            description: `Max rows to return. Default ${DEFAULT_LIMIT}, max ${MAX_LIMIT}.`,
          },
        },
      }),
      resolveOutputSchema: () => ({
        type: 'object',
        properties: {
          count: { type: 'number' },
          writes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'number' },
                token_name: { type: 'string' },
                tool_name: { type: 'string' },
                target_uid: { type: ['string', 'null'] },
                target_document_id: { type: ['string', 'null'] },
                result_status: { type: 'string' },
                error_message: { type: ['string', 'null'] },
                latency_ms: { type: 'number' },
                created_at: { type: 'string' },
              },
            },
          },
        },
      }),
      createHandler: (strapi) => async ({ args }) => {
        const {
          token_name,
          tool_name,
          result_status,
          hours_back = 24,
          limit = DEFAULT_LIMIT,
        } = args || {};

        const effectiveLimit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limit)));
        const since = new Date(Date.now() - hours_back * 3600 * 1000);

        const filters = { created_at: { $gte: since.toISOString() } };
        if (token_name) filters.token_name = { $eq: token_name };
        if (tool_name) filters.tool_name = { $eq: tool_name };
        if (result_status) filters.result_status = { $eq: result_status };

        try {
          const writes = await strapi.documents('api::mcp-write-log.mcp-write-log').findMany({
            filters,
            sort: { created_at: 'desc' },
            limit: effectiveLimit,
            fields: [
              'id',
              'token_name',
              'tool_name',
              'target_uid',
              'target_document_id',
              'result_status',
              'error_message',
              'latency_ms',
              'created_at',
            ],
          });

          const payload = { count: writes.length, writes };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        } catch (err) {
          const payload = { count: 0, writes: [], error: `Read failed: ${err.message}` };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
      },
    });
  },
};
