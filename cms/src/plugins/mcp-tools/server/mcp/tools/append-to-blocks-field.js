'use strict';

/**
 * append_to_blocks_field — concat nodes to body_v2 et al. without resending.
 * Ported from drive-bridge.js:applyEnvelope (append branch).
 */

const { uidForType, keyFieldForType, isSingleType } = require('../types.js');
const { MCP_ACTIONS } = require('../permissions.js');

module.exports = {
  name: 'append_to_blocks_field',
  register(registerTool, strapi) {
    registerTool({
      name: 'append_to_blocks_field',
      title: 'Append to blocks/array field',
      description: 'Append nodes to an array-shaped field (body_v2, description_v2, repeatable components) without resending the whole field.',
      auth: { policies: [{ action: MCP_ACTIONS.USE }] },
      resolveInputSchema: () => ({
        type: 'object',
        properties: {
          type: { type: 'string' },
          key: { type: 'string' },
          field: { type: 'string' },
          nodes: { type: 'array' },
        },
        required: ['type', 'field', 'nodes'],
      }),
      resolveOutputSchema: () => ({
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          documentId: { type: ['string', 'null'] },
          newLength: { type: 'number' },
          error: { type: ['string', 'null'] },
        },
      }),
      createHandler: (strapi) => async ({ args }) => {
        const { type, key, field, nodes } = args || {};
        const uid = uidForType(type);
        if (!uid || !Array.isArray(nodes)) {
          const payload = { success: false, documentId: null, newLength: 0, error: 'bad args' };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
        let entry;
        if (isSingleType(type)) {
          entry = await strapi.documents(uid).findFirst({});
        } else {
          if (!key) {
            const payload = { success: false, documentId: null, newLength: 0, error: 'key required' };
            return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
          }
          const keyField = keyFieldForType(type);
          entry = await strapi.documents(uid).findFirst({ filters: { [keyField]: { $eq: key } } });
        }
        if (!entry) {
          const payload = { success: false, documentId: null, newLength: 0, error: 'not found' };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
        const current = entry[field];
        if (current != null && !Array.isArray(current)) {
          const payload = { success: false, documentId: entry.documentId, newLength: 0, error: `field ${field} is not an array` };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
        const newValue = [...(current || []), ...nodes];
        try {
          await strapi.documents(uid).update({ documentId: entry.documentId, data: { [field]: newValue } });
          const payload = { success: true, documentId: entry.documentId, newLength: newValue.length, error: null };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        } catch (err) {
          const payload = { success: false, documentId: entry.documentId, newLength: 0, error: err.message };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
      },
    });
  },
};
