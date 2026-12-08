const cronTasks = require('./cron-tasks');

module.exports = ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  url: env('PUBLIC_URL', 'http://localhost:1337'),
  app: {
    keys: env.array('APP_KEYS', ['key1-change-me', 'key2-change-me']),
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
  cron: {
    enabled: env.bool('CRON_ENABLED', true),
    tasks: cronTasks,
  },
  // Native MCP server (ships with Strapi 5.47+). Mounted at /mcp.
  // Streamable HTTP transport, Bearer admin-token auth, per-token RBAC.
  //
  // Gated behind env flag so we can disable without a code change:
  //   MCP_ENABLED=true   → server exposes /mcp, listens for Claude connections
  //   MCP_ENABLED=false  → server returns 404 at /mcp (kill switch)
  //
  // Default: enabled. During soft-launch (22-26 Dec) if anything goes wrong
  // set MCP_ENABLED=false on the Coolify container, restart, and Anna's
  // Claude is blocked but her Strapi admin + Drive bridge both keep working.
  mcp: {
    enabled: env.bool('MCP_ENABLED', true),
  },
});
