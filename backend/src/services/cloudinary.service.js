import { getCloudinaryClient } from '../config/cloudinary.js';

const PRODUCT_IMAGE_FOLDER = 'ecommerce/products';

export function uploadProductImage(buffer) {
  const client = getCloudinaryClient();
  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      { folder: PRODUCT_IMAGE_FOLDER, resource_type: 'image' },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        if (
          typeof result?.secure_url !== 'string'
          || !result.secure_url.startsWith('https://')
          || typeof result.public_id !== 'string'
          || !result.public_id
        ) {
          reject(new Error('Cloudinary returned an incomplete image result.'));
          return;
        }
        resolve({
          secureUrl: result.secure_url,
          publicId: result.public_id,
        });
      },
    );
    stream.end(buffer);
  });
}

export async function deleteProductImage(publicId) {
  const client = getCloudinaryClient();
  const result = await client.uploader.destroy(publicId, {
    invalidate: true,
    resource_type: 'image',
  });
  if (!result || !['ok', 'not found'].includes(result.result)) {
    throw new Error('Cloudinary could not delete the previous image.');
  }
}
