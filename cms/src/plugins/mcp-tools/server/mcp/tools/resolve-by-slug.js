'use strict';

/**
 * resolve_by_slug — look up a documentId by slug (or name for practitioners).
 *
 * Why: the native MCP server's write tools take documentIds. Claude thinks
 * in slugs because that's what URLs expose and what Anna uses when she says
 * "update the money-fear article". Without this tool, Claude has to first
 * call list_articles, scan for slug === "money-fear", and dig out the
 * documentId — three round-trips. This tool does it in one.
 *
 * Ported from drive-bridge.js:findByKey.
 */

const { uidForType, keyFieldForType, isSingleType } = require('../types.js');

module.exports = {
  name: 'resolve_by_slug',
  register(registerTool, strapi) {
    registerTool({
      name: 'resolve_by_slug',
      title: 'Resolve by slug',
      description:
        'Look up the documentId for an entry using its slug (or name for practitioners). ' +
        'Supported types: article, experience, page, product, vault-journey, programme, ' +
        'experience-page, practitioner, faq, testimonial. Single-type decoder-quiz-page ' +
        'returns its sole documentId regardless of input. Returns null if not found.',
      resolveInputSchema: () => ({
        type: 'object',
        properties: {
          type: {
            type: 'string',
            description:
              'One of: article, experience, page, product, vault-journey, programme, ' +
              'experience-page, practitioner, faq, testimonial, decoder-quiz-page',
          },
          key: {
            type: 'string',
            description:
              'Slug for most types; name for practitioners; question-prefix for faqs; ' +
              'reviewer_name for testimonials. Not required for single types.',
          },
          status: {
            type: 'string',
            enum: ['draft', 'published', 'any'],
            description: 'Which version to look up. Default: any (draft falls back to published).',
          },
        },
        required: ['type'],
      }),
      resolveOutputSchema: () => ({
        type: 'object',
        properties: {
          documentId: { type: ['string', 'null'] },
          found: { type: 'boolean' },
          title: { type: ['string', 'null'] },
          status: { type: ['string', 'null'] },
        },
      }),
      createHandler: (strapi) => async ({ args }) => {
        const { type, key, status = 'any' } = args || {};
        const uid = uidForType(type);
        if (!uid) {
          const payload = {
            documentId: null,
            found: false,
            title: null,
            status: null,
            error: `Unknown type: "${type}"`,
          };
          return {
            content: [{ type: 'text', text: JSON.stringify(payload) }],
            structuredContent: payload,
          };
        }

        // Single-type path: ignore key, return the sole document
        if (isSingleType(type)) {
          const entry = await strapi.documents(uid).findFirst({
            status: status === 'any' ? undefined : status,
          });
          const payload = {
            documentId: entry?.documentId || null,
            found: !!entry,
            title: entry?.title || null,
            status: entry?.publishedAt ? 'published' : 'draft',
          };
          return {
            content: [{ type: 'text', text: JSON.stringify(payload) }],
            structuredContent: payload,
          };
        }

        if (!key) {
          const payload = {
            documentId: null,
            found: false,
            title: null,
            status: null,
            error: `type "${type}" requires a "key" (slug or name)`,
          };
          return {
            content: [{ type: 'text', text: JSON.stringify(payload) }],
            structuredContent: payload,
          };
        }

        const keyField = keyFieldForType(type);
        const filters = { [keyField]: { $eq: key } };

        // status='any' means: prefer published, fall back to draft
        let entry = null;
        if (status === 'draft') {
          entry = await strapi.documents(uid).findFirst({ filters, status: 'draft' });
        } else if (status === 'published') {
          entry = await strapi.documents(uid).findFirst({ filters, status: 'published' });
        } else {
          entry = await strapi.documents(uid).findFirst({ filters, status: 'published' })
            || await strapi.documents(uid).findFirst({ filters, status: 'draft' });
        }

        const payload = {
          documentId: entry?.documentId || null,
          found: !!entry,
          title: entry?.title || entry?.name || entry?.question || null,
          status: entry ? (entry.publishedAt ? 'published' : 'draft') : null,
        };
        return {
          content: [{ type: 'text', text: JSON.stringify(payload) }],
          structuredContent: payload,
        };
      },
    });
  },
};
