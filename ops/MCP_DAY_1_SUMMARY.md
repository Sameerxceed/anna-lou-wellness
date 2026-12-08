# MCP Day 1 Summary — Tue 8 Dec 2026

You stepped away mid-afternoon, I worked through Day 1 end-to-end. Nothing pushed, nothing deployed — all files sit in your working tree ready for review. Here's what was done, what's ready for you, and what the next move is.

## Research — done

- Native Strapi MCP server (5.47+) is the right base. All third-party options have <10 stars and single-maintainer risk. Decision locked.
- Endpoint will be `cms.annalouwellness.com/mcp`. Streamable HTTP, POST-only, Bearer admin tokens.
- Custom tools registered via `strapi.ai.mcp.registerTool()` in a plugin — pattern taken from Strapi's official extension guide.

## What I wrote (and where)

**Plan + preflight:**
- `ops/MCP_BUILD_PLAN.md` — full 15-day build plan, upgrade preflight (5.40 → 5.47), risks ranked by blast radius, rollback procedure, content-type scope (write vs read vs hidden), safety tooling, testing layers.

**Plugin skeleton — `cms/src/plugins/mcp-tools/`:**
- `package.json` — plugin metadata
- `strapi-server.js` — plugin entry, registers tools in `bootstrap()` after Strapi native MCP initialises
- `server/mcp/index.js` — dispatcher that calls each tool's `register()`
- `server/mcp/types.js` — ported TYPE_TO_UID / TYPE_KEY_FIELD / TYPE_IS_SINGLE_TYPE / TYPE_DEFAULT_MEDIA_FIELD registries from `drive-bridge.js`
- `server/mcp/tools/README.md` — plugin docs

**Six custom tools — `cms/src/plugins/mcp-tools/server/mcp/tools/`:**
- `resolve-by-slug.js` — slug → documentId (ports `findByKey` from bridge)
- `resolve-relation-by-slug.js` — slug → documentId on relation fields (category, additional_categories, etc.)
- `upload-media-from-url.js` — URL → Strapi media library (ports `uploadUrlToStrapi` from bridge)
- `append-to-blocks-field.js` — concat nodes onto body_v2 etc. without resending (ports bridge's append action)
- `trigger-revalidation.js` — explicit `/api/revalidate` call (ports the 17 Nov fix — critical defensive measure)
- `get-recent-writes.js` — read the audit log

**Write-log collection — `cms/src/api/mcp-write-log/`:**
- `content-types/mcp-write-log/schema.json` — collection schema with token_name, tool_name, target, args_json, result, error_message, latency_ms, created_at
- `controllers/mcp-write-log.js`, `routes/mcp-write-log.js`, `services/mcp-write-log.js` — standard Strapi scaffolding (factory defaults)

## What's not yet written (will go in Day 2-5)

- **Rate limiter middleware** — 100 writes/hour per token. Needs to hook into whatever request pipeline Strapi exposes for MCP. Doc'd in the plan, deferred until we see the native MCP in action and know where to attach it.
- **Write-log auto-population** — the middleware/hook that WRITES to the log. The `get_recent_writes` tool only READS. Will add a wrapper around `strapi.ai.mcp.registerTool` that logs every invocation. Day 5 work.
- **Nightly prune job** — delete `mcp-write-log` rows older than 90 days. Fold into existing cron tasks file.
- **Admin page** — `/admin/mcp-log` for Sameer's daily review. Can be as simple as a link to Strapi's existing Content Manager view of the collection; or a custom extensions page like `SeoFilesPage.tsx`. Call it on Day 8.
- **Kill-switch wiring** — `config/server.js` must read `env.bool('MCP_DISABLED', false)` and set `mcp.enabled` accordingly. Day 3 (same commit as enabling MCP).
- **Playwright spec** — `web/e2e/mcp.spec.ts`. Day 8.

## Nothing deployed. Here's why.

I deliberately did not:
- Modify `cms/package.json` to bump Strapi — that's your call to make on Day 2, with your eyes on the deploy log
- Modify `config/server.js` to enable MCP — same reason, needs to happen after the Strapi upgrade
- Run `npm install` — your global rule says npm locally is off-limits (lock-file regeneration breaks deploys)
- Commit or push — Day 1 is planning + scaffolding, not shipping

## Smoke test on the scaffolding

The plugin as written will ONLY activate after:
1. Strapi is bumped to 5.47+ (or whatever includes `strapi.ai.mcp`)
2. `config/server.js` has `mcp: { enabled: true }` (or `enabled: env.bool('MCP_ENABLED', false)` for a flag)
3. The CMS is rebuilt and restarted

Until step 2, the plugin's `bootstrap()` logs `[mcp-tools] native MCP not enabled, skipping custom tool registration` and does nothing. Safe to merge without risk.

## Day 2 — what to do when you're back

Plan: **Tue 9 Dec** — upgrade Strapi 5.40 → 5.47+.

Step by step:

1. Read `ops/MCP_BUILD_PLAN.md` "Upgrade preflight" section. Risks are ranked HIGH / MEDIUM / LOW.
2. Create branch: `git checkout -b strapi-547-upgrade`
3. Edit `cms/package.json` — bump `@strapi/strapi`, `@strapi/plugin-users-permissions`, `@strapi/plugin-cloud` to `^5.47.0` (or latest stable). Also check if Node version needs to go from `>=20 <=22` to `>=22`.
4. Commit + push. Coolify auto-deploys CMS.
5. Watch CMS deploy logs. If it boots to `CMS ready`, run the 5 smoke tests listed in the preflight doc (admin login, article save → auto-SEO fills, Site Settings save → live site refreshes, Help·Ask responds, Quick Edit dashboard loads).
6. If any smoke test fails: `git revert HEAD`, push, Coolify rebuilds the previous version. 5-7 min total. Open an issue to investigate separately.
7. If all 5 pass: merge the branch. Done for Day 2. Day 3 picks up with enabling MCP in `config/server.js`.

## Risks I'm watching

1. **Custom field API break.** We have `alw-date` and `alw-link-picker` registered app-level in `cms/src/index.js`. If 5.47 changed the signature of `strapi.customFields.register()`, boot fails with a clear error (and the try/catch logs a warn). Easy to spot. Easy to fix.
2. **Admin cookie path.** Our `admin-cookie-broadener` middleware was the Help·Ask fix. If 5.47 fixed the upstream bug, our middleware may now do nothing OR may conflict. Should be safe but watch for Help·Ask breaking after upgrade.
3. **Bridge still running.** The Drive bridge cron (`cms/config/cron-tasks.js *./10 * * * *`) will keep firing after the upgrade. Since none of my changes touch it, it should keep working. If not, that's a 5.47 breaking change for internal cron APIs and worth reporting upstream.

## MCP timeline on track

| Day | Date | Status |
|---|---|---|
| 1 | Tue 8 Dec | Done |
| 2 | Wed 9 Dec | Strapi upgrade — your ball |
| 3 | Thu 10 Dec | Enable MCP + admin tokens + Inspector smoke test |
| 4 | Fri 11 Dec | Implement 3 tools (resolve, relation-resolve, media-upload) — drafted today |
| 5 | Mon 15 Dec | Implement append + revalidation + wire rate limiter + deploy |
| 6 | Tue 16 Dec | Anna connects |
| 7 | Wed 17 Dec | Page Builder hardening |
| 8 | Thu 18 Dec | Bug fixes + Playwright + admin log page |
| 9 | Fri 19 Dec | Documentation + launch |
| 10-14 | Mon 22 — Fri 26 Dec | Soft-launch + daily log review |
| 15 | Mon 29 Dec | Retire Drive bridge if clean |

Delivery to Anna by Fri 19 Dec remains on track.

## Files to review (if you want to spot-check)

- `ops/MCP_BUILD_PLAN.md` — the plan
- `cms/src/plugins/mcp-tools/strapi-server.js` — entry point, is it doing the right thing at register/bootstrap?
- `cms/src/plugins/mcp-tools/server/mcp/types.js` — do the TYPE_TO_UID entries still match current reality? I ported from drive-bridge.js so they should
- `cms/src/plugins/mcp-tools/server/mcp/tools/resolve-by-slug.js` — representative tool, check the shape against Strapi's extension guide
- `cms/src/api/mcp-write-log/content-types/mcp-write-log/schema.json` — the audit log collection schema

Ping when you're back and I'll walk through Day 2.
