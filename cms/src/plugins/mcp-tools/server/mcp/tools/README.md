# MCP Custom Tools — ALW

These extend Strapi's native MCP server with ALW-specific behaviour.

| File | Tool name | Purpose |
|---|---|---|
| `resolve-by-slug.js` | `resolve_by_slug` | slug → documentId lookup. Claude thinks in slugs; native MCP needs documentIds. |
| `resolve-relation-by-slug.js` | `resolve_relation_by_slug` | Given a relation field + slug(s), return the documentIds to use when writing. |
| `upload-media-from-url.js` | `upload_media_from_url` | Download an image/video/PDF URL → upload to Strapi media library → return media id. |
| `append-to-blocks-field.js` | `append_to_blocks_field` | Append nodes to body_v2 / description_v2 / any array-shaped field without resending the whole field. |
| `trigger-revalidation.js` | `trigger_revalidation` | Flush Next.js ISR cache for a content type so edits appear immediately. |
| `get-recent-writes.js` | `get_recent_writes` | Read the MCP write log — Sameer's daily soft-launch audit source. |

All six are JS not TS to match the rest of the CMS server code. The plugin pattern follows [Strapi's official MCP extension guide](https://strapi.io/blog/how-to-extend-strapi-s-mcp-server-with-a-custom-tools-via-a-plugin).

Load order: `strapi-server.js` → `bootstrap()` → `server/mcp/index.js:registerAllTools()` → each tool's `register()`. If `strapi.ai.mcp` is not available (MCP disabled or Strapi < 5.47), registration is a silent no-op.

## Adding a new tool

1. Create `tools/<my-tool>.js` with `module.exports = { name, register(registerTool, strapi) }`.
2. Add it to the `TOOLS` array in `server/mcp/index.js`.
3. Restart Strapi (or deploy).
4. Call it from Claude: `strapi.ai.mcp` auto-exposes it once registered.

## Keeping in sync with drive-bridge.js

Several tools port logic directly from `cms/config/tasks/drive-bridge.js`. If you change a type registry, relation-field mapping, or media-handling logic in either file, mirror the change in the other. The two run in parallel during soft-launch (Dec 22-26) and both must stay consistent so Anna's Claude gets the same behaviour on either path.

Long-term (post-Dec 29 cutover): fold the shared logic into `cms/src/utils/mcp-types.js` or similar once the bridge is retired.
