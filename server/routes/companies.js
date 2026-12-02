const express = require('express');
const { getStorage } = require('../storage');
const { buildDashboardSummary } = require('../utils/metrics');

const router = express.Router();

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function validateCompanyPayload(body, isPartial = false) {
  const errors = [];
  const data = {};

  if (!isPartial || body.name !== undefined) {
    const name = String(body.name || '').trim();
    if (!name) errors.push('กรุณาระบุชื่อบริษัท');
    else if (name.length > 140) errors.push('ชื่อบริษัทต้องไม่เกิน 140 ตัวอักษร');
    else data.name = name;
  }

  if (body.color !== undefined) {
    const color = String(body.color || '').trim();
    if (color && !HEX_COLOR_RE.test(color)) {
      errors.push('รูปแบบสีประจำบริษัทไม่ถูกต้อง');
    } else {
      data.color = color || '#4F46E5';
    }
  } else if (!isPartial) {
    data.color = '#4F46E5';
  }

  if (body.note !== undefined) {
    data.note = String(body.note || '').trim().slice(0, 500);
  }

  return { errors, data };
}

// GET /api/companies — list all companies for logged-in email with live project & budget metrics
router.get('/', async (req, res, next) => {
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
      companies: summary.companies,
      unassignedProjectsCount: summary.unassignedProjectsCount
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/companies — create a new company for logged-in email
router.post('/', async (req, res, next) => {
  try {
    const { errors, data } = validateCompanyPayload(req.body, false);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0] });
    }

    const storage = getStorage();
    const created = await storage.createCompany(data, req.user.email);
    res.status(201).json({
      company: {
        ...created,
        metrics: {
          projectCount: 0,
          activeProjectsCount: 0,
          blockedTasksCount: 0,
          totalBudget: 0,
          totalSpent: 0,
          budgetPercent: 0,
          budgetStatus: 'normal'
        }
      }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH & PUT /api/companies/:id — update company owned by logged-in email
async function handleUpdateCompany(req, res, next) {
  try {
    const { errors, data } = validateCompanyPayload(req.body, true);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0] });
    }

    const storage = getStorage();
    const updated = await storage.updateCompany(req.params.id, data, req.user.email);
    if (!updated) {
      return res.status(404).json({ error: 'ไม่พบบริษัทที่ต้องการแก้ไข' });
    }
    res.json({ company: updated });
  } catch (err) {
    next(err);
  }
}

router.patch('/:id', handleUpdateCompany);
router.put('/:id', handleUpdateCompany);

// DELETE /api/companies/:id — deletes company & safely detaches its projects to unassigned
router.delete('/:id', async (req, res, next) => {
  try {
    const storage = getStorage();
    const deleted = await storage.deleteCompany(req.params.id, req.user.email);
    if (!deleted) {
      return res.status(404).json({ error: 'ไม่พบบริษัทที่ต้องการลบ' });
    }
    res.json({ deleted: true, id: deleted.id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
