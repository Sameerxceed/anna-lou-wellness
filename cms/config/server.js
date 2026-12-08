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
  // Streamable HTTP, POST-only, Bearer admin-token auth, per-token RBAC.
  //
  // DEFAULT: OFF. Flip on by setting MCP_ENABLED=true in Coolify env
  // when we're ready to test. This keeps the gate in code but behind a
  // runtime flag — one restart to toggle without a redeploy.
  //
  // Kill switch: during soft-launch if anything goes wrong, set
  // MCP_ENABLED=false in Coolify env + restart. Strapi admin and Drive
  // bridge both stay working.
  mcp: {
    enabled: env.bool('MCP_ENABLED', false),
  },
});
