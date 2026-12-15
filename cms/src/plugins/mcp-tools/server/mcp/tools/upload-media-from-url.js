'use strict';

/**
 * upload_media_from_url — download URL -> upload to Strapi media -> return id.
 * Ported from drive-bridge.js:uploadUrlToStrapi.
 */

const { MCP_ACTIONS } = require('../permissions.js');

const MAX_BYTES = 10 * 1024 * 1024;
const TIMEOUT_MS = 10000;

module.exports = {
  name: 'upload_media_from_url',
  register(registerTool, strapi) {
    registerTool({
      name: 'upload_media_from_url',
      title: 'Upload media from URL',
      description: 'Download image/video/PDF from URL and upload to Strapi media library. Returns media id. Max 10 MB. Allowed: image/*, video/*, application/pdf.',
      auth: { policies: [{ action: MCP_ACTIONS.USE }] },
      resolveInputSchema: () => ({
        type: 'object',
        properties: {
          url: { type: 'string' },
          alt: { type: 'string' },
          caption: { type: 'string' },
        },
        required: ['url'],
      }),
      resolveOutputSchema: () => ({
        type: 'object',
        properties: {
          media_id: { type: ['number', 'null'] },
          media_url: { type: ['string', 'null'] },
          success: { type: 'boolean' },
          error: { type: ['string', 'null'] },
        },
      }),
      createHandler: (strapi) => async ({ args }) => {
        const { url, alt, caption } = args || {};
        if (!/^https?:\/\//i.test(url || '')) {
          const payload = { media_id: null, media_url: null, success: false, error: 'URL must start with http:// or https://' };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
          const res = await fetch(url, { signal: controller.signal });
          clearTimeout(timeout);
          if (!res.ok) {
            const payload = { media_id: null, media_url: null, success: false, error: `HTTP ${res.status}` };
            return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
          }
          const contentType = res.headers.get('content-type') || 'application/octet-stream';
          const allowed = contentType.startsWith('image/') || contentType.startsWith('video/') || contentType === 'application/pdf';
          if (!allowed) {
            const payload = { media_id: null, media_url: null, success: false, error: `Content type ${contentType} not allowed` };
            return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
          }
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > MAX_BYTES) {
            const payload = { media_id: null, media_url: null, success: false, error: `File too large: ${buf.length} bytes` };
            return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
          }
          const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'application/pdf': 'pdf', 'video/mp4': 'mp4' }[contentType] || 'bin';
          const filename = `mcp-upload-${Date.now()}.${ext}`;
          const uploadService = strapi.plugin('upload').service('upload');
          const uploaded = await uploadService.upload({
            data: { fileInfo: { name: filename, alternativeText: alt || '', caption: caption || '' } },
            files: { filepath: null, originalFilename: filename, mimetype: contentType, size: buf.length, buffer: buf },
          });
          const media = Array.isArray(uploaded) ? uploaded[0] : uploaded;
          const payload = { media_id: media?.id || null, media_url: media?.url || null, success: !!media?.id, error: media?.id ? null : 'Upload returned no id' };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        } catch (err) {
          const payload = { media_id: null, media_url: null, success: false, error: err.message };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
      },
    });
  },
};
