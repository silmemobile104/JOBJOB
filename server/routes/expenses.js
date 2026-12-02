const express = require('express');
const { getStorage } = require('../storage');
const { EXPENSE_CATEGORIES } = require('../config/env');
const { receiptUpload, resolveReceiptUrl } = require('../middleware/upload');
const { enrichProject } = require('../utils/metrics');

const router = express.Router();

function validateExpensePayload(body, isPartial = false) {
  const errors = [];
  const data = {};

  if (!isPartial || body.projectId !== undefined) {
    const projectId = String(body.projectId || '').trim();
    if (!projectId) errors.push('กรุณาเลือกโปรเจกต์');
    else data.projectId = projectId;
  }

  if (!isPartial || body.title !== undefined) {
    const title = String(body.title || '').trim();
    if (!title) errors.push('กรุณาระบุรายการค่าใช้จ่าย');
    else data.title = title;
  }

  if (!isPartial || body.category !== undefined) {
    const category = String(body.category || 'อื่นๆ').trim();
    if (!EXPENSE_CATEGORIES.includes(category)) {
      errors.push('หมวดหมู่ค่าใช้จ่ายไม่ถูกต้อง');
    } else {
      data.category = category;
    }
  }

  if (!isPartial || body.amount !== undefined) {
    const amount = Number(body.amount);
    if (Number.isNaN(amount) || amount <= 0) {
      errors.push('จำนวนเงินต้องมากกว่า 0 บาท');
    } else {
      data.amount = Math.round(amount * 100) / 100;
    }
  }

  if (body.date !== undefined) {
    if (!body.date) {
      data.date = new Date().toISOString().slice(0, 10);
    } else {
      const parsed = new Date(body.date);
      if (Number.isNaN(parsed.getTime())) {
        errors.push('รูปแบบวันที่ไม่ถูกต้อง');
      } else {
        data.date = String(body.date).slice(0, 10);
      }
    }
  } else if (!isPartial) {
    data.date = new Date().toISOString().slice(0, 10);
  }

  if (body.note !== undefined) {
    data.note = String(body.note || '').trim();
  }

  return { errors, data };
}

async function getUpdatedProjectSnapshot(storage, projectId, ownerEmail) {
  const project = await storage.getProjectById(projectId, ownerEmail);
  if (!project) return null;
  const [tasks, expenses] = await Promise.all([
    storage.listTasks(ownerEmail, projectId),
    storage.listExpenses(ownerEmail, projectId)
  ]);
  return enrichProject(project, tasks, expenses);
}

function optionalReceiptUpload(req, res, next) {
  if (req.is('multipart/form-data')) {
    return receiptUpload.single('receipt')(req, res, next);
  }
  return next();
}

// GET /api/expenses — scoped strictly to current email
router.get('/', async (req, res, next) => {
  try {
    const ownerEmail = req.user.email;
    const storage = getStorage();
    let expenses = await storage.listExpenses(ownerEmail, req.query.projectId || null);
    if (req.query.category) {
      expenses = expenses.filter((e) => e.category === req.query.category);
    }
    expenses.sort(
      (a, b) =>
        new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime()
    );
    res.json({ expenses });
  } catch (err) {
    next(err);
  }
});

// POST /api/expenses — creates expense strictly under a project owned by current email
router.post('/', optionalReceiptUpload, async (req, res, next) => {
  try {
    const { errors, data } = validateExpensePayload(req.body, false);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0] });
    }

    const receiptUrl = await resolveReceiptUrl(req);
    if (receiptUrl !== undefined) {
      data.receiptUrl = receiptUrl;
    }

    const ownerEmail = req.user.email;
    const storage = getStorage();
    const project = await storage.getProjectById(data.projectId, ownerEmail);
    if (!project) {
      return res.status(404).json({ error: 'ไม่พบโปรเจกต์ที่เลือก หรือคุณไม่มีสิทธิ์เข้าถึง' });
    }

    const created = await storage.createExpense(data, ownerEmail);
    const updatedProject = await getUpdatedProjectSnapshot(storage, data.projectId, ownerEmail);
    res.status(201).json({ expense: created, project: updatedProject });
  } catch (err) {
    next(err);
  }
});

// PUT & PATCH /api/expenses/:id — updates only if owned by current email
async function handleUpdateExpense(req, res, next) {
  try {
    const { errors, data } = validateExpensePayload(req.body, true);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0] });
    }

    const receiptUrl = await resolveReceiptUrl(req);
    if (receiptUrl !== undefined) {
      data.receiptUrl = receiptUrl;
    }

    const ownerEmail = req.user.email;
    const storage = getStorage();
    if (data.projectId) {
      const targetProject = await storage.getProjectById(data.projectId, ownerEmail);
      if (!targetProject) {
        return res.status(404).json({ error: 'ไม่พบโปรเจกต์ที่เลือก หรือคุณไม่มีสิทธิ์เข้าถึง' });
      }
    }

    const updated = await storage.updateExpense(req.params.id, data, ownerEmail);
    if (!updated) {
      return res.status(404).json({ error: 'ไม่พบรายการค่าใช้จ่ายที่ต้องการแก้ไข' });
    }

    const updatedProject = await getUpdatedProjectSnapshot(storage, updated.projectId, ownerEmail);
    res.json({ expense: updated, project: updatedProject });
  } catch (err) {
    next(err);
  }
}

router.put('/:id', optionalReceiptUpload, handleUpdateExpense);
router.patch('/:id', optionalReceiptUpload, handleUpdateExpense);

// DELETE /api/expenses/:id — deletes only if owned by current email
router.delete('/:id', async (req, res, next) => {
  try {
    const ownerEmail = req.user.email;
    const storage = getStorage();
    const deleted = await storage.deleteExpense(req.params.id, ownerEmail);
    if (!deleted) {
      return res.status(404).json({ error: 'ไม่พบรายการค่าใช้จ่ายที่ต้องการลบ' });
    }
    const updatedProject = await getUpdatedProjectSnapshot(storage, deleted.projectId, ownerEmail);
    res.json({ deleted: true, id: deleted.id, project: updatedProject });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
