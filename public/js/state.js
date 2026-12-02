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
  const allProjects = state.summary?.projects || [];
  const q = state.searchQuery.trim().toLowerCase();

  let list = allProjects.filter((project) => {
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
        (project.category || '').toLowerCase().includes(q);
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
