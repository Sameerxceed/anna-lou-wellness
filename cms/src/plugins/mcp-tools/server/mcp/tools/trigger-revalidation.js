'use strict';

/**
 * trigger_revalidation — explicitly call /api/revalidate on the Next.js
 * site to flush ISR cache for a given content type.
 *
 * Why: Strapi content-type lifecycle hooks (afterCreate/afterUpdate) are
 * what normally fire notifyRevalidate. If the native MCP server writes
 * via a path that DOESN'T trigger lifecycles (same pattern we saw with
 * the Drive bridge pre 17 Nov fix), Anna's edits take up to 24h to
 * appear on the live site.
 *
 * Defensive: Claude can call this tool after any write to force
 * revalidation immediately. If lifecycles DID fire, this is a harmless
 * no-op (Next.js dedupes).
 *
 * Ported from cms/src/utils/revalidate.js:notifyRevalidate + the
 * endpointForBridgeType helper added 17 Nov to drive-bridge.js.
 */

const { notifyRevalidate } = require('../../../../../utils/revalidate.js');
const { uidForType, TYPE_TO_UID } = require('../types.js');

// Derive the Next.js cache tag for a bridge "type" (same mapping the
// Strapi lifecycles use, so the tag matches what the web side set when
// it fetched). Collections use pluralName, singletons use singularName.
function endpointForType(strapi, type) {
  const uid = uidForType(type);
  if (!uid) return null;
  try {
    const model = strapi.getModel(uid);
    const info = model && model.info;
    if (!info) return null;
    const name = model.kind === 'singleType' ? info.singularName : info.pluralName;
    return name ? `/${name}` : null;
  } catch {
    return null;
  }
}

module.exports = {
  name: 'trigger_revalidation',
  register(registerTool, strapi) {
    registerTool({
      name: 'trigger_revalidation',
      title: 'Trigger Next.js revalidation',
      description:
        'Flush the live site\'s cache for a given content type so edits appear ' +
        'immediately. Call this AFTER any write via MCP to guarantee the edit ' +
        'reflects within a minute. Harmless if lifecycle hooks already fired. ' +
        'Pass type="*" to flush the entire site (use sparingly, big cache cost).',
      resolveInputSchema: () => ({
        type: 'object',
        properties: {
          type: {
            type: 'string',
            description:
              'Content type shorthand that was written (article, product, etc.). ' +
              'Pass "*" to flush site-wide.',
          },
        },
        required: ['type'],
      }),
      resolveOutputSchema: () => ({
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          endpoint: { type: ['string', 'null'] },
          error: { type: ['string', 'null'] },
        },
      }),
      createHandler: (strapi) => async ({ args }) => {
        const { type } = args || {};

        if (type === '*') {
          try {
            await notifyRevalidate(strapi, ['*']);
            const payload = { success: true, endpoint: '*', error: null };
            return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
          } catch (err) {
            const payload = { success: false, endpoint: '*', error: err.message };
            return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
          }
        }

        const endpoint = endpointForType(strapi, type);
        if (!endpoint) {
          const payload = { success: false, endpoint: null, error: `Could not resolve endpoint for type "${type}". Supported: ${Object.keys(TYPE_TO_UID).join(', ')}, or "*".` };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }

        try {
          await notifyRevalidate(strapi, ['*'], { endpoint });
          const payload = { success: true, endpoint, error: null };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        } catch (err) {
          const payload = { success: false, endpoint, error: err.message };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
      },
    });
  },
};
