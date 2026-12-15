'use strict';

/**
 * resolve_by_slug — slug (or name for practitioners) -> documentId.
 * Ported from drive-bridge.js:findByKey.
 */

const { uidForType, keyFieldForType, isSingleType } = require('../types.js');
const { MCP_ACTIONS } = require('../permissions.js');

module.exports = {
  name: 'resolve_by_slug',
  register(registerTool, strapi) {
    registerTool({
      name: 'resolve_by_slug',
      title: 'Resolve by slug',
      description: 'Look up documentId by slug (or name for practitioners). Returns null if not found. Supported types: article, experience, page, product, vault-journey, programme, experience-page, practitioner, faq, testimonial, decoder-quiz-page.',
      auth: { policies: [{ action: MCP_ACTIONS.USE }] },
      resolveInputSchema: () => ({
        type: 'object',
        properties: {
          type: { type: 'string' },
          key: { type: 'string' },
        },
        required: ['type'],
      }),
      resolveOutputSchema: () => ({
        type: 'object',
        properties: {
          documentId: { type: ['string', 'null'] },
          found: { type: 'boolean' },
        },
      }),
      createHandler: (strapi) => async ({ args }) => {
        const { type, key } = args || {};
        const uid = uidForType(type);
        if (!uid) {
          const payload = { documentId: null, found: false, error: `Unknown type: ${type}` };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
        let entry;
        if (isSingleType(type)) {
          entry = await strapi.documents(uid).findFirst({});
        } else if (!key) {
          const payload = { documentId: null, found: false, error: 'key required' };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        } else {
          const keyField = keyFieldForType(type);
          entry = await strapi.documents(uid).findFirst({ filters: { [keyField]: { $eq: key } } });
        }
        const payload = { documentId: entry?.documentId || null, found: !!entry };
        return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
      },
    });
  },
};
