const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { generateSeedData } = require('./seedData');

function createId(prefix) {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

/**
 * Local JSON file storage adapter (data/db.json) with strict per-email isolation (ownerEmail).
 */
class JsonAdapter {
  constructor(filePath) {
    this.filePath = filePath;
    this.mode = 'json';
    this.data = { users: [], projects: [], tasks: [], expenses: [] };
  }

  async init() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (!fs.existsSync(this.filePath)) {
      this.data = { users: [], projects: [], tasks: [], expenses: [] };
      this._persist();
      return;
    }

    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      this.data = {
        users: Array.isArray(parsed?.users) ? parsed.users : [],
        projects: Array.isArray(parsed?.projects) ? parsed.projects : [],
        tasks: Array.isArray(parsed?.tasks) ? parsed.tasks : [],
        expenses: Array.isArray(parsed?.expenses) ? parsed.expenses : []
      };
    } catch {
      this.data = { users: [], projects: [], tasks: [], expenses: [] };
      this._persist();
    }
  }

  _persist() {
    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tempPath, this.filePath);
  }

  _touchProject(projectId, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const project = this.data.projects.find(
      (p) => p.id === projectId && normalizeEmail(p.ownerEmail) === owner
    );
    if (project) {
      project.updatedAt = new Date().toISOString();
    }
  }

  // ---- Users ----
  async upsertUser({ email, googleId = '', name = '', picture = '' }) {
    const owner = normalizeEmail(email);
    const now = new Date().toISOString();
    const index = this.data.users.findIndex((u) => normalizeEmail(u.email) === owner);

    if (index >= 0) {
      const updated = {
        ...this.data.users[index],
        email: owner,
        googleId: googleId || this.data.users[index].googleId || '',
        name: name || this.data.users[index].name || owner.split('@')[0],
        picture: picture !== undefined ? picture : this.data.users[index].picture || '',
        lastLoginAt: now,
        updatedAt: now
      };
      this.data.users[index] = updated;
      this._persist();
      return { ...updated };
    }

    const created = {
      id: createId('usr'),
      email: owner,
      googleId: googleId || '',
      name: name || owner.split('@')[0],
      picture: picture || '',
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now
    };
    this.data.users.push(created);
    this._persist();
    return { ...created };
  }

  async getUserByEmail(email) {
    const owner = normalizeEmail(email);
    const found = this.data.users.find((u) => normalizeEmail(u.email) === owner);
    return found ? { ...found } : null;
  }

  // ---- Scoped Demo Seeding ----
  async seed({ force = false, ownerEmail } = {}) {
    const owner = normalizeEmail(ownerEmail);
    if (!owner) {
      throw new Error('กรุณาระบุอีเมลสำหรับสร้างข้อมูลตัวอย่าง');
    }

    const existingProjects = this.data.projects.filter(
      (p) => normalizeEmail(p.ownerEmail) === owner
    );
    if (!force && existingProjects.length > 0) {
      return {
        seeded: false,
        counts: {
          projects: existingProjects.length,
          tasks: this.data.tasks.filter((t) => normalizeEmail(t.ownerEmail) === owner).length,
          expenses: this.data.expenses.filter((e) => normalizeEmail(e.ownerEmail) === owner).length
        }
      };
    }

    if (force) {
      this.data.projects = this.data.projects.filter((p) => normalizeEmail(p.ownerEmail) !== owner);
      this.data.tasks = this.data.tasks.filter((t) => normalizeEmail(t.ownerEmail) !== owner);
      this.data.expenses = this.data.expenses.filter((e) => normalizeEmail(e.ownerEmail) !== owner);
    }

    const seed = generateSeedData(owner);
    this.data.projects.push(...seed.projects);
    this.data.tasks.push(...seed.tasks);
    this.data.expenses.push(...seed.expenses);
    this._persist();

    return {
      seeded: true,
      counts: {
        projects: seed.projects.length,
        tasks: seed.tasks.length,
        expenses: seed.expenses.length
      }
    };
  }

  // ---- Projects ----
  async listProjects(ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!owner) return [];
    return this.data.projects
      .filter((p) => normalizeEmail(p.ownerEmail) === owner)
      .map((p) => ({ ...p }));
  }

  async getProjectById(id, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!owner) return null;
    const found = this.data.projects.find(
      (p) => p.id === id && normalizeEmail(p.ownerEmail) === owner
    );
    return found ? { ...found } : null;
  }

  async createProject(payload, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const now = new Date().toISOString();
    const project = {
      id: createId('proj'),
      ownerEmail: owner,
      name: payload.name,
      description: payload.description || '',
      category: payload.category || 'ทั่วไป',
      status: payload.status || 'active',
      budget: Number(payload.budget),
      deadline: payload.deadline || null,
      createdAt: now,
      updatedAt: now
    };
    this.data.projects.unshift(project);
    this._persist();
    return { ...project };
  }

  async updateProject(id, updates, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const index = this.data.projects.findIndex(
      (p) => p.id === id && normalizeEmail(p.ownerEmail) === owner
    );
    if (index === -1) return null;

    const current = this.data.projects[index];
    const clean = { ...updates };
    delete clean.ownerEmail;
    delete clean.id;
    const updated = {
      ...current,
      ...clean,
      id: current.id,
      ownerEmail: current.ownerEmail,
      budget: clean.budget !== undefined ? Number(clean.budget) : current.budget,
      updatedAt: new Date().toISOString()
    };
    this.data.projects[index] = updated;
    this._persist();
    return { ...updated };
  }

  async deleteProject(id, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const index = this.data.projects.findIndex(
      (p) => p.id === id && normalizeEmail(p.ownerEmail) === owner
    );
    if (index === -1) return null;
    const [removed] = this.data.projects.splice(index, 1);
    this.data.tasks = this.data.tasks.filter(
      (t) => !(t.projectId === id && normalizeEmail(t.ownerEmail) === owner)
    );
    this.data.expenses = this.data.expenses.filter(
      (e) => !(e.projectId === id && normalizeEmail(e.ownerEmail) === owner)
    );
    this._persist();
    return removed;
  }

  // ---- Tasks ----
  async listTasks(ownerEmail, projectId = null) {
    const owner = normalizeEmail(ownerEmail);
    if (!owner) return [];
    const list = this.data.tasks.filter((t) => {
      if (normalizeEmail(t.ownerEmail) !== owner) return false;
      if (projectId && t.projectId !== projectId) return false;
      return true;
    });
    return list.map((t) => ({ ...t }));
  }

  async getTaskById(id, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const found = this.data.tasks.find(
      (t) => t.id === id && normalizeEmail(t.ownerEmail) === owner
    );
    return found ? { ...found } : null;
  }

  async createTask(payload, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const ownedProject = this.data.projects.some(
      (p) => p.id === payload.projectId && normalizeEmail(p.ownerEmail) === owner
    );
    if (!ownedProject) return null;

    const now = new Date().toISOString();
    const task = {
      id: createId('task'),
      ownerEmail: owner,
      projectId: payload.projectId,
      title: payload.title,
      status: payload.status || 'in_progress',
      priority: payload.priority || 'medium',
      note: payload.note || '',
      dueDate: payload.dueDate || null,
      createdAt: now,
      updatedAt: now
    };
    this.data.tasks.push(task);
    this._touchProject(payload.projectId, owner);
    this._persist();
    return { ...task };
  }

  async updateTask(id, updates, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const index = this.data.tasks.findIndex(
      (t) => t.id === id && normalizeEmail(t.ownerEmail) === owner
    );
    if (index === -1) return null;
    const current = this.data.tasks[index];
    const clean = { ...updates };
    delete clean.ownerEmail;
    delete clean.projectId;
    delete clean.id;
    const updated = {
      ...current,
      ...clean,
      id: current.id,
      ownerEmail: current.ownerEmail,
      projectId: current.projectId,
      updatedAt: new Date().toISOString()
    };
    this.data.tasks[index] = updated;
    this._touchProject(current.projectId, owner);
    this._persist();
    return { ...updated };
  }

  async deleteTask(id, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const index = this.data.tasks.findIndex(
      (t) => t.id === id && normalizeEmail(t.ownerEmail) === owner
    );
    if (index === -1) return null;
    const [removed] = this.data.tasks.splice(index, 1);
    this._touchProject(removed.projectId, owner);
    this._persist();
    return removed;
  }

  // ---- Expenses ----
  async listExpenses(ownerEmail, projectId = null) {
    const owner = normalizeEmail(ownerEmail);
    if (!owner) return [];
    const list = this.data.expenses.filter((e) => {
      if (normalizeEmail(e.ownerEmail) !== owner) return false;
      if (projectId && e.projectId !== projectId) return false;
      return true;
    });
    return list.map((e) => ({ ...e }));
  }

  async getExpenseById(id, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const found = this.data.expenses.find(
      (e) => e.id === id && normalizeEmail(e.ownerEmail) === owner
    );
    return found ? { ...found } : null;
  }

  async createExpense(payload, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const ownedProject = this.data.projects.some(
      (p) => p.id === payload.projectId && normalizeEmail(p.ownerEmail) === owner
    );
    if (!ownedProject) return null;

    const now = new Date().toISOString();
    const todayStr = now.slice(0, 10);
    const expense = {
      id: createId('exp'),
      ownerEmail: owner,
      projectId: payload.projectId,
      title: payload.title,
      category: payload.category || 'อื่นๆ',
      amount: Number(payload.amount),
      date: payload.date || todayStr,
      note: payload.note || '',
      receiptUrl: payload.receiptUrl || '',
      createdAt: now,
      updatedAt: now
    };
    this.data.expenses.push(expense);
    this._touchProject(payload.projectId, owner);
    this._persist();
    return { ...expense };
  }

  async updateExpense(id, updates, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const index = this.data.expenses.findIndex(
      (e) => e.id === id && normalizeEmail(e.ownerEmail) === owner
    );
    if (index === -1) return null;
    const current = this.data.expenses[index];
    const clean = { ...updates };
    delete clean.ownerEmail;
    delete clean.id;

    if (clean.projectId && clean.projectId !== current.projectId) {
      const targetOwned = this.data.projects.some(
        (p) => p.id === clean.projectId && normalizeEmail(p.ownerEmail) === owner
      );
      if (!targetOwned) return null;
    }

    const updated = {
      ...current,
      ...clean,
      id: current.id,
      ownerEmail: current.ownerEmail,
      amount: clean.amount !== undefined ? Number(clean.amount) : current.amount,
      updatedAt: new Date().toISOString()
    };
    this.data.expenses[index] = updated;
    this._touchProject(current.projectId, owner);
    if (clean.projectId && clean.projectId !== current.projectId) {
      this._touchProject(clean.projectId, owner);
    }
    this._persist();
    return { ...updated };
  }

  async deleteExpense(id, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const index = this.data.expenses.findIndex(
      (e) => e.id === id && normalizeEmail(e.ownerEmail) === owner
    );
    if (index === -1) return null;
    const [removed] = this.data.expenses.splice(index, 1);
    this._touchProject(removed.projectId, owner);
    this._persist();
    return removed;
  }
}

module.exports = JsonAdapter;
