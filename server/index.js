const path = require('path');
const express = require('express');
const cors = require('cors');
const { PORT, PUBLIC_DIR, UPLOAD_DIR, ROOT_DIR, IS_VERCEL } = require('./config/env');
const { initStorage, getStorage } = require('./storage');
const { attachSessionUser, requireAuth } = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const companyRoutes = require('./routes/companies');
const projectRoutes = require('./routes/projects');
const taskRoutes = require('./routes/tasks');
const expenseRoutes = require('./routes/expenses');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Attach verified user session from signed HttpOnly cookie
  app.use(attachSessionUser);

  // Local vendor assets so Chart.js and Lucide icons load reliably even offline
  app.get('/vendor/chart.umd.js', (_req, res) => {
    res.sendFile(path.join(ROOT_DIR, 'node_modules', 'chart.js', 'dist', 'chart.umd.js'));
  });
  app.get('/vendor/lucide.min.js', (_req, res) => {
    res.sendFile(path.join(ROOT_DIR, 'node_modules', 'lucide', 'dist', 'umd', 'lucide.min.js'));
  });

  // Uploaded receipts (protected by authenticated session; local disk only)
  if (!IS_VERCEL) {
    app.use('/uploads', requireAuth, express.static(UPLOAD_DIR));
  }

  // Public health check
  app.get('/api/health', (_req, res) => {
    const storage = getStorage();
    res.json({
      status: 'ok',
      app: 'JOBJOB',
      storageMode: storage.mode,
      database: storage.dbName || 'data/db.json',
      timestamp: new Date().toISOString()
    });
  });

  // Authentication routes (Google OAuth 2.0, GIS token verify, dev email switcher, logout, /api/auth/me)
  app.use(authRoutes);

  // Protected Multi-Tenant REST API routes (strictly scoped by req.user.email)
  app.use('/api/dashboard', requireAuth, dashboardRoutes);
  app.use('/api/companies', requireAuth, companyRoutes);
  app.use('/api/projects', requireAuth, projectRoutes);
  app.use('/api/tasks', requireAuth, taskRoutes);
  app.use('/api/expenses', requireAuth, expenseRoutes);

  // API 404 handler
  app.use('/api', notFoundHandler);

  // Static frontend assets
  app.use(express.static(PUBLIC_DIR));

  // SPA fallback
  app.get('*', (_req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  app.use(errorHandler);
  return app;
}

async function startServer(port = PORT) {
  await initStorage();
  const app = createApp();

  return new Promise((resolve) => {
    const server = app.listen(port, () => {
      console.log(`[JOBJOB] Command Center is running at http://localhost:${port}`);
      resolve(server);
    });
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[JOBJOB] Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
