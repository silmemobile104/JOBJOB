const express = require('express');
const { getStorage } = require('../storage');
const { TASK_STATUSES, TASK_PRIORITIES } = require('../config/env');
const { enrichProject } = require('../utils/metrics');

const router = express.Router();

function validateTaskPayload(body, isPartial = false) {
  const errors = [];
  const data = {};

  if (!isPartial) {
    const projectId = String(body.projectId || '').trim();
    if (!projectId) errors.push('กรุณาระบุโปรเจกต์');
    else data.projectId = projectId;
  }

  if (!isPartial || body.title !== undefined) {
    const title = String(body.title || '').trim();
    if (!title) errors.push('กรุณาระบุชื่องาน');
    else data.title = title;
  }

  if (body.status !== undefined) {
    if (!TASK_STATUSES.includes(body.status)) {
      errors.push('สถานะงานไม่ถูกต้อง');
    } else {
      data.status = body.status;
    }
  } else if (!isPartial) {
    data.status = 'in_progress';
  }

  if (body.priority !== undefined) {
    if (!TASK_PRIORITIES.includes(body.priority)) {
      errors.push('ระดับความสำคัญไม่ถูกต้อง');
    } else {
      data.priority = body.priority;
    }
  } else if (!isPartial) {
    data.priority = 'medium';
  }

  if (body.note !== undefined) {
    data.note = String(body.note || '').trim();
  }

  if (body.dueDate !== undefined) {
    if (body.dueDate === '' || body.dueDate === null) {
      data.dueDate = null;
    } else {
      const parsed = new Date(body.dueDate);
      if (Number.isNaN(parsed.getTime())) {
        errors.push('รูปแบบวันครบกำหนดไม่ถูกต้อง');
      } else {
        data.dueDate = String(body.dueDate).slice(0, 10);
      }
    }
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

// GET /api/tasks — scoped strictly to current email
router.get('/', async (req, res, next) => {
  try {
    const ownerEmail = req.user.email;
    const storage = getStorage();
    let tasks = await storage.listTasks(ownerEmail, req.query.projectId || null);
    if (req.query.status) {
      tasks = tasks.filter((t) => t.status === req.query.status);
    }
    res.json({ tasks });
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks — only allows creating task under a project owned by current email
router.post('/', async (req, res, next) => {
  try {
    const { errors, data } = validateTaskPayload(req.body, false);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0] });
    }

    const ownerEmail = req.user.email;
    const storage = getStorage();
    const project = await storage.getProjectById(data.projectId, ownerEmail);
    if (!project) {
      return res.status(404).json({ error: 'ไม่พบโปรเจกต์ที่ระบุ หรือคุณไม่มีสิทธิ์เข้าถึง' });
    }

    const created = await storage.createTask(data, ownerEmail);
    const updatedProject = await getUpdatedProjectSnapshot(storage, data.projectId, ownerEmail);
    res.status(201).json({ task: created, project: updatedProject });
  } catch (err) {
    next(err);
  }
});

// PUT & PATCH /api/tasks/:id — only allows updating task owned by current email
async function handleUpdateTask(req, res, next) {
  try {
    const { errors, data } = validateTaskPayload(req.body, true);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0] });
    }

    const ownerEmail = req.user.email;
    const storage = getStorage();
    const updated = await storage.updateTask(req.params.id, data, ownerEmail);
    if (!updated) {
      return res.status(404).json({ error: 'ไม่พบรายการงานที่ต้องการแก้ไข' });
    }

    const updatedProject = await getUpdatedProjectSnapshot(storage, updated.projectId, ownerEmail);
    res.json({ task: updated, project: updatedProject });
  } catch (err) {
    next(err);
  }
}

router.put('/:id', handleUpdateTask);
router.patch('/:id', handleUpdateTask);

// DELETE /api/tasks/:id — only allows deleting task owned by current email
router.delete('/:id', async (req, res, next) => {
  try {
    const ownerEmail = req.user.email;
    const storage = getStorage();
    const deleted = await storage.deleteTask(req.params.id, ownerEmail);
    if (!deleted) {
      return res.status(404).json({ error: 'ไม่พบรายการงานที่ต้องการลบ' });
    }
    const updatedProject = await getUpdatedProjectSnapshot(storage, deleted.projectId, ownerEmail);
    res.json({ deleted: true, id: deleted.id, project: updatedProject });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
