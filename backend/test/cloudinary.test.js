import assert from 'node:assert/strict';
import { v2 as cloudinary } from 'cloudinary';
import test from 'node:test';
import {
  CloudinaryConfigurationError,
  getCloudinaryCredentials,
} from '../src/config/cloudinary.js';
import {
  deleteProductImage,
  uploadProductImage,
} from '../src/services/cloudinary.service.js';

const configuration = {
  CLOUDINARY_CLOUD_NAME: 'shop-images',
  CLOUDINARY_API_KEY: 'public-key',
  CLOUDINARY_API_SECRET: 'private-secret',
};

test('Cloudinary credentials are required and remain server-side', () => {
  assert.deepEqual(getCloudinaryCredentials(configuration), {
    cloudName: 'shop-images',
    apiKey: 'public-key',
    apiSecret: 'private-secret',
  });
  assert.throws(
    () => getCloudinaryCredentials({
      ...configuration,
      CLOUDINARY_API_SECRET: '',
    }),
    CloudinaryConfigurationError,
  );
  assert.throws(
    () => getCloudinaryCredentials({
      ...configuration,
      CLOUDINARY_CLOUD_NAME: 'https://example.invalid',
    }),
    CloudinaryConfigurationError,
  );
});

test('Cloudinary SDK uploads to the product folder and deletes by public ID', async (suite) => {
  const originalEnvironment = {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  };
  const originalUploadStream = cloudinary.uploader.upload_stream;
  const originalDestroy = cloudinary.uploader.destroy;
  let uploadOptions;
  let uploadBuffer;
  let deletedImage;
  let deleteOptions;

  suite.after(() => {
    cloudinary.uploader.upload_stream = originalUploadStream;
    cloudinary.uploader.destroy = originalDestroy;
    const names = {
      cloudName: 'CLOUDINARY_CLOUD_NAME',
      apiKey: 'CLOUDINARY_API_KEY',
      apiSecret: 'CLOUDINARY_API_SECRET',
    };
    for (const [key, name] of Object.entries(names)) {
      if (originalEnvironment[key] === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = originalEnvironment[key];
      }
    }
  });

  process.env.CLOUDINARY_CLOUD_NAME = 'shop-images';
  process.env.CLOUDINARY_API_KEY = 'test-key';
  process.env.CLOUDINARY_API_SECRET = 'test-secret';
  cloudinary.uploader.upload_stream = (options, callback) => {
    uploadOptions = options;
    return {
      end(buffer) {
        uploadBuffer = buffer;
        callback(null, {
          secure_url: 'https://res.cloudinary.com/shop-images/product.jpg',
          public_id: 'ecommerce/products/product',
        });
      },
    };
  };
  cloudinary.uploader.destroy = async (publicId, options) => {
    deletedImage = publicId;
    deleteOptions = options;
    return { result: 'ok' };
  };

  const buffer = Buffer.from('image data');
  assert.deepEqual(await uploadProductImage(buffer), {
    secureUrl: 'https://res.cloudinary.com/shop-images/product.jpg',
    publicId: 'ecommerce/products/product',
  });
  assert.deepEqual(uploadOptions, {
    folder: 'ecommerce/products',
    resource_type: 'image',
  });
  assert.equal(uploadBuffer, buffer);

  await deleteProductImage('ecommerce/products/old-product');
  assert.equal(deletedImage, 'ecommerce/products/old-product');
  assert.deepEqual(deleteOptions, {
    invalidate: true,
    resource_type: 'image',
  });
});
