import { fileTypeFromBuffer } from 'file-type';

export const MAX_PRODUCT_IMAGE_SIZE = 5 * 1024 * 1024;
export const PRODUCT_IMAGE_MIME_TYPES = new Set([
  'image/avif',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export async function isSupportedProductImage(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    return false;
  }
  const detectedType = await fileTypeFromBuffer(file.buffer);
  return Boolean(
    detectedType
    && detectedType.mime === file.mimetype
    && PRODUCT_IMAGE_MIME_TYPES.has(detectedType.mime),
  );
}
