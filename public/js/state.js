/**
 * Client-side Application State, Auth User & Filtering/Sorting Selectors
 */

const STORAGE_VIEW_KEY = 'jobjob_view_mode';

function loadSavedViewMode() {
  try {
    const saved = localStorage.getItem(STORAGE_VIEW_KEY);
    return saved === 'table' ? 'table' : 'grid';
  } catch {
    return 'grid';
  }
}

export const state = {
  user: null,
  authConfig: null,
  summary: null,
  activeProjectId: null,
  activeProjectDetail: null,
  drawerTab: 'tasks', // 'tasks' | 'budget'
  completedTasksCollapsed: false,
  companyFilter: 'all', // 'all' | 'unassigned' | <companyId>
  statusFilter: 'all', // 'all' | 'active' | 'blocked' | 'on_hold' | 'completed'
  searchQuery: '',
  sortBy: 'updated_desc', // 'updated_desc' | 'deadline_asc' | 'budget_desc' | 'progress_asc'
  viewMode: loadSavedViewMode()
};

export function resetWorkspaceState() {
  state.summary = null;
  state.activeProjectId = null;
  state.activeProjectDetail = null;
  state.drawerTab = 'tasks';
  state.completedTasksCollapsed = false;
  state.companyFilter = 'all';
  state.statusFilter = 'all';
  state.searchQuery = '';
  state.sortBy = 'updated_desc';
}

export function setViewMode(mode) {
  state.viewMode = mode === 'table' ? 'table' : 'grid';
  try {
    localStorage.setItem(STORAGE_VIEW_KEY, state.viewMode);
  } catch {
    // ignore storage errors
  }
}

/**
 * Ensures state.companyFilter points to a valid company (resets to 'all' if deleted).
 */
export function normalizeCompanyFilter() {
  if (state.companyFilter === 'all' || state.companyFilter === 'unassigned') {
    if (
      state.companyFilter === 'unassigned' &&
      (state.summary?.unassignedProjectsCount || 0) === 0
    ) {
      state.companyFilter = 'all';
    }
    return;
  }
  const companies = state.summary?.companies || [];
  const exists = companies.some((c) => c.id === state.companyFilter);
  if (!exists) {
    state.companyFilter = 'all';
  }
}

/**
 * Returns the currently selected company object, or null when viewing 'all' / 'unassigned'.
 */
export function getActiveCompany() {
  if (state.companyFilter === 'all' || state.companyFilter === 'unassigned') return null;
  const companies = state.summary?.companies || [];
  return companies.find((c) => c.id === state.companyFilter) || null;
}

/**
 * Returns all projects matching the active Company filter (before status/search filters).
 */
export function getCompanyScopedProjects() {
  const allProjects = state.summary?.projects || [];
  if (state.companyFilter === 'all') return allProjects;

  const companies = state.summary?.companies || [];
  const validCompanyIds = new Set(companies.map((c) => c.id));

  if (state.companyFilter === 'unassigned') {
    return allProjects.filter((p) => !p.companyId || !validCompanyIds.has(p.companyId));
  }

  return allProjects.filter((p) => p.companyId === state.companyFilter);
}

/**
 * Instantly recomputes KPIs, status pill counts, donut chart breakdown, and recent expenses
 * for the active Company scope entirely client-side (<1ms).
 */
export function getCompanyScopedMetrics() {
  if (!state.summary) return null;

  const scopedProjects = getCompanyScopedProjects();
  const ongoingProjects = scopedProjects.filter(
    (p) => p.status === 'active' || p.status === 'blocked'
  );
  const completedProjects = scopedProjects.filter((p) => p.status === 'completed');
  const onHoldProjects = scopedProjects.filter((p) => p.status === 'on_hold');
  const projectsWithBlocked = scopedProjects.filter(
    (p) => p.status === 'blocked' || (p.metrics?.blockedTasks || 0) > 0
  );

  const blockedTasksCount = scopedProjects.reduce(
    (sum, p) => sum + (Number(p.metrics?.blockedTasks) || 0),
    0
  );

  const totalActiveBudget = ongoingProjects.reduce((sum, p) => sum + (Number(p.budget) || 0), 0);
  const totalActiveSpent = ongoingProjects.reduce(
    (sum, p) => sum + (Number(p.metrics?.totalSpent) || 0),
    0
  );
  const totalActiveRemaining = totalActiveBudget - totalActiveSpent;
  const activeUtilizationRaw =
    totalActiveBudget > 0
      ? (totalActiveSpent / totalActiveBudget) * 100
      : totalActiveSpent > 0
        ? 100
        : 0;
  const activeUtilizationPercent = Math.round(activeUtilizationRaw * 10) / 10;
  const activeBudgetStatus =
    activeUtilizationRaw >= 100 ? 'over' : activeUtilizationRaw >= 80 ? 'warning' : 'normal';

  const totalPortfolioBudget = scopedProjects.reduce((sum, p) => sum + (Number(p.budget) || 0), 0);

  // Gather expenses belonging to scoped projects
  const expensesByProject = state.summary.expensesByProject || {};
  const scopedExpenses = [];
  for (const proj of scopedProjects) {
    const items = expensesByProject[proj.id] || [];
    for (const exp of items) {
      scopedExpenses.push(exp);
    }
  }

  const totalPortfolioSpent = scopedExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  // Category breakdown for donut chart
  const catMap = new Map();
  for (const exp of scopedExpenses) {
    const cat = exp.category || 'อื่นๆ';
    if (!catMap.has(cat)) {
      catMap.set(cat, { category: cat, amount: 0, count: 0 });
    }
    const entry = catMap.get(cat);
    entry.amount += Number(exp.amount) || 0;
    entry.count += 1;
  }

  const categoryBreakdown = Array.from(catMap.values())
    .filter((item) => item.amount > 0)
    .map((item) => ({
      ...item,
      percent:
        totalPortfolioSpent > 0
          ? Math.round((item.amount / totalPortfolioSpent) * 1000) / 10
          : 0
    }))
    .sort((a, b) => b.amount - a.amount);

  // Top 5 most recent expenses within active company scope
  const recentExpenses = [...scopedExpenses]
    .sort((a, b) => {
      const dateDiff =
        new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime();
      if (dateDiff !== 0) return dateDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    })
    .slice(0, 5);

  return {
    kpis: {
      activeProjectsCount: ongoingProjects.length,
      completedProjectsCount: completedProjects.length,
      onHoldProjectsCount: onHoldProjects.length,
      totalProjectsCount: scopedProjects.length,
      blockedTasksCount,
      projectsWithBlockedCount: projectsWithBlocked.length,
      totalActiveBudget,
      totalActiveSpent,
      totalActiveRemaining,
      activeUtilizationPercent,
      activeBudgetStatus,
      totalPortfolioBudget,
      totalPortfolioSpent
    },
    statusCounts: {
      all: scopedProjects.length,
      active: scopedProjects.filter((p) => p.status === 'active').length,
      blocked: projectsWithBlocked.length,
      on_hold: onHoldProjects.length,
      completed: completedProjects.length
    },
    categoryBreakdown,
    recentExpenses
  };
}

/**
 * Returns matching expense records for a given project under the active search query.
 */
export function getMatchingExpensesForProject(projectId) {
  const q = state.searchQuery.trim().toLowerCase();
  if (!q || !state.summary?.expenseSearchIndex) return [];
  const items = state.summary.expenseSearchIndex[projectId] || [];
  return items.filter(
    (exp) =>
      (exp.title || '').toLowerCase().includes(q) ||
      (exp.category || '').toLowerCase().includes(q) ||
      (exp.note || '').toLowerCase().includes(q)
  );
}

/**
 * Computes the filtered and sorted project list for the main dashboard.
 */
export function getVisibleProjects() {
  const scopedProjects = getCompanyScopedProjects();
  const q = state.searchQuery.trim().toLowerCase();

  let list = scopedProjects.filter((project) => {
    if (state.statusFilter !== 'all') {
      if (state.statusFilter === 'blocked') {
        const hasBlocked =
          project.status === 'blocked' || (project.metrics?.blockedTasks || 0) > 0;
        if (!hasBlocked) return false;
      } else if (project.status !== state.statusFilter) {
        return false;
      }
    }

    if (q) {
      const matchProject =
        (project.name || '').toLowerCase().includes(q) ||
        (project.description || '').toLowerCase().includes(q) ||
        (project.category || '').toLowerCase().includes(q) ||
        (project.companyName || '').toLowerCase().includes(q);
      if (matchProject) return true;
      return getMatchingExpensesForProject(project.id).length > 0;
    }

    return true;
  });

  list = [...list].sort((a, b) => {
    switch (state.sortBy) {
      case 'deadline_asc': {
        const aTime = a.deadline ? new Date(a.deadline).getTime() : Number.POSITIVE_INFINITY;
        const bTime = b.deadline ? new Date(b.deadline).getTime() : Number.POSITIVE_INFINITY;
        if (a.status === 'completed' && b.status !== 'completed') return 1;
        if (b.status === 'completed' && a.status !== 'completed') return -1;
        return aTime - bTime;
      }
      case 'budget_desc':
        return (b.metrics?.budgetPercent || 0) - (a.metrics?.budgetPercent || 0);
      case 'progress_asc': {
        if (a.status === 'completed' && b.status !== 'completed') return 1;
        if (b.status === 'completed' && a.status !== 'completed') return -1;
        return (a.metrics?.progressPercent || 0) - (b.metrics?.progressPercent || 0);
      }
      case 'updated_desc':
      default:
        return (
          new Date(b.updatedAt || b.createdAt).getTime() -
          new Date(a.updatedAt || a.createdAt).getTime()
        );
    }
  });

  return list;
}
