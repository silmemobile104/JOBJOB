const express = require('express');
const { getStorage } = require('../storage');
const { PROJECT_STATUSES } = require('../config/env');
const { enrichProject } = require('../utils/metrics');

const router = express.Router();

function validateProjectPayload(body, isPartial = false) {
  const errors = [];
  const data = {};

  if (!isPartial || body.name !== undefined) {
    const name = String(body.name || '').trim();
    if (!name) errors.push('กรุณาระบุชื่อโปรเจกต์');
    else data.name = name;
  }

  if (body.companyId !== undefined) {
    const cid = body.companyId === null ? '' : String(body.companyId).trim();
    data.companyId = cid || null;
  }

  if (body.description !== undefined) {
    data.description = String(body.description || '').trim();
  }

  if (body.category !== undefined) {
    data.category = String(body.category || '').trim() || 'ทั่วไป';
  }

  if (!isPartial || body.status !== undefined) {
    const status = body.status || 'active';
    if (!PROJECT_STATUSES.includes(status)) {
      errors.push('สถานะโปรเจกต์ไม่ถูกต้อง');
    } else {
      data.status = status;
    }
  }

  if (!isPartial || body.budget !== undefined) {
    const budget = Number(body.budget);
    if (Number.isNaN(budget) || budget < 0) {
      errors.push('งบประมาณต้องเป็นตัวเลขที่ไม่ติดลบ');
    } else {
      data.budget = budget;
    }
  }

  if (body.deadline !== undefined) {
    if (body.deadline === '' || body.deadline === null) {
      data.deadline = null;
    } else {
      const parsed = new Date(body.deadline);
      if (Number.isNaN(parsed.getTime())) {
        errors.push('รูปแบบวันที่เดดไลน์ไม่ถูกต้อง');
      } else {
        data.deadline = String(body.deadline).slice(0, 10);
      }
    }
  }

  return { errors, data };
}

// GET /api/projects — lists only projects owned by logged-in email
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

    const companyMap = new Map(companies.map((c) => [c.id, c]));
    let result = projects.map((p) => enrichProject(p, tasks, expenses, new Date(), companyMap));

    if (req.query.companyId && req.query.companyId !== 'all') {
      if (req.query.companyId === 'unassigned') {
        result = result.filter((p) => !p.companyId);
      } else {
        result = result.filter((p) => p.companyId === req.query.companyId);
      }
    }

    if (req.query.status && req.query.status !== 'all') {
      const filterStatus = req.query.status;
      if (filterStatus === 'blocked') {
        result = result.filter((p) => p.status === 'blocked' || p.metrics.blockedTasks > 0);
      } else {
        result = result.filter((p) => p.status === filterStatus);
      }
    }

    if (req.query.search) {
      const q = String(req.query.search).trim().toLowerCase();
      result = result.filter((p) => {
        const matchProject =
          p.name.toLowerCase().includes(q) ||
          (p.companyName || '').toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q);
        if (matchProject) return true;
        return expenses.some(
          (e) =>
            e.projectId === p.id &&
            ((e.title || '').toLowerCase().includes(q) || (e.category || '').toLowerCase().includes(q))
        );
      });
    }

    res.json({ projects: result });
  } catch (err) {
    next(err);
  }
});

// GET /api/projects/:id — returns enriched project + full tasks & expenses if owned by current email
router.get('/:id', async (req, res, next) => {
  try {
    const ownerEmail = req.user.email;
    const storage = getStorage();
    const [project, tasks, expenses, companies] = await Promise.all([
      storage.getProjectById(req.params.id, ownerEmail),
      storage.listTasks(ownerEmail, req.params.id),
      storage.listExpenses(ownerEmail, req.params.id),
      storage.listCompanies(ownerEmail)
    ]);
    if (!project) {
      return res.status(404).json({ error: 'ไม่พบโปรเจกต์ที่ต้องการ หรือคุณไม่มีสิทธิ์เข้าถึง' });
    }

    const companyMap = new Map(companies.map((c) => [c.id, c]));
    const sortedExpenses = [...expenses].sort(
      (a, b) =>
        new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime()
    );

    res.json({
      project: enrichProject(project, tasks, expenses, new Date(), companyMap),
      tasks,
      expenses: sortedExpenses
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects — creates a project owned by current email
router.post('/', async (req, res, next) => {
  try {
    const { errors, data } = validateProjectPayload(req.body, false);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0] });
    }

    const ownerEmail = req.user.email;
    const storage = getStorage();
    const created = await storage.createProject(data, ownerEmail);
    const company = created.companyId ? await storage.getCompanyById(created.companyId, ownerEmail) : null;
    const companyMap = company ? new Map([[company.id, company]]) : null;

    res.status(201).json({
      project: enrichProject(created, [], [], new Date(), companyMap)
    });
  } catch (err) {
    next(err);
  }
});

// PUT & PATCH /api/projects/:id — updates only if owned by current email
async function handleUpdateProject(req, res, next) {
  try {
    const { errors, data } = validateProjectPayload(req.body, true);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0] });
    }

    const ownerEmail = req.user.email;
    const storage = getStorage();
    const updated = await storage.updateProject(req.params.id, data, ownerEmail);
    if (!updated) {
      return res.status(404).json({ error: 'ไม่พบโปรเจกต์ที่ต้องการแก้ไข' });
    }

    const [tasks, expenses, company] = await Promise.all([
      storage.listTasks(ownerEmail, updated.id),
      storage.listExpenses(ownerEmail, updated.id),
      updated.companyId ? storage.getCompanyById(updated.companyId, ownerEmail) : Promise.resolve(null)
    ]);
    const companyMap = company ? new Map([[company.id, company]]) : null;

    res.json({
      project: enrichProject(updated, tasks, expenses, new Date(), companyMap)
    });
  } catch (err) {
    next(err);
  }
}

router.put('/:id', handleUpdateProject);
router.patch('/:id', handleUpdateProject);

// DELETE /api/projects/:id — deletes project + cascaded tasks/expenses if owned by current email
router.delete('/:id', async (req, res, next) => {
  try {
    const ownerEmail = req.user.email;
    const storage = getStorage();
    const deleted = await storage.deleteProject(req.params.id, ownerEmail);
    if (!deleted) {
      return res.status(404).json({ error: 'ไม่พบโปรเจกต์ที่ต้องการลบ' });
    }
    res.json({ deleted: true, id: deleted.id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
