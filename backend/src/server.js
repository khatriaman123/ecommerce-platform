import 'dotenv/config';
import { connectDB } from './config/db.js';
import { getJwtConfig } from './config/jwt.js';
import app from './app.js';

const port = process.env.PORT || 5000;

async function startServer() {
  try {
    getJwtConfig();
    await connectDB();
    app.listen(port, () => {
      console.log(`Backend listening on port ${port}`);
    });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error(
      `Backend startup failed (${errorName}); the server was not started.`,
    );
    process.exit(1);
  }
}

startServer();
