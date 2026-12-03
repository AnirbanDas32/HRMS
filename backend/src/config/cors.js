import cors from 'cors';
import { environment } from './environment.js';

export const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin || environment.frontendOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(null, false);
  },
  credentials: true,
});
