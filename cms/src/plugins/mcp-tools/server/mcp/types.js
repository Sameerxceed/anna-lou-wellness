'use strict';

/**
 * Shared type registries ported from cms/config/tasks/drive-bridge.js.
 *
 * TYPE_TO_UID: bridge-friendly shorthand -> full Strapi UID.
 * TYPE_KEY_FIELD: which field on the collection is used as a human-readable
 *   key (slug for most; name for practitioners; nothing for single types).
 * TYPE_IS_SINGLE_TYPE: true for singletons so we route to update, not create.
 *
 * Why duplicate from drive-bridge.js: both layers (bridge + MCP) must use
 * the EXACT SAME mapping so Anna's Claude can send the same "type" value
 * via either path during soft-launch and get the same behaviour. If we
 * ever add a new editable type, it goes in both files in the same commit.
 *
 * Long-term: fold into a single shared module (e.g. cms/src/utils/mcp-
 * types.js) once the bridge is retired on 29 Dec.
 */

const TYPE_TO_UID = {
  'article': 'api::article.article',
  'experience': 'api::experience.experience',
  'page': 'api::page.page',
  'product': 'api::product.product',
  'vault-journey': 'api::vault-journey.vault-journey',
  'programme': 'api::programme.programme',
  'experience-page': 'api::experience-page.experience-page',
  'practitioner': 'api::practitioner.practitioner',
  'decoder-quiz-page': 'api::decoder-quiz-page.decoder-quiz-page',
  'faq': 'api::faq.faq',
  'testimonial': 'api::testimonial.testimonial',
};

const TYPE_KEY_FIELD = {
  'article': 'slug',
  'experience': 'slug',
  'page': 'slug',
  'product': 'slug',
  'vault-journey': 'slug',
  'programme': 'slug',
  'experience-page': 'slug',
  'practitioner': 'name',
  'faq': 'question',
  'testimonial': 'reviewer_name',
  // decoder-quiz-page: single type, no key
};

const TYPE_IS_SINGLE_TYPE = {
  'decoder-quiz-page': true,
};

// Field name that media upload tools default to when the caller doesn't
// specify one explicitly. Lets Claude say "upload this image to the
// article" without needing to know the field is called `hero_image`.
const TYPE_DEFAULT_MEDIA_FIELD = {
  'article': 'hero_image',
  'experience': 'hero_image',
  'page': 'hero_image',
  'product': 'images', // multiple
  'programme': 'heroImage',
  'experience-page': 'heroImage',
  'practitioner': 'portrait',
  'decoder-quiz-page': 'hero_image',
};

const SLUG_TYPES = Object.keys(TYPE_KEY_FIELD).filter(
  (t) => TYPE_KEY_FIELD[t] === 'slug',
);

function uidForType(type) {
  const key = String(type || '').toLowerCase();
  return TYPE_TO_UID[key] || null;
}

function keyFieldForType(type) {
  const key = String(type || '').toLowerCase();
  return TYPE_KEY_FIELD[key] || 'slug';
}

function isSingleType(type) {
  const key = String(type || '').toLowerCase();
  return !!TYPE_IS_SINGLE_TYPE[key];
}

function defaultMediaFieldForType(type) {
  const key = String(type || '').toLowerCase();
  return TYPE_DEFAULT_MEDIA_FIELD[key] || 'hero_image';
}

module.exports = {
  TYPE_TO_UID,
  TYPE_KEY_FIELD,
  TYPE_IS_SINGLE_TYPE,
  TYPE_DEFAULT_MEDIA_FIELD,
  SLUG_TYPES,
  uidForType,
  keyFieldForType,
  isSingleType,
  defaultMediaFieldForType,
};
