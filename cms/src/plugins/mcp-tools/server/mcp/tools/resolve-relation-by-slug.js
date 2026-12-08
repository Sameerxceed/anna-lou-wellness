'use strict';

/**
 * resolve_relation_by_slug — given a relation field + slug, return the
 * documentId(s) to use when writing.
 *
 * Example: Claude wants to set an article's `category` to "sessions".
 * The category field expects a documentId, not a slug. This tool does the
 * lookup so Claude doesn't need to pre-fetch article-categories to find
 * the id for "sessions".
 *
 * Ported from drive-bridge.js:resolveRelationReferences, but exposed as
 * an explicit MCP tool rather than an internal auto-resolution step. This
 * makes the slug -> id translation visible in the write log.
 */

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
      description:
        'For a relation field name and a slug (or array of slugs), return the ' +
        'documentId(s) to use when writing. Supports: category, additional_categories, ' +
        'product_category, tags, author. Unknown slugs are returned as nulls in the ' +
        'resolved array so the caller can decide to error or skip.',
      resolveInputSchema: () => ({
        type: 'object',
        properties: {
          field: {
            type: 'string',
            description:
              'Relation field name on the target entry. One of: category, ' +
              'additional_categories, product_category, tags, author.',
          },
          slugs: {
            oneOf: [
              { type: 'string' },
              { type: 'array', items: { type: 'string' } },
            ],
            description:
              'Single slug (for single-relation fields like category) or array of ' +
              'slugs (for multi-relation fields like additional_categories).',
          },
        },
        required: ['field', 'slugs'],
      }),
      resolveOutputSchema: () => ({
        type: 'object',
        properties: {
          resolved: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                slug: { type: 'string' },
                documentId: { type: ['string', 'null'] },
                found: { type: 'boolean' },
              },
            },
          },
          allFound: { type: 'boolean' },
        },
      }),
      createHandler: (strapi) => async ({ args }) => {
        const { field, slugs } = args || {};
        const uid = RELATION_FIELD_TO_UID[field];
        if (!uid) {
          const payload = {
            resolved: [],
            allFound: false,
            error: `Unknown relation field: "${field}". Supported: ${Object.keys(RELATION_FIELD_TO_UID).join(', ')}`,
          };
          return {
            content: [{ type: 'text', text: JSON.stringify(payload) }],
            structuredContent: payload,
          };
        }

        const slugList = Array.isArray(slugs) ? slugs : [slugs];
        const resolved = [];
        for (const slug of slugList) {
          const entry = await strapi.documents(uid).findFirst({
            filters: { slug: { $eq: slug } },
          });
          resolved.push({
            slug,
            documentId: entry?.documentId || null,
            found: !!entry,
          });
        }

        const payload = {
          resolved,
          allFound: resolved.every((r) => r.found),
        };
        return {
          content: [{ type: 'text', text: JSON.stringify(payload) }],
          structuredContent: payload,
        };
      },
    });
  },
};
