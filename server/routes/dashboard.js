const express = require('express');
const { getStorage } = require('../storage');
const { buildDashboardSummary } = require('../utils/metrics');

const router = express.Router();

// GET /api/dashboard/summary — strictly scoped to logged-in user's email
router.get('/summary', async (req, res, next) => {
  try {
    const ownerEmail = req.user.email;
    const storage = getStorage();
    const [companies, projects, tasks, expenses] = await Promise.all([
      storage.listCompanies(ownerEmail),
      storage.listProjects(ownerEmail),
      storage.listTasks(ownerEmail),
      storage.listExpenses(ownerEmail)
    ]);

    const summary = buildDashboardSummary(projects, tasks, expenses, companies);
    res.json({
      ...summary,
      ownerEmail,
      storageMode: storage.mode,
      generatedAt: new Date().toISOString()
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
