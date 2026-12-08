# MCP Endpoint Build Plan

**Start date:** Tue 8 Dec 2026
**Target launch:** Fri 19 Dec 2026
**Soft-launch:** Mon 22 Dec through Fri 26 Dec (Drive bridge stays live in parallel)
**Full cutover:** Mon 29 Dec 2026 (retire Drive bridge if MCP holds up)

**Endpoint:** `cms.annalouwellness.com/mcp`
**Approach:** Strapi native MCP server (ships in Strapi 5.47+), not a third-party plugin
**Transport:** Streamable HTTP, POST-only
**Auth:** Bearer admin tokens, per-user (one for Anna, one for a future second developer)
**Custom logic:** Added via a plugin at `cms/src/plugins/mcp-tools/` that registers additional tools through the `strapi.ai.mcp` service

## Why native, not a third-party plugin

Research completed 8 Dec. Of the 4 candidates evaluated (`strapi-mcp`, `misterboe/strapi-mcp-server`, `amilcarex/strapi-plugin-mcp-suite`, `VirtusLab/strapi-plugin-mcp`), none meet the bar for a production client project. Reasons:

- All have very low maturity signals (1-3 stars, single maintainer, under a year old)
- `misterboe` is stdio-only — Claude Desktop needs HTTP transport to reach `cms.annalouwellness.com`
- All add a plugin layer we'd then own forever when Strapi releases upgrades
- Strapi released its own native MCP server in 5.47 that reuses the admin token system for RBAC, supports draft/publish, supports single types, uses Streamable HTTP, and is maintained by Strapi themselves

Native is the right pick.

## Upgrade preflight: Strapi 5.40 → 5.47+

### Current state

- `@strapi/strapi@^5.40.0`
- `@strapi/plugin-users-permissions@^5.40.0`
- `@strapi/plugin-cloud@^5.40.0`
- Node >=20 <=22
- App-level custom fields: `global::alw-date`, `global::alw-link-picker` (registered in `cms/src/index.js`)
- Custom admin components: 15 .tsx files in `cms/src/admin/extensions/`
- Custom middlewares: `admin-cookie-broadener`, `admin-endpoint-proxy`, `image-resize`, `uploads-cache-headers`
- Heavy bootstrap: 10+ seed scripts + 2 richtext → blocks migration passes guarded by flag files

### Risks ranked by blast radius

**HIGH — must test explicitly post-upgrade**

1. **App-level custom fields still register correctly.** Strapi has shifted this API before. If `strapi.customFields.register({ name: 'alw-date', type: 'date' })` signature changed, every schema referencing `global::alw-date` will fail to boot. Manually boot the CMS after upgrade and look for `[ALW] custom field alw-date register failed` in logs.

2. **Admin cookie `Path=/admin` behaviour.** Our `admin-cookie-broadener` middleware exists specifically because Strapi 5.40 scoped the admin JWT cookie to `/admin`, breaking our custom `/api/*` admin endpoints (Help·Ask, Site URLs). If the native MCP server mounts at `/mcp` (not under `/admin`), this cookie path may bite us again. Need to verify MCP uses the Bearer header (separate from the cookie) — docs confirm it does, so this should be OK, but verify with curl.

3. **Lifecycle hooks on 40+ content types.** Most call `notifyRevalidate` from `cms/src/utils/revalidate.js` on afterCreate/afterUpdate. If Strapi changed the event shape (adding/removing `event.model.info`), every hook silently stops firing. Symptom: Anna's CMS edits don't appear on live site until 24h ISR TTL. Grep for `simpleLifecycles` usage after upgrade and verify one lifecycle manually.

4. **documents Service API shape.** Our auto-seo helper, drive-bridge, and many lifecycles call `strapi.documents(uid).update({ documentId, data, status })`. If the signature changed, auto-seo will throw silently (it's wrapped in try/catch). Test by saving an article and verifying `seo_title` auto-fills.

**MEDIUM — watch during soft-launch**

5. Middleware order. Our middlewares reference `strapi::body`, `strapi::favicon`, `strapi::session` by name. If any were renamed in 5.47+, boot fails with `Cannot find middleware`.
6. The `strapi::favicon` middleware removal bug (24 Jun 2026). Already fixed, but 5.47+ may have changed the checkRequiredMiddlewares list. Boot should fail fast with a clear error if it has.
7. `richtext` fields → `blocks` migrations guarded by flag files should not re-run. Flag files live at `/app/.migration-*-done` inside the container. Preserve the volume.

**LOW — won't block launch**

8. Node version: 5.47 may require Node 22+. We're on 20-22, so headroom is small. If 5.47 drops Node 20, need to bump Coolify's `NIXPACKS_NODE_VERSION` env var from 22 to whatever 5.47 requires.
9. React 18 in admin. If 5.47 moves admin to React 19, our 15 .tsx extensions may need light refactoring.
10. The 4 custom middlewares use `ctx.request.files` which depends on body parser placement. Verified middleware order in `config/middlewares.js` after upgrade.

### Upgrade procedure (actual steps)

Step-by-step, to be run by Sameer:

1. Branch locally: `git checkout -b strapi-547-upgrade`
2. Edit `cms/package.json`:
   - `@strapi/strapi` → `^5.47.0` (or latest if newer stable)
   - `@strapi/plugin-users-permissions` → matching version
   - `@strapi/plugin-cloud` → matching version
3. Commit: `chore: bump Strapi 5.40 → 5.47 for native MCP support`
4. Push to GitHub. Coolify will auto-deploy the CMS. (Web app ignores — still on manual.)
5. Watch the CMS deploy logs for:
   - `npm install` success (no peer dep conflicts)
   - `strapi build` success (no compile errors on admin extensions)
   - Boot log lines: `CMS ready` means we made it through the bootstrap
6. If boot fails: Coolify Redeploy the previous commit to rollback (takes 5 min). Investigate logs. Don't try to fix forward if boot is broken.
7. If boot succeeds, manual smoke test as Sameer:
   - Log into admin → should work (admin cookie still works)
   - Edit any article, Save → should auto-fill `seo_title` within 500ms (auto-seo working)
   - Save a Site Settings change → should trigger `/api/revalidate` on the web side (check Next.js logs or just refresh the live site)
   - Load Help·Ask sidebar → should respond (JWT verify working)
   - Load Quick Edit dashboard → should show cards (custom admin pages working)
8. If all 5 smoke tests pass, mark upgrade as green and proceed to Day 2.

### Rollback

- Previous commit SHA will be the one before the upgrade. `git revert` the upgrade commit. Push. Coolify rebuilds. 5-7 min total.
- Backup of DB already runs nightly. If a 5.47 migration corrupts the DB, restore from last night's R2 backup (runbook: `ops/R2_BACKUPS.md`). Realistically unlikely — Strapi 5.x migrations are additive.

## Content type scope

### Phase 1 — Launch (Dec 19)

**Full write access via MCP, per Anna's admin token:**

- `api::article.article` (Reset Stories + section articles)
- `api::product.product` (Shop products)
- `api::experience.experience` (Experiences)
- `api::page.page` (Page Builder entries, `/p/*`)
- `api::programme.programme` (Work with Anna programmes)
- `api::experience-page.experience-page` (Experiences landing)
- `api::practitioner.practitioner`
- `api::vault-journey.vault-journey`
- `api::decoder-quiz-page.decoder-quiz-page` (single type)
- `api::faq.faq`
- `api::testimonial.testimonial`
- `api::navigation.navigation` (single type — but needs careful RBAC so Claude can't delete the whole nav)

**Read-only via MCP, per Anna's admin token:**

- `api::order.order`
- `api::customer.customer`
- `api::return-request.return-request`
- Order events (afterCreate records on orders)
- Email events (log of transactional emails sent)
- `api::newsletter-subscriber.newsletter-subscriber` (if that exists — else skip)
- `api::enquiry.enquiry` (practitioner enquiries, etc.)

**Hidden entirely:**

- `admin::user` (admin users)
- API tokens collection
- Anything involving Stripe webhook secrets
- `api::coupon.coupon` writes (reads OK)

### Phase 2 — Post-launch, when Anna asks

Specific verbs as custom tools, not generic update access:

- `mark_order_fulfilled` (updates status + fulfilled_at, nothing else)
- `send_order_shipping_email` (triggers transactional email, doesn't mutate order)
- `reply_to_enquiry` (creates an email event, doesn't modify the enquiry)
- `add_note_to_member` (appends to member.notes, doesn't touch email/consent/subscription)

Refunds stay admin-only forever. Too dangerous.

## Custom tools we add on top of native

The native MCP server exposes generic CRUD. These tools add ALW-specific behaviour that generic CRUD can't do:

| Tool | Purpose | Ports from |
|---|---|---|
| `resolve_by_slug` | Look up documentId by slug/name on any writable type — Claude thinks in slugs, native MCP needs documentIds | `drive-bridge.js:findByKey` |
| `upload_media_from_url` | Download an image URL, upload to Strapi media library, return media id | `drive-bridge.js:uploadUrlToStrapi` |
| `resolve_relation_by_slug` | Given a relation field + slug, return the documentId for a write | `drive-bridge.js:resolveRelationReferences` |
| `append_to_blocks_field` | Append nodes to `body_v2` / `description_v2` / any array-shaped field without resending the whole field | `drive-bridge.js:applyEnvelope` (append branch) |
| `trigger_revalidation` | Call `/api/revalidate` on the Next.js side after a write — bypasses the lifecycle hook that MCP writes may skip | `drive-bridge.js:fireRevalidations` |
| `get_recent_writes` | Read from the MCP write-log collection — Anna or Sameer can audit what Claude did | New |
| `read_write_log_for_token` | Scoped read — only show writes made by the calling token | New |

## Write-log collection schema

New Strapi collection `api::mcp-write-log.mcp-write-log`:

| Field | Type | Notes |
|---|---|---|
| `token_name` | string | Admin token display name (e.g. "mcp-anna") |
| `tool_name` | string | e.g. `article.update`, `resolve_by_slug` |
| `target_uid` | string (nullable) | e.g. `api::article.article` |
| `target_document_id` | string (nullable) | Resolved documentId if applicable |
| `args_json` | text | Full input args, truncated to 10KB |
| `result_status` | enum (`ok`, `error`) | Success or failure |
| `error_message` | text (nullable) | If failed |
| `latency_ms` | integer | How long the tool took |
| `created_at` | datetime | Automatic |

Retention: 90 days. Add a nightly cron that deletes rows older than 90 days.

Index on `created_at` + `token_name` for the admin view query.

Note: no draft/publish on this collection. It's a pure log. Admin view shows most-recent first, filtered by token or tool.

## Safety tooling built alongside

- **Kill switch:** env var `MCP_DISABLED=true` on the CMS container. Strapi's `config/server.js` reads this and sets `mcp.enabled` accordingly. One container restart = all MCP blocked.
- **Per-token revoke:** Strapi admin → Settings → API Tokens → click revoke. Instant. Anna can still edit via Strapi UI, Drive bridge still works.
- **Rate limit:** 100 writes/hour per token. Implemented in a custom middleware that counts writes-per-token in-memory with 1h sliding window. First overflow logs a warning; sustained overflow (>5 min) returns 429 and the token auto-pauses for 10 min.
- **Audit log retention:** 90 days.
- **Drive bridge parallel:** stays live through soft-launch week. Mon 29 Dec: if MCP clean, disable Drive bridge (comment out the cron job + leave the JSON files sitting in Drive untouched).

## Testing

Six layers, each catches a different class of bug:

1. **MCP Inspector** (`npx @modelcontextprotocol/inspector`) — protocol-level smoke, Day 2 onward
2. **HTTP auth tests via curl** — Day 5, verify valid/invalid/revoked/rate-limit
3. **My Claude Desktop against staging** — Days 5-7, drive real prompts matched to Drive bridge files
4. **Playwright spec** — Day 8, full write path including revalidation:
   - MCP: create test article → wait 30s → Playwright: load article page → assert content
   - MCP: delete test article → Playwright: assert 404
   - Add to `web/e2e/mcp.spec.ts` to run nightly alongside existing smoke
5. **Anna guided walkthrough** — Day 6, 10 real tasks on a call, screen share + log view
6. **Soft-launch log review** — Days 22-26 Dec, Sameer reads `/admin/mcp-log` every morning

## Day-by-day

| Day | Date | Work | Deliverable |
|---|---|---|---|
| 1 | Tue 8 Dec | Day 1 (THIS): research, preflight, scaffold plugin skeleton, draft custom tools, write-log schema | This doc + plugin skeleton + tool drafts |
| 2 | Wed 9 Dec | Upgrade Strapi 5.40 → 5.47+, verify 5 smoke tests pass | CMS boots cleanly on 5.47 |
| 3 | Thu 10 Dec | Enable native MCP in server.js. Create two admin tokens. MCP Inspector smoke test: list tools, read an article | Native MCP reachable at cms./mcp |
| 4 | Fri 11 Dec | Implement `resolve_by_slug`, `upload_media_from_url`, `resolve_relation_by_slug` as a mcp-tools plugin | 3 custom tools callable |
| 5 | Mon 15 Dec | Implement `append_to_blocks_field`, `trigger_revalidation`. Wire rate limiter + write log. Deploy to production CMS. | Full custom tool suite deployed |
| 6 | Tue 16 Dec | Anna connects her Claude Desktop. 10-task guided walkthrough. | Anna has made 10 real edits via MCP |
| 7 | Wed 17 Dec | Page Builder dynamic-zone round-trip hardening | Page Builder editable without corruption |
| 8 | Thu 18 Dec | Bug fixes from Days 6-7. Build /admin/mcp-log view. Write Playwright spec. | Audit view live + nightly spec green |
| 9 | Fri 19 Dec | Documentation for Anna + rollback procedure + production cutover notes | Launch complete |
| 10-14 | Mon 22 — Fri 26 Dec | Soft-launch. Anna light usage. Sameer watches log daily. | 5 clean days = cutover approved |
| 15 | Mon 29 Dec | Retire Drive bridge if soft-launch was clean | Drive bridge disabled, cron off |

## Decisions already made

1. Endpoint: `cms.annalouwellness.com/mcp` ✓
2. Auth: per-user tokens (one Anna, one future dev2) ✓
3. Drive bridge stays live through soft-launch ✓
4. Orders/members exposed read-only in Phase 1 ✓

## Open decisions for Sameer before Day 2

None blocking. Day 2 (the upgrade) can proceed. Everything else is downstream.
