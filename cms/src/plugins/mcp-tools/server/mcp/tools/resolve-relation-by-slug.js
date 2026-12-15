'use strict';

/**
 * resolve_relation_by_slug — relation field slug -> documentId.
 * Ported from drive-bridge.js:resolveRelationReferences.
 */

const { MCP_ACTIONS } = require('../permissions.js');

const RELATION_FIELD_TO_UID = {
  'category': 'api::article-category.article-category',
  'additional_categories': 'api::article-category.article-category',
  'product_category': 'api::product-category.product-category',
  'tags': 'api::tag.tag',
  'author': 'api::team-member.team-member',
};

module.exports = {
  name: 'resolve_relation_by_slug',
  register(registerTool, strapi) {
    registerTool({
      name: 'resolve_relation_by_slug',
      title: 'Resolve relation by slug',
      description: 'For a relation field name and slug(s), return documentId(s) to use when writing. Supported fields: category, additional_categories, product_category, tags, author.',
      auth: { policies: [{ action: MCP_ACTIONS.USE }] },
      resolveInputSchema: () => ({
        type: 'object',
        properties: {
          field: { type: 'string' },
          slugs: {},
        },
        required: ['field', 'slugs'],
      }),
      resolveOutputSchema: () => ({
        type: 'object',
        properties: {
          resolved: { type: 'array' },
          allFound: { type: 'boolean' },
        },
      }),
      createHandler: (strapi) => async ({ args }) => {
        const { field, slugs } = args || {};
        const uid = RELATION_FIELD_TO_UID[field];
        if (!uid) {
          const payload = { resolved: [], allFound: false, error: `Unknown field: ${field}` };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
        const slugList = Array.isArray(slugs) ? slugs : [slugs];
        const resolved = [];
        for (const slug of slugList) {
          const entry = await strapi.documents(uid).findFirst({ filters: { slug: { $eq: slug } } });
          resolved.push({ slug, documentId: entry?.documentId || null, found: !!entry });
        }
        const payload = { resolved, allFound: resolved.every((r) => r.found) };
        return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
      },
    });
  },
};
