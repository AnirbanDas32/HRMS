import mongoose from 'mongoose';
import { environment } from './environment.js';

export async function connectDatabase() {
  await mongoose.connect(environment.mongodbUri, {
    dbName: environment.mongodbDatabase,
    serverSelectionTimeoutMS: environment.mongodbServerSelectionTimeoutMs,
  });

  console.info('MongoDB connected');
}
