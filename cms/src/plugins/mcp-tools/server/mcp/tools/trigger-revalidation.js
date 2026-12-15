'use strict';

/**
 * trigger_revalidation — explicit /api/revalidate call to Next.js.
 * Defensive: if MCP writes miss the lifecycle hook, edits take 24h to
 * appear on live site. This forces a flush. Ported from the 17 Nov fix.
 */

const { uidForType, TYPE_TO_UID } = require('../types.js');
const { MCP_ACTIONS } = require('../permissions.js');

module.exports = {
  name: 'trigger_revalidation',
  register(registerTool, strapi) {
    registerTool({
      name: 'trigger_revalidation',
      title: 'Trigger Next.js revalidation',
      description: 'Flush live site cache for a content type so edits appear immediately. Harmless if lifecycle hooks already fired. Pass type=* to flush site-wide.',
      auth: { policies: [{ action: MCP_ACTIONS.USE }] },
      resolveInputSchema: () => ({
        type: 'object',
        properties: { type: { type: 'string' } },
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
        let notifyRevalidate;
        try {
          notifyRevalidate = require('../../../../../utils/revalidate.js').notifyRevalidate;
        } catch (err) {
          const payload = { success: false, endpoint: null, error: `revalidate helper not found: ${err.message}` };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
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
        const uid = uidForType(type);
        if (!uid) {
          const payload = { success: false, endpoint: null, error: `Unknown type: ${type}. Supported: ${Object.keys(TYPE_TO_UID).join(', ')}, or *` };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
        let endpoint = null;
        try {
          const model = strapi.getModel(uid);
          const info = model && model.info;
          if (info) {
            const name = model.kind === 'singleType' ? info.singularName : info.pluralName;
            endpoint = name ? `/${name}` : null;
          }
        } catch {}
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
