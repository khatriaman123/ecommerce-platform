import 'dotenv/config';
import { connectDB } from './config/db.js';
import app from './app.js';

const port = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();
    app.listen(port, () => {
      console.log(`Backend listening on port ${port}`);
    });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error(
      `MongoDB connection failed (${errorName}); the backend was not started.`,
    );
    process.exit(1);
  }
}

startServer();
