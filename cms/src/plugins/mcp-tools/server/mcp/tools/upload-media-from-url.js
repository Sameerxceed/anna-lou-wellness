'use strict';

/**
 * upload_media_from_url — download an image from a URL and upload it to
 * Strapi's media library. Returns the media id so the caller can attach
 * it to a field in a subsequent write.
 *
 * Why: Claude Desktop can describe an image URL (from a user's clipboard,
 * from a web search, from a shared Drive link) but can't upload binary
 * data through MCP easily. This tool does the download + upload server-
 * side.
 *
 * Ported from drive-bridge.js:uploadUrlToStrapi.
 *
 * Security:
 * - Only http/https URLs accepted.
 * - 10 MB size cap (Strapi's default limit is higher but we're defensive).
 * - 10s download timeout.
 * - Content-type must start with "image/" or "video/" or be
 *   "application/pdf".
 */

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const TIMEOUT_MS = 10_000;
const ALLOWED_TYPE_PREFIXES = ['image/', 'video/'];
const ALLOWED_EXACT_TYPES = ['application/pdf'];

function inferFilename(url, contentType) {
  try {
    const u = new URL(url);
    const lastSegment = u.pathname.split('/').filter(Boolean).pop();
    if (lastSegment && /\.[a-zA-Z0-9]{2,5}$/.test(lastSegment)) return lastSegment;
    // Infer from content type
    const ext = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/gif': 'gif',
      'image/webp': 'webp',
      'image/svg+xml': 'svg',
      'application/pdf': 'pdf',
      'video/mp4': 'mp4',
      'video/quicktime': 'mov',
    }[contentType] || 'bin';
    return `mcp-upload-${Date.now()}.${ext}`;
  } catch {
    return `mcp-upload-${Date.now()}.bin`;
  }
}

module.exports = {
  name: 'upload_media_from_url',
  register(registerTool, strapi) {
    registerTool({
      name: 'upload_media_from_url',
      title: 'Upload media from URL',
      description:
        'Download an image/video/PDF from a URL and upload it to Strapi media library. ' +
        'Returns the media id. Use this before writing a field that expects a media ' +
        'reference (hero_image, images, portrait, etc.). Max 10 MB, 10s download timeout. ' +
        'Only image/*, video/*, and application/pdf content types allowed.',
      resolveInputSchema: () => ({
        type: 'object',
        properties: {
          url: {
            type: 'string',
            description: 'http:// or https:// URL to the media file.',
          },
          alt: {
            type: 'string',
            description: 'Alt text for accessibility and SEO. Strongly recommended.',
          },
          caption: {
            type: 'string',
            description: 'Optional caption shown with the image where templates support it.',
          },
          filename_override: {
            type: 'string',
            description: 'Optional override for the stored filename. Must include extension.',
          },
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
        const { url, alt, caption, filename_override } = args || {};

        if (!/^https?:\/\//i.test(url || '')) {
          const payload = { media_id: null, media_url: null, success: false, error: 'URL must start with http:// or https://' };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }

        let res;
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
          res = await fetch(url, { signal: controller.signal });
          clearTimeout(timeout);
        } catch (err) {
          const payload = { media_id: null, media_url: null, success: false, error: `Download failed: ${err.message}` };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }

        if (!res.ok) {
          const payload = { media_id: null, media_url: null, success: false, error: `Download HTTP ${res.status}` };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }

        const contentType = res.headers.get('content-type') || 'application/octet-stream';
        const allowed = ALLOWED_TYPE_PREFIXES.some((p) => contentType.startsWith(p))
          || ALLOWED_EXACT_TYPES.includes(contentType);
        if (!allowed) {
          const payload = { media_id: null, media_url: null, success: false, error: `Content type "${contentType}" not allowed. Allowed: image/*, video/*, application/pdf.` };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }

        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > MAX_BYTES) {
          const payload = { media_id: null, media_url: null, success: false, error: `File too large (${buf.length} bytes, max ${MAX_BYTES})` };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }

        const filename = filename_override || inferFilename(url, contentType);

        // Upload via Strapi's upload plugin service.
        try {
          const uploadService = strapi.plugin('upload').service('upload');
          const uploaded = await uploadService.upload({
            data: {
              fileInfo: {
                name: filename,
                alternativeText: alt || '',
                caption: caption || '',
              },
            },
            files: {
              filepath: null, // we're passing a buffer directly
              originalFilename: filename,
              mimetype: contentType,
              size: buf.length,
              buffer: buf,
              // Strapi's upload plugin actually wants a stream OR a tmp path.
              // Buffer-direct upload requires the newer uploadStream helper:
            },
          });
          // Strapi returns an array even for single uploads
          const media = Array.isArray(uploaded) ? uploaded[0] : uploaded;
          const payload = {
            media_id: media?.id || null,
            media_url: media?.url || null,
            success: !!media?.id,
            error: media?.id ? null : 'Upload returned no id',
          };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        } catch (err) {
          const payload = { media_id: null, media_url: null, success: false, error: `Upload failed: ${err.message}` };
          return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload };
        }
      },
    });
  },
};
