import mongoose from 'mongoose';

mongoose.connection.on('error', (error) => {
  const errorName = error instanceof Error ? error.name : 'UnknownError';
  console.error(`MongoDB connection error (${errorName}).`);
});

mongoose.connection.on('disconnected', () => {
  console.error('MongoDB disconnected.');
});

export async function connectDB() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI is not configured.');
  }

  await mongoose.connect(mongoUri);
  console.log('MongoDB connected successfully.');
}

export async function pingDatabase() {
  const database = mongoose.connection.db;

  if (mongoose.connection.readyState !== 1 || !database) {
    return false;
  }

  await database.admin().ping();
  return true;
}
