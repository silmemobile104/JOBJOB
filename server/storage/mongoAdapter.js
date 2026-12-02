const dns = require('dns');
const mongoose = require('mongoose');
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Expense = require('../models/Expense');
const { generateSeedData } = require('./seedData');

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

/**
 * Ensures SRV DNS lookups succeed on Windows when Node's c-ares resolver defaults to loopback (127.0.0.1).
 */
function ensureSrvDnsServers() {
  const servers = dns.getServers();
  const onlyLoopback =
    servers.length === 0 || servers.every((s) => s === '127.0.0.1' || s === '::1');
  if (onlyLoopback) {
    dns.setServers(['1.1.1.1', '8.8.8.8']);
  }
}

/**
 * MongoDB + Mongoose storage adapter with strict per-email data isolation (ownerEmail).
 */
class MongoAdapter {
  constructor(uri) {
    this.uri = uri;
    this.mode = 'mongodb';
    this.dbName = '';
  }

  async init() {
    if (mongoose.connection.readyState === 1) {
      this.dbName = mongoose.connection.name;
      return;
    }

    if (this.uri.startsWith('mongodb+srv://')) {
      ensureSrvDnsServers();
    }

    const connectOptions = {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10
    };

    try {
      await mongoose.connect(this.uri, connectOptions);
    } catch (err) {
      if (
        this.uri.startsWith('mongodb+srv://') &&
        /querySrv\s+(ECONNREFUSED|ETIMEOUT|ENOTFOUND)/i.test(err.message || '')
      ) {
        dns.setServers(['1.1.1.1', '8.8.8.8']);
        await mongoose.connect(this.uri, connectOptions);
      } else {
        throw err;
      }
    }

    this.dbName = mongoose.connection.name;
  }

  // ---- Users ----
  async upsertUser({ email, googleId = '', name = '', picture = '' }) {
    const owner = normalizeEmail(email);
    const doc = await User.findOneAndUpdate(
      { email: owner },
      {
        $set: {
          email: owner,
          name: name || owner.split('@')[0],
          picture: picture || '',
          lastLoginAt: new Date(),
          ...(googleId ? { googleId } : {})
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return doc.toJSON();
  }

  async getUserByEmail(email) {
    const owner = normalizeEmail(email);
    if (!owner) return null;
    const doc = await User.findOne({ email: owner });
    return doc ? doc.toJSON() : null;
  }

  // ---- Scoped Demo Seeding ----
  async seed({ force = false, ownerEmail } = {}) {
    const owner = normalizeEmail(ownerEmail);
    if (!owner) {
      throw new Error('กรุณาระบุอีเมลสำหรับสร้างข้อมูลตัวอย่าง');
    }

    const existing = await Project.countDocuments({ ownerEmail: owner });
    if (!force && existing > 0) {
      return {
        seeded: false,
        counts: {
          projects: existing,
          tasks: await Task.countDocuments({ ownerEmail: owner }),
          expenses: await Expense.countDocuments({ ownerEmail: owner })
        }
      };
    }

    if (force) {
      await Promise.all([
        Expense.deleteMany({ ownerEmail: owner }),
        Task.deleteMany({ ownerEmail: owner }),
        Project.deleteMany({ ownerEmail: owner })
      ]);
    }

    const seed = generateSeedData(owner);
    const idMap = new Map();

    for (const p of seed.projects) {
      const created = await Project.create({
        ownerEmail: owner,
        name: p.name,
        description: p.description,
        category: p.category,
        status: p.status,
        budget: p.budget,
        deadline: p.deadline ? new Date(p.deadline) : null,
        createdAt: new Date(p.createdAt),
        updatedAt: new Date(p.updatedAt)
      });
      idMap.set(p.id, created._id);
    }

    const taskDocs = seed.tasks.map((t) => ({
      ownerEmail: owner,
      projectId: idMap.get(t.projectId),
      title: t.title,
      status: t.status,
      priority: t.priority,
      note: t.note,
      dueDate: t.dueDate ? new Date(t.dueDate) : null,
      createdAt: new Date(t.createdAt),
      updatedAt: new Date(t.updatedAt)
    }));
    await Task.insertMany(taskDocs);

    const expenseDocs = seed.expenses.map((e) => ({
      ownerEmail: owner,
      projectId: idMap.get(e.projectId),
      title: e.title,
      category: e.category,
      amount: e.amount,
      date: e.date ? new Date(e.date) : new Date(),
      note: e.note,
      receiptUrl: e.receiptUrl,
      createdAt: new Date(e.createdAt)
    }));
    await Expense.insertMany(expenseDocs);

    return {
      seeded: true,
      counts: {
        projects: seed.projects.length,
        tasks: taskDocs.length,
        expenses: expenseDocs.length
      }
    };
  }

  async _touchProject(projectId, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!isValidObjectId(projectId) || !owner) return;
    await Project.findOneAndUpdate(
      { _id: projectId, ownerEmail: owner },
      { updatedAt: new Date() }
    );
  }

  // ---- Projects (Strictly scoped by ownerEmail) ----
  async listProjects(ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!owner) return [];
    const docs = await Project.find({ ownerEmail: owner }).sort({ updatedAt: -1 });
    return docs.map((d) => d.toJSON());
  }

  async getProjectById(id, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!isValidObjectId(id) || !owner) return null;
    const doc = await Project.findOne({ _id: id, ownerEmail: owner });
    return doc ? doc.toJSON() : null;
  }

  async createProject(payload, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    const doc = await Project.create({
      ownerEmail: owner,
      name: payload.name,
      description: payload.description || '',
      category: payload.category || 'ทั่วไป',
      status: payload.status || 'active',
      budget: Number(payload.budget),
      deadline: payload.deadline ? new Date(payload.deadline) : null
    });
    return doc.toJSON();
  }

  async updateProject(id, updates, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!isValidObjectId(id) || !owner) return null;
    const clean = { ...updates };
    delete clean.ownerEmail;
    delete clean.id;
    delete clean._id;
    if (clean.budget !== undefined) clean.budget = Number(clean.budget);
    if (clean.deadline !== undefined) {
      clean.deadline = clean.deadline ? new Date(clean.deadline) : null;
    }
    const doc = await Project.findOneAndUpdate({ _id: id, ownerEmail: owner }, clean, {
      new: true,
      runValidators: true
    });
    return doc ? doc.toJSON() : null;
  }

  async deleteProject(id, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!isValidObjectId(id) || !owner) return null;
    const doc = await Project.findOneAndDelete({ _id: id, ownerEmail: owner });
    if (!doc) return null;
    await Promise.all([
      Task.deleteMany({ projectId: id, ownerEmail: owner }),
      Expense.deleteMany({ projectId: id, ownerEmail: owner })
    ]);
    return doc.toJSON();
  }

  // ---- Tasks (Strictly scoped by ownerEmail) ----
  async listTasks(ownerEmail, projectId = null) {
    const owner = normalizeEmail(ownerEmail);
    if (!owner) return [];
    const filter = { ownerEmail: owner };
    if (projectId) {
      if (!isValidObjectId(projectId)) return [];
      filter.projectId = projectId;
    }
    const docs = await Task.find(filter).sort({ createdAt: 1 });
    return docs.map((d) => d.toJSON());
  }

  async getTaskById(id, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!isValidObjectId(id) || !owner) return null;
    const doc = await Task.findOne({ _id: id, ownerEmail: owner });
    return doc ? doc.toJSON() : null;
  }

  async createTask(payload, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!isValidObjectId(payload.projectId) || !owner) return null;
    const ownedProject = await Project.exists({ _id: payload.projectId, ownerEmail: owner });
    if (!ownedProject) return null;

    const doc = await Task.create({
      ownerEmail: owner,
      projectId: payload.projectId,
      title: payload.title,
      status: payload.status || 'in_progress',
      priority: payload.priority || 'medium',
      note: payload.note || '',
      dueDate: payload.dueDate ? new Date(payload.dueDate) : null
    });
    await this._touchProject(payload.projectId, owner);
    return doc.toJSON();
  }

  async updateTask(id, updates, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!isValidObjectId(id) || !owner) return null;
    const clean = { ...updates };
    delete clean.ownerEmail;
    delete clean.projectId;
    delete clean.id;
    delete clean._id;
    if (clean.dueDate !== undefined) {
      clean.dueDate = clean.dueDate ? new Date(clean.dueDate) : null;
    }
    const doc = await Task.findOneAndUpdate({ _id: id, ownerEmail: owner }, clean, {
      new: true,
      runValidators: true
    });
    if (!doc) return null;
    await this._touchProject(doc.projectId, owner);
    return doc.toJSON();
  }

  async deleteTask(id, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!isValidObjectId(id) || !owner) return null;
    const doc = await Task.findOneAndDelete({ _id: id, ownerEmail: owner });
    if (!doc) return null;
    await this._touchProject(doc.projectId, owner);
    return doc.toJSON();
  }

  // ---- Expenses (Strictly scoped by ownerEmail) ----
  async listExpenses(ownerEmail, projectId = null) {
    const owner = normalizeEmail(ownerEmail);
    if (!owner) return [];
    const filter = { ownerEmail: owner };
    if (projectId) {
      if (!isValidObjectId(projectId)) return [];
      filter.projectId = projectId;
    }
    const docs = await Expense.find(filter).sort({ date: -1, createdAt: -1 });
    return docs.map((d) => d.toJSON());
  }

  async getExpenseById(id, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!isValidObjectId(id) || !owner) return null;
    const doc = await Expense.findOne({ _id: id, ownerEmail: owner });
    return doc ? doc.toJSON() : null;
  }

  async createExpense(payload, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!isValidObjectId(payload.projectId) || !owner) return null;
    const ownedProject = await Project.exists({ _id: payload.projectId, ownerEmail: owner });
    if (!ownedProject) return null;

    const doc = await Expense.create({
      ownerEmail: owner,
      projectId: payload.projectId,
      title: payload.title,
      category: payload.category || 'อื่นๆ',
      amount: Number(payload.amount),
      date: payload.date ? new Date(payload.date) : new Date(),
      note: payload.note || '',
      receiptUrl: payload.receiptUrl || ''
    });
    await this._touchProject(payload.projectId, owner);
    return doc.toJSON();
  }

  async updateExpense(id, updates, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!isValidObjectId(id) || !owner) return null;
    const existing = await Expense.findOne({ _id: id, ownerEmail: owner });
    if (!existing) return null;

    const clean = { ...updates };
    delete clean.ownerEmail;
    delete clean.id;
    delete clean._id;
    if (clean.projectId) {
      if (!isValidObjectId(clean.projectId)) return null;
      const targetOwned = await Project.exists({ _id: clean.projectId, ownerEmail: owner });
      if (!targetOwned) return null;
    }
    if (clean.amount !== undefined) clean.amount = Number(clean.amount);
    if (clean.date !== undefined) {
      clean.date = clean.date ? new Date(clean.date) : new Date();
    }
    const doc = await Expense.findOneAndUpdate({ _id: id, ownerEmail: owner }, clean, {
      new: true,
      runValidators: true
    });
    await this._touchProject(existing.projectId, owner);
    if (clean.projectId && String(clean.projectId) !== String(existing.projectId)) {
      await this._touchProject(clean.projectId, owner);
    }
    return doc ? doc.toJSON() : null;
  }

  async deleteExpense(id, ownerEmail) {
    const owner = normalizeEmail(ownerEmail);
    if (!isValidObjectId(id) || !owner) return null;
    const doc = await Expense.findOneAndDelete({ _id: id, ownerEmail: owner });
    if (!doc) return null;
    await this._touchProject(doc.projectId, owner);
    return doc.toJSON();
  }
}

module.exports = MongoAdapter;
