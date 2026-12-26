import { v2 as cloudinary } from 'cloudinary';

export class CloudinaryConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CloudinaryConfigurationError';
    this.status = 503;
  }
}

export function getCloudinaryCredentials(environment = process.env) {
  const cloudName = environment.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = environment.CLOUDINARY_API_KEY?.trim();
  const apiSecret = environment.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new CloudinaryConfigurationError(
      'Product image uploads are not configured.',
    );
  }
  if (!/^[A-Za-z0-9-]+$/.test(cloudName)) {
    throw new CloudinaryConfigurationError(
      'Product image upload configuration is invalid.',
    );
  }

  return { cloudName, apiKey, apiSecret };
}

export function getCloudinaryClient(environment = process.env) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCredentials(environment);
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
  return cloudinary;
}
