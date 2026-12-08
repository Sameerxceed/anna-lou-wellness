'use strict';

/**
 * append_to_blocks_field — append nodes to a blocks (richtext) or array
 * field without resending the whole field.
 *
 * Why: Anna's 30 Oct request to close out 72 posts with a fresh paragraph
 * would, via a normal update, require sending the full body_v2 of each
 * post (which is 100s of KB for long posts). Append lets Claude send only
 * the new nodes and the server concatenates server-side. Same pattern as
 * the Drive bridge append action.
 *
 * Supported fields: body_v2, description_v2, any array-shaped field
 * (including repeatable components).
 *
 * Ported from drive-bridge.js:applyEnvelope (append branch).
 */

const { uidForType, keyFieldForType, isSingleType } = require('../types.js');

module.exports = {
  name: 'append_to_blocks_field',
  register(registerTool, strapi) {
    registerTool({
      name: 'append_to_blocks_field',
      title: 'Append to blocks/array field',
      description:
        'Append one or more nodes to an array-shaped field (body_v2, description_v2, ' +
        'any repeatable component) WITHOUT resending the whole field. ' +
        'Use for closing paragraphs on many articles, adding items to a repeatable ' +
        'component, extending a timeline, etc. Resolves the target by slug/name ' +
        'automatically; no need to call resolve_by_slug first.',
      resolveInputSchema: () => ({
        type: 'object',
        properties: {
          type: {
            type: 'string',
            description: 'Content type shorthand: article, programme, experience, etc.',
          },
          key: {
            type: 'string',
            description: 'Slug (or name for practitioner). Not needed for single types.',
          },
          field: {
            type: 'string',
            description: 'Field name to append to, e.g. body_v2, description_v2.',
          },
          nodes: {
            type: 'array',
            items: { type: 'object' },
            description:
              'Array of block/component nodes to append at the end. Must match the ' +
              'field\'s schema. For body_v2, each node is a block: { type: "paragraph", ' +
              'children: [{ text: "..." }] }.',
          },
        },
        required: ['type', 'field', 'nodes'],
      }),
      resolveOutputSchema: () => ({
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          documentId: { type: ['string', 'null'] },
          field: { type: 'string' },
          previousLength: { type: 'number' },
          newLength: { type: 'number' },
          nodesAppended: { type: 'number' },
          error: { type: ['string', 'null'] },
        },
      }),
      createHandler: (strapi) => async ({ args }) => {
        const { type, key, field, nodes } = args || {};
        const uid = uidForType(type);
        if (!uid) {
          const payload = { success: false, error: `Unknown type: "${type}"`, documentId: null, field, previousLength: 0, newLength: 0, nodesAppended: 0 };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }

        if (!Array.isArray(nodes)) {
          const payload = { success: false, error: '"nodes" must be an array', documentId: null, field, previousLength: 0, newLength: 0, nodesAppended: 0 };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }

        // Resolve entry
        let entry;
        if (isSingleType(type)) {
          entry = await strapi.documents(uid).findFirst({ status: 'draft' })
            || await strapi.documents(uid).findFirst({ status: 'published' });
        } else {
          if (!key) {
            const payload = { success: false, error: `type "${type}" requires a "key"`, documentId: null, field, previousLength: 0, newLength: 0, nodesAppended: 0 };
            return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
          }
          const keyField = keyFieldForType(type);
          entry = await strapi.documents(uid).findFirst({
            filters: { [keyField]: { $eq: key } },
            status: 'draft',
          }) || await strapi.documents(uid).findFirst({
            filters: { [keyField]: { $eq: key } },
            status: 'published',
          });
        }

        if (!entry) {
          const payload = { success: false, error: `No ${type} found with key "${key}"`, documentId: null, field, previousLength: 0, newLength: 0, nodesAppended: 0 };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }

        const current = entry[field];
        if (current != null && !Array.isArray(current)) {
          const payload = { success: false, error: `Field "${field}" is not an array/blocks field on ${type}`, documentId: entry.documentId, field, previousLength: 0, newLength: 0, nodesAppended: 0 };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }

        const previousLength = Array.isArray(current) ? current.length : 0;
        const newValue = [...(current || []), ...nodes];

        try {
          await strapi.documents(uid).update({
            documentId: entry.documentId,
            data: { [field]: newValue },
          });
          const payload = {
            success: true,
            documentId: entry.documentId,
            field,
            previousLength,
            newLength: newValue.length,
            nodesAppended: nodes.length,
            error: null,
          };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        } catch (err) {
          const payload = { success: false, error: `Update failed: ${err.message}`, documentId: entry.documentId, field, previousLength, newLength: previousLength, nodesAppended: 0 };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
      },
    });
  },
};
