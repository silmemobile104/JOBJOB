const { EXPENSE_CATEGORIES } = require('../config/env');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Computes integer day difference between target date and today (local start-of-day).
 */
function calculateDaysUntil(dateInput, now = new Date()) {
  if (!dateInput) return null;
  const target = new Date(dateInput);
  if (Number.isNaN(target.getTime())) return null;

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((startOfTarget.getTime() - startOfToday.getTime()) / MS_PER_DAY);
}

/**
 * Traffic light budget status thresholds:
 * - >= 100%: 'over' (Red)
 * - 80% to 99.99%: 'warning' (Amber)
 * - < 80%: 'normal' (Green/Indigo)
 */
function getBudgetStatus(budgetPercent) {
  if (budgetPercent >= 100) return 'over';
  if (budgetPercent >= 80) return 'warning';
  return 'normal';
}

/**
 * Enriches a project record with calculated task progress, budget utilization, and deadline alerts.
 */
function enrichProject(project, tasks = [], expenses = [], now = new Date()) {
  const projectTasks = tasks.filter((t) => t.projectId === project.id);
  const projectExpenses = expenses.filter((e) => e.projectId === project.id);

  const totalTasks = projectTasks.length;
  const doneTasks = projectTasks.filter((t) => t.status === 'done').length;
  const blockedTasks = projectTasks.filter((t) => t.status === 'blocked').length;
  const inProgressTasks = projectTasks.filter((t) => t.status === 'in_progress').length;

  const progressPercent =
    totalTasks > 0
      ? Math.round((doneTasks / totalTasks) * 100)
      : project.status === 'completed'
        ? 100
        : 0;

  const budget = Number(project.budget) || 0;
  const totalSpent = projectExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const remainingBudget = budget - totalSpent;
  const rawBudgetPercent = budget > 0 ? (totalSpent / budget) * 100 : totalSpent > 0 ? 100 : 0;
  const budgetPercent = Math.round(rawBudgetPercent * 10) / 10;
  const budgetStatus = getBudgetStatus(rawBudgetPercent);

  const daysUntilDeadline = calculateDaysUntil(project.deadline, now);
  let deadlineStatus = 'none';
  if (daysUntilDeadline !== null && project.status !== 'completed') {
    if (daysUntilDeadline < 0) deadlineStatus = 'overdue';
    else if (daysUntilDeadline <= 3) deadlineStatus = 'approaching';
    else deadlineStatus = 'normal';
  }

  return {
    ...project,
    metrics: {
      totalTasks,
      doneTasks,
      blockedTasks,
      inProgressTasks,
      progressPercent,
      totalSpent,
      remainingBudget,
      budgetPercent,
      budgetStatus,
      daysUntilDeadline,
      deadlineStatus,
      expenseCount: projectExpenses.length,
      hasAlert:
        blockedTasks > 0 ||
        project.status === 'blocked' ||
        budgetStatus === 'over' ||
        budgetStatus === 'warning' ||
        deadlineStatus === 'overdue' ||
        deadlineStatus === 'approaching'
    }
  };
}

/**
 * Builds the complete executive dashboard payload: KPIs, counts, category breakdown, recent expenses, and projects.
 */
function buildDashboardSummary(projects = [], tasks = [], expenses = [], now = new Date()) {
  const enrichedProjects = projects.map((p) => enrichProject(p, tasks, expenses, now));
  const projectMap = new Map(enrichedProjects.map((p) => [p.id, p]));

  // Ongoing projects = active + blocked (projects currently underway and consuming active budget)
  const ongoingProjects = enrichedProjects.filter(
    (p) => p.status === 'active' || p.status === 'blocked'
  );
  const completedProjects = enrichedProjects.filter((p) => p.status === 'completed');
  const onHoldProjects = enrichedProjects.filter((p) => p.status === 'on_hold');
  const projectsWithBlocked = enrichedProjects.filter(
    (p) => p.status === 'blocked' || p.metrics.blockedTasks > 0
  );

  // Blocked tasks across all projects
  const totalBlockedTasks = tasks.filter((t) => t.status === 'blocked').length;

  // Budget KPIs for active/ongoing projects
  const totalActiveBudget = ongoingProjects.reduce((sum, p) => sum + (Number(p.budget) || 0), 0);
  const totalActiveSpent = ongoingProjects.reduce((sum, p) => sum + p.metrics.totalSpent, 0);
  const totalActiveRemaining = totalActiveBudget - totalActiveSpent;
  const activeUtilizationRaw =
    totalActiveBudget > 0
      ? (totalActiveSpent / totalActiveBudget) * 100
      : totalActiveSpent > 0
        ? 100
        : 0;
  const activeUtilizationPercent = Math.round(activeUtilizationRaw * 10) / 10;

  // Portfolio-wide totals (all projects including completed & on_hold)
  const totalPortfolioBudget = enrichedProjects.reduce((sum, p) => sum + (Number(p.budget) || 0), 0);
  const totalPortfolioSpent = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  // Expense category breakdown (across all expenses)
  const categoryTotals = new Map();
  for (const cat of EXPENSE_CATEGORIES) {
    categoryTotals.set(cat, { category: cat, amount: 0, count: 0 });
  }
  for (const exp of expenses) {
    const key = EXPENSE_CATEGORIES.includes(exp.category) ? exp.category : 'อื่นๆ';
    const entry = categoryTotals.get(key);
    entry.amount += Number(exp.amount) || 0;
    entry.count += 1;
  }

  const categoryBreakdown = Array.from(categoryTotals.values())
    .filter((item) => item.amount > 0)
    .map((item) => ({
      ...item,
      percent:
        totalPortfolioSpent > 0
          ? Math.round((item.amount / totalPortfolioSpent) * 1000) / 10
          : 0
    }))
    .sort((a, b) => b.amount - a.amount);

  // Latest 5 expenses across all projects
  const recentExpenses = [...expenses]
    .sort((a, b) => {
      const dateDiff = new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime();
      if (dateDiff !== 0) return dateDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    })
    .slice(0, 5)
    .map((e) => {
      const proj = projectMap.get(e.projectId);
      return {
        ...e,
        projectName: proj ? proj.name : 'ไม่ระบุโปรเจกต์',
        projectStatus: proj ? proj.status : 'active'
      };
    });

  // Expense titles indexed by projectId + full tasks & expenses grouped by projectId for 0ms Drawer opening
  const expenseSearchIndex = {};
  const tasksByProject = {};
  const expensesByProject = {};

  for (const task of tasks) {
    if (!tasksByProject[task.projectId]) tasksByProject[task.projectId] = [];
    tasksByProject[task.projectId].push(task);
  }

  const sortedAllExpenses = [...expenses].sort((a, b) => {
    const dateDiff =
      new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime();
    if (dateDiff !== 0) return dateDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  for (const exp of sortedAllExpenses) {
    if (!expenseSearchIndex[exp.projectId]) expenseSearchIndex[exp.projectId] = [];
    expenseSearchIndex[exp.projectId].push({
      id: exp.id,
      title: exp.title,
      category: exp.category,
      amount: exp.amount,
      note: exp.note || ''
    });
    if (!expensesByProject[exp.projectId]) expensesByProject[exp.projectId] = [];
    expensesByProject[exp.projectId].push(exp);
  }

  return {
    kpis: {
      activeProjectsCount: ongoingProjects.length,
      completedProjectsCount: completedProjects.length,
      onHoldProjectsCount: onHoldProjects.length,
      totalProjectsCount: enrichedProjects.length,
      blockedTasksCount: totalBlockedTasks,
      projectsWithBlockedCount: projectsWithBlocked.length,
      totalActiveBudget,
      totalActiveSpent,
      totalActiveRemaining,
      activeUtilizationPercent,
      activeBudgetStatus: getBudgetStatus(activeUtilizationRaw),
      totalPortfolioBudget,
      totalPortfolioSpent
    },
    statusCounts: {
      all: enrichedProjects.length,
      active: enrichedProjects.filter((p) => p.status === 'active').length,
      blocked: projectsWithBlocked.length,
      on_hold: onHoldProjects.length,
      completed: completedProjects.length
    },
    categoryBreakdown,
    recentExpenses,
    expenseSearchIndex,
    tasksByProject,
    expensesByProject,
    projects: enrichedProjects
  };
}

module.exports = {
  calculateDaysUntil,
  getBudgetStatus,
  enrichProject,
  buildDashboardSummary
};
