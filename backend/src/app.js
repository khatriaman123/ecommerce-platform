import cors from 'cors';
import express from 'express';
import healthRoutes from './routes/health.routes.js';

const app = express();

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
}));
app.use(express.json());
app.use('/api', healthRoutes);

export default app;
