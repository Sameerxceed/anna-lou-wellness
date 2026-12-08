'use strict';

/**
 * Shared type registries ported from cms/config/tasks/drive-bridge.js.
 * Both layers (bridge + MCP) must use the EXACT SAME mapping so Anna's
 * Claude gets the same behaviour via either path during soft-launch.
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
};

const TYPE_IS_SINGLE_TYPE = {
  'decoder-quiz-page': true,
};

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

module.exports = {
  TYPE_TO_UID,
  TYPE_KEY_FIELD,
  TYPE_IS_SINGLE_TYPE,
  uidForType,
  keyFieldForType,
  isSingleType,
};
