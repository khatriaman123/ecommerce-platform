import 'dotenv/config';
import { connectDB } from './config/db.js';
import { validateEnvironment } from './config/environment.js';
import app from './app.js';

async function startServer() {
  let configuration;
  try {
    configuration = validateEnvironment();
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : 'Deployment configuration is invalid.';
    console.error(`Backend configuration validation failed: ${message}`);
    process.exit(1);
    return;
  }

  try {
    await connectDB();
    app.listen(configuration.port, '0.0.0.0', () => {
      console.log(`Backend listening on port ${configuration.port}`);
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
