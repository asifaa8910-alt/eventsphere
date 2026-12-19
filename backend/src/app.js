import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

import authRoutes from './routes/auth.routes.js';
import eventRoutes from './routes/events.routes.js';
import applicationRoutes from './routes/applications.routes.js';
import matchingRoutes from './routes/matching.routes.js';
import operationRoutes from './routes/operations.routes.js';
import dutyRoutes from './routes/duty.routes.js';
import aiRoutes from './routes/ai.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import volunteerRoutes from './routes/volunteer.routes.js';
import departmentRoutes from './routes/departments.routes.js';
import meetingsRoutes from './routes/meetings.routes.js';
import governanceRoutes from './routes/governance.routes.js';
import adminRoutes from './routes/admin.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(o => o.trim())
  : '*';
app.use(cors({ origin: allowedOrigins, credentials: allowedOrigins !== '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend static build with immutable caching for hashed assets
const publicDir = path.join(__dirname, '../../frontend/dist');
app.use('/assets', express.static(path.join(publicDir, 'assets'), { maxAge: '1y', immutable: true }));
app.use(express.static(publicDir, { setHeaders: (res, filePath) => {
  if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
}}));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'EventSphere Backend API',
    university: 'Lovely Professional University (LPU)',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Mount API routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/events', eventRoutes);
app.use('/api/v1', applicationRoutes);
app.use('/api/v1', matchingRoutes);
app.use('/api/v1/operations', operationRoutes);
app.use('/api/v1/duty', dutyRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/volunteer', volunteerRoutes);
app.use('/api/v1/departments', departmentRoutes);
app.use('/api/v1/meetings', meetingsRoutes);
app.use('/api/v1/governance', governanceRoutes);
app.use('/api/v1/admin', adminRoutes);

// Catch-all route to serve SPA frontend for client-side routing
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ success: false, error: { message: `Route not found: ${req.path}` } });
  }
  const indexPath = path.join(publicDir, 'index.html');
  res.sendFile(indexPath, err => {
    if (err) next();
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected error occurred'
    }
  });
});

export default app;

