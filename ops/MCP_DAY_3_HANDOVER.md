# MCP Day 3 — Handover note

**Where things stand right now (Mon 8 Dec afternoon IST):**

- CMS is UP and healthy on Strapi 5.65 (c08b238).
- Day 3 attempt 1 (commit 4989610 — shipped all three pieces together) crashed CMS boot in a restart loop for 44 min before I reverted.
- Rollback commit `e92f0aa` is live. CMS back to known-good state.
- I've since split Day 3 into three separate commits with the bug fixed.

**Root cause of the crash:** The `mcp-write-log` content type I added had a custom field named `created_at`. Strapi 5 auto-manages its own `createdAt` field that maps to the same Postgres column. Migration collision -> Strapi exits on boot -> container restart loop. Fixed in commit B below by removing the custom field and relying on Strapi's built-in createdAt instead.

## What's pushed vs. staged

| State | Commit | What it is |
|---|---|---|
| **Pushed** | `fa9b031` | **Commit A** — just the MCP config flag in `config/server.js`, defaults to **off**. Pure flag addition. Zero runtime behaviour change. Should have deployed cleanly on its own by the time you're reading this. |
| **Staged locally, not pushed** | `1357d5c` | **Commit B** — write-log collection with the `created_at` bug fixed. |
| **Staged locally, not pushed** | `7008f7e` | **Commit C** — custom tools plugin + explicit registration in `config/plugins.js`. |

## What I'd like you to do when you're back

**Step 1 — Verify Commit A deployed clean.**
- Coolify CMS app: most-recent deploy should be `fa9b031` with green dot "Finished".
- Load `cms.annalouwellness.com/admin` — should log you in normally.

If NOT green: revert `fa9b031`, push. We'll diagnose what went wrong with even just the flag.

**Step 2 — Push Commit B (when A is confirmed clean).**

```bash
git push origin main
```

This pushes commit `1357d5c` (write-log collection). Coolify auto-deploys. Watch for:
- Deploy status goes green.
- Admin still loads.
- Content Manager now has a new collection called **MCP Write Log** (empty — nothing writes to it yet).

Expected build time: 6-8 min (adds one content type, Strapi migrates DB to add the table on first boot).

If it crashes: `git revert HEAD && git push origin main`. Back to A-only state.

**Step 3 — Push Commit C (only after B is clean).**

```bash
git push origin main
```

This pushes commit `7008f7e` (custom tools plugin). Expected to be clean because:
- The plugin bootstrap is wrapped in a top-level try/catch — any error logged + swallowed, never crashes boot.
- Each tool is required + registered in its own try/catch — one broken tool doesn't take down the others.
- Null-safe guards at every `strapi.ai.mcp` property access.
- Default `MCP_ENABLED=false` means the plugin registers zero tools anyway (early-return path).

Watch for:
- Deploy green.
- Admin loads.
- Strapi logs should include `[mcp-tools] native MCP disabled — skipping custom tool registration` (because MCP_ENABLED defaults to false). That line = plugin loaded correctly and did its safe no-op.

If C crashes: `git revert HEAD && git push origin main`. Back to A+B state.

## Step 4 — Flip MCP on (when A, B, C are all green)

In Coolify CMS app → **Environment Variables** → add:
```
MCP_ENABLED=true
```
Save → Restart the CMS container (not Redeploy — just Restart, 10 seconds).

After restart, Strapi logs should show:
- `[mcp-tools] custom tools registered`
- Native MCP server listening at `/mcp`

Then the Day-3 smoke test:

1. Create a dev token in Strapi admin → Settings → API Tokens → Create new:
   - Name: `mcp-dev-sameer`
   - Duration: **Unlimited**
   - Type: **Full access**
   - Save and copy the token string (shown once).

2. Test the endpoint with curl (replace `YOUR_TOKEN`):

```bash
curl -X POST https://cms.annalouwellness.com/mcp \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Should return JSON listing all available tools (native CRUD + our 6 custom).

## If anything breaks and I'm not available

Universal rollback: `git revert HEAD && git push origin main`. Within 5-8 min CMS returns to previous state.

Kill switch (without a rollback): Coolify → CMS → Environment Variables → set `MCP_ENABLED=false` → Restart. Plugin goes dormant instantly.

## Timeline impact

Day 3 slipped by half a day because of the 4989610 crash + rollback + replan. If A+B+C all deploy clean today or tomorrow morning, we're back on the Fri 19 Dec launch date.

Day 4 (Fri 11 Dec) was going to be "implement tools" — but we're actually shipping those in Commit C above. So Day 4 becomes "token setup + MCP Inspector smoke test + first real write via Claude" which was originally Day 6 work. Soft pull-in by 2 days.

I'll pick up Day 4 work when you confirm A/B/C are all green.
