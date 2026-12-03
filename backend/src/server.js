import app from './app.js';
import { connectDatabase } from './config/database.js';
import { environment } from './config/environment.js';
import mongoose from 'mongoose';

const server = app.listen(environment.port, () => {
  console.info(`RMCS backend listening on port ${environment.port}`);
});

server.on('error', (error) => {
  console.error('HTTP server failed to start:', error);
  process.exitCode = 1;
});

connectDatabase().catch((error) => {
  console.error('MongoDB connection failed:', error.message);
});

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  console.info(`${signal} received; shutting down`);

  server.close(async (error) => {
    if (error) {
      console.error('HTTP server shutdown failed:', error);
      process.exitCode = 1;
    }

    try {
      await mongoose.disconnect();
    } catch (disconnectError) {
      console.error('MongoDB shutdown failed:', disconnectError);
      process.exitCode = 1;
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
