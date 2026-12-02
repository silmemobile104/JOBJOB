/**
 * JOBJOB Main Frontend Controller
 */
import { api, setUnauthorizedHandler } from './api.js';
import { state, setViewMode, resetWorkspaceState } from './state.js';
import { toggleTheme, onThemeChange } from './theme.js';
import {
  closeUserMenu,
  setAuthError,
  setGisCredentialHandler,
  showAppShell,
  showAuthScreen,
  showBootLoader,
  toggleUserMenu
} from './authUI.js';
import { renderDashboard } from './renderDashboard.js';
import { openDrawerShell, closeDrawerShell, renderDrawer, syncDrawerTabs } from './renderDrawer.js';
import {
  closeAllModals,
  closeModal,
  initModalListeners,
  isAnyModalOpen,
  openConfirmDialog,
  openExpenseModal,
  openProjectModal,
  openReceiptPreview,
  openTaskEditModal
} from './modals.js';
import { destroyExpenseChart, refreshChartTheme } from './charts.js';
import { showToast } from './toast.js';
import { refreshIcons } from './format.js';

async function loadDashboard() {
  try {
    state.summary = await api.getDashboardSummary();
    renderDashboard();
  } catch (err) {
    showToast(err.message || 'ไม่สามารถโหลดข้อมูลแดชบอร์ดได้', 'error');
  }
}

function buildLocalProjectDetail(projectId) {
  if (!state.summary) return null;
  const project = state.summary.projects?.find((p) => p.id === projectId);
  if (!project) return null;
  return {
    project,
    tasks: state.summary.tasksByProject?.[projectId] || [],
    expenses: state.summary.expensesByProject?.[projectId] || []
  };
}

async function enterAuthenticatedWorkspace(user, prefetchedSummary = null) {
  state.user = user;
  resetWorkspaceState();
  closeAllModals();
  closeDrawerShell();
  destroyExpenseChart();
  setSearchQuery('');
  showAppShell();
  if (prefetchedSummary) {
    state.summary = prefetchedSummary;
    renderDashboard();
  } else {
    await loadDashboard();
  }
}

function exitToAuthScreen(errorMessage = '') {
  state.user = null;
  resetWorkspaceState();
  closeAllModals();
  closeDrawerShell();
  closeUserMenu();
  destroyExpenseChart();
  showAuthScreen({ errorMessage });
}

async function bootstrapAuth() {
  showBootLoader(true);
  try {
    // Single round-trip fetches both auth status AND full dashboard summary!
    const boot = await api.getAuthBootstrap();
    state.authConfig = boot.authConfig || {};
    if (boot.authenticated && boot.user) {
      await enterAuthenticatedWorkspace(boot.user, boot.summary || null);
    } else {
      exitToAuthScreen();
    }
  } catch (err) {
    exitToAuthScreen(err.message || 'ไม่สามารถตรวจสอบการเข้าสู่ระบบได้');
  }
}

async function handleSeedDemo() {
  closeUserMenu();
  const hasExisting = (state.summary?.projects?.length || 0) > 0;
  if (hasExisting) {
    const confirmed = await openConfirmDialog({
      title: 'โหลดชุดข้อมูลตัวอย่างใหม่?',
      message: `การรีเซ็ตข้อมูลตัวอย่างจะแทนที่โปรเจกต์ทั้งหมดในบัญชี ${state.user?.email || ''} ด้วยโปรเจกต์ตัวอย่าง 5 รายการ`,
      confirmText: 'โหลดข้อมูลตัวอย่าง'
    });
    if (!confirmed) return;
  }

  try {
    const res = await api.seedDemoProjects(hasExisting);
    await syncAllViews();
    if (res.seeded) {
      showToast(`โหลดข้อมูลตัวอย่าง ${res.counts.projects} โปรเจกต์สำหรับบัญชีนี้เรียบร้อย`, 'success');
    } else {
      showToast('บัญชีนี้มีโปรเจกต์อยู่แล้ว', 'info');
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleLogout() {
  closeUserMenu();
  try {
    await api.logout();
  } catch {
    // proceed clearing local view even if network flickers
  }
  exitToAuthScreen();
  showToast('ออกจากระบบเรียบร้อยแล้ว', 'info');
}

async function openProjectDrawer(projectId, initialTab = 'tasks') {
  state.activeProjectId = projectId;
  state.drawerTab = initialTab;

  // Instant 0ms Drawer open from cached dashboard summary!
  const cachedDetail = buildLocalProjectDetail(projectId);
  if (cachedDetail) {
    state.activeProjectDetail = cachedDetail;
    openDrawerShell();
    renderDrawer();
    return;
  }

  try {
    openDrawerShell();
    state.activeProjectDetail = await api.getProjectDetail(projectId);
    renderDrawer();
  } catch (err) {
    closeDrawerShell();
    state.activeProjectId = null;
    state.activeProjectDetail = null;
    showToast(err.message || 'ไม่สามารถเปิดรายละเอียดโปรเจกต์ได้', 'error');
  }
}

function closeProjectDrawer() {
  closeDrawerShell();
  state.activeProjectId = null;
  state.activeProjectDetail = null;
}

/**
 * Refreshes both main dashboard KPIs/charts and open drawer in 1 single API call.
 */
async function syncAllViews() {
  const summary = await api.getDashboardSummary();
  state.summary = summary;
  renderDashboard();

  if (state.activeProjectId) {
    const detail = buildLocalProjectDetail(state.activeProjectId);
    if (detail) {
      state.activeProjectDetail = detail;
      renderDrawer();
    }
  }
}

/**
 * Optimistically recomputes local project progress & blocked counts for instant <5ms UI feedback.
 */
function applyOptimisticTaskStatus(taskId, nextStatus) {
  const detail = state.activeProjectDetail;
  if (!detail || !detail.project) return null;

  const task = detail.tasks.find((t) => t.id === taskId);
  if (!task) return null;

  const prevStatus = task.status;
  task.status = nextStatus;

  const totalTasks = detail.tasks.length;
  const doneTasks = detail.tasks.filter((t) => t.status === 'done').length;
  const blockedTasks = detail.tasks.filter((t) => t.status === 'blocked').length;
  const inProgressTasks = detail.tasks.filter((t) => t.status === 'in_progress').length;
  const progressPercent =
    totalTasks > 0
      ? Math.round((doneTasks / totalTasks) * 100)
      : detail.project.status === 'completed'
        ? 100
        : 0;

  detail.project.metrics = {
    ...detail.project.metrics,
    totalTasks,
    doneTasks,
    blockedTasks,
    inProgressTasks,
    progressPercent
  };

  renderDrawer();
  renderDashboard();
  return prevStatus;
}

function setSearchQuery(value) {
  state.searchQuery = value;
  const desktopInput = document.getElementById('global-search-input');
  const mobileInput = document.getElementById('mobile-search-input');
  const clearBtn = document.getElementById('clear-search-btn');
  const mobileClearBtn = document.getElementById('mobile-clear-search-btn');

  if (desktopInput && desktopInput.value !== value) desktopInput.value = value;
  if (mobileInput && mobileInput.value !== value) mobileInput.value = value;
  if (clearBtn) clearBtn.classList.toggle('hidden', !value.trim());
  if (mobileClearBtn) mobileClearBtn.classList.toggle('hidden', !value.trim());

  renderDashboard();
}

function resetFilters() {
  state.statusFilter = 'all';
  setSearchQuery('');
}

function bindNavigationEvents() {
  // Brand logo & mobile dock home reset view to top
  const goHome = () => {
    resetFilters();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  document.getElementById('brand-home-btn')?.addEventListener('click', goHome);
  document.getElementById('mobile-dock-home-btn')?.addEventListener('click', goHome);

  // Mobile collapsible search bar toggle
  document.getElementById('mobile-search-toggle-btn')?.addEventListener('click', () => {
    const bar = document.getElementById('mobile-search-bar');
    if (!bar) return;
    const isNowHidden = bar.classList.toggle('hidden');
    if (!isNowHidden) {
      document.getElementById('mobile-search-input')?.focus();
    }
  });

  // Theme toggle
  document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
    toggleTheme();
    refreshIcons();
  });
  onThemeChange(() => {
    refreshChartTheme();
  });

  // Search inputs (desktop & mobile)
  document.getElementById('global-search-input')?.addEventListener('input', (e) => {
    setSearchQuery(e.target.value);
  });
  document.getElementById('mobile-search-input')?.addEventListener('input', (e) => {
    setSearchQuery(e.target.value);
  });
  document.getElementById('clear-search-btn')?.addEventListener('click', () => {
    setSearchQuery('');
    document.getElementById('global-search-input')?.focus();
  });
  document.getElementById('mobile-clear-search-btn')?.addEventListener('click', () => {
    setSearchQuery('');
    document.getElementById('mobile-search-input')?.focus();
  });

  // Quick Action buttons
  const openCreateProject = () => openProjectModal(null);
  const openQuickExpense = () => {
    if (!state.summary?.projects?.length) {
      showToast('กรุณาสร้างโปรเจกต์อย่างน้อย 1 โปรเจกต์ก่อนบันทึกค่าใช้จ่าย', 'warning');
      openProjectModal(null);
      return;
    }
    openExpenseModal({ preselectProjectId: state.activeProjectId });
  };

  document.getElementById('nav-add-project-btn')?.addEventListener('click', openCreateProject);
  document.getElementById('mobile-dock-project-btn')?.addEventListener('click', openCreateProject);
  document.getElementById('empty-add-project-btn')?.addEventListener('click', openCreateProject);
  document.getElementById('nav-add-expense-btn')?.addEventListener('click', openQuickExpense);
  document.getElementById('recent-quick-expense-btn')?.addEventListener('click', openQuickExpense);
  document.getElementById('mobile-fab-expense-btn')?.addEventListener('click', openQuickExpense);
}

function bindDashboardEvents() {
  // Clicking KPI 2 or Mobile Dock "ติดปัญหา" filters projects with blocked items
  const toggleBlockedFilter = () => {
    state.statusFilter = state.statusFilter === 'blocked' ? 'all' : 'blocked';
    renderDashboard();
    document.getElementById('projects-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  document.getElementById('kpi-blocked-card')?.addEventListener('click', toggleBlockedFilter);
  document.getElementById('mobile-dock-blocked-btn')?.addEventListener('click', toggleBlockedFilter);

  // Status filter pills
  document.getElementById('status-filter-pills')?.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    state.statusFilter = pill.dataset.status || 'all';
    renderDashboard();
  });

  // Sort dropdown
  document.getElementById('project-sort-select')?.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderDashboard();
  });

  // View mode toggle
  document.getElementById('view-grid-btn')?.addEventListener('click', () => {
    setViewMode('grid');
    renderDashboard();
  });
  document.getElementById('view-table-btn')?.addEventListener('click', () => {
    setViewMode('table');
    renderDashboard();
  });

  // Reset filters
  document.getElementById('reset-filters-btn')?.addEventListener('click', resetFilters);
  document.getElementById('empty-reset-btn')?.addEventListener('click', resetFilters);

  // Open project drawer from Card Grid or Table
  const handleProjectClick = (e) => {
    const trigger = e.target.closest('[data-open-project]');
    if (!trigger) return;
    openProjectDrawer(trigger.dataset.openProject, 'tasks');
  };

  document.getElementById('projects-grid-view')?.addEventListener('click', handleProjectClick);
  document.getElementById('projects-grid-view')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const trigger = e.target.closest('[data-open-project]');
      if (trigger) {
        e.preventDefault();
        openProjectDrawer(trigger.dataset.openProject, 'tasks');
      }
    }
  });
  document.getElementById('projects-table-body')?.addEventListener('click', handleProjectClick);

  // Clicking a recent expense jumps directly to that project's Budget tab
  document.getElementById('recent-expenses-list')?.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-open-project-budget]');
    if (!trigger) return;
    openProjectDrawer(trigger.dataset.openProjectBudget, 'budget');
  });
}

function bindDrawerEvents() {
  // Close drawer (Desktop X, Mobile Back button, Backdrop)
  document.getElementById('drawer-close-btn')?.addEventListener('click', closeProjectDrawer);
  document.getElementById('drawer-back-btn')?.addEventListener('click', closeProjectDrawer);
  document.getElementById('drawer-backdrop')?.addEventListener('click', closeProjectDrawer);

  // Drawer tabs
  document.getElementById('drawer-tab-tasks')?.addEventListener('click', () => {
    state.drawerTab = 'tasks';
    syncDrawerTabs();
  });
  document.getElementById('drawer-tab-budget')?.addEventListener('click', () => {
    state.drawerTab = 'budget';
    syncDrawerTabs();
  });

  // Inline Status Switcher (Instant Optimistic UI + background save)
  document.getElementById('drawer-status-select')?.addEventListener('change', async (e) => {
    if (!state.activeProjectId || !state.activeProjectDetail?.project) return;
    const newStatus = e.target.value;
    const prevStatus = state.activeProjectDetail.project.status;
    state.activeProjectDetail.project.status = newStatus;
    renderDrawer();
    renderDashboard();

    try {
      await api.updateProject(state.activeProjectId, { status: newStatus });
      syncAllViews();
      showToast('อัปเดตสถานะโปรเจกต์เรียบร้อย', 'success');
    } catch (err) {
      state.activeProjectDetail.project.status = prevStatus;
      renderDrawer();
      renderDashboard();
      showToast(err.message, 'error');
    }
  });

  // Edit Project button inside Drawer
  document.getElementById('drawer-edit-project-btn')?.addEventListener('click', () => {
    if (state.activeProjectDetail?.project) {
      openProjectModal(state.activeProjectDetail.project);
    }
  });

  // Delete Project button inside Drawer
  document.getElementById('drawer-delete-project-btn')?.addEventListener('click', async () => {
    const project = state.activeProjectDetail?.project;
    if (!project) return;
    const confirmed = await openConfirmDialog({
      title: 'ลบโปรเจกต์นี้ใช่หรือไม่?',
      message: `โปรเจกต์ "${project.name}" พร้อมรายการงานย่อยและบันทึกค่าใช้จ่ายทั้งหมดจะถูกลบอย่างถาวร`,
      confirmText: 'ลบโปรเจกต์'
    });
    if (!confirmed) return;

    try {
      await api.deleteProject(project.id);
      closeProjectDrawer();
      await loadDashboard();
      showToast('ลบโปรเจกต์เรียบร้อยแล้ว', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Quick Task status select shows/hides blocked reason input
  document.getElementById('quick-task-status')?.addEventListener('change', (e) => {
    const noteWrap = document.getElementById('quick-task-note-wrap');
    if (noteWrap) {
      noteWrap.classList.toggle('hidden', e.target.value !== 'blocked');
    }
  });

  // Quick Inline Add Task Form
  document.getElementById('quick-task-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.activeProjectId) return;

    const titleInput = document.getElementById('quick-task-title');
    const statusSelect = document.getElementById('quick-task-status');
    const noteInput = document.getElementById('quick-task-note');
    const noteWrap = document.getElementById('quick-task-note-wrap');

    const title = titleInput.value.trim();
    if (!title) return;

    try {
      await api.createTask({
        projectId: state.activeProjectId,
        title,
        status: statusSelect.value,
        priority: statusSelect.value === 'blocked' ? 'high' : 'medium',
        note: statusSelect.value === 'blocked' ? noteInput.value.trim() : ''
      });
      titleInput.value = '';
      noteInput.value = '';
      statusSelect.value = 'in_progress';
      noteWrap?.classList.add('hidden');

      await syncAllViews();
      showToast('เพิ่มงานย่อยเรียบร้อยแล้ว', 'success');
      titleInput.focus();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Delegated Task Actions (Instant Optimistic UI for Checkbox toggle & Flag blocked!)
  document.getElementById('drawer-tasks-container')?.addEventListener('change', async (e) => {
    const checkbox = e.target.closest('[data-toggle-task]');
    if (!checkbox) return;

    const taskId = checkbox.dataset.toggleTask;
    const nextStatus = checkbox.checked ? 'done' : 'in_progress';
    const prevStatus = applyOptimisticTaskStatus(taskId, nextStatus);

    try {
      await api.updateTask(taskId, { status: nextStatus });
      syncAllViews();
    } catch (err) {
      if (prevStatus) applyOptimisticTaskStatus(taskId, prevStatus);
      showToast(err.message, 'error');
    }
  });

  document.getElementById('drawer-tasks-container')?.addEventListener('click', async (e) => {
    // Collapse/expand completed section
    if (e.target.closest('#toggle-completed-tasks-btn')) {
      state.completedTasksCollapsed = !state.completedTasksCollapsed;
      renderDrawer();
      return;
    }

    // Flag / Unflag as blocked (Instant Optimistic UI!)
    const flagBtn = e.target.closest('[data-flag-task]');
    if (flagBtn) {
      const taskId = flagBtn.dataset.flagTask;
      const task = state.activeProjectDetail?.tasks.find((t) => t.id === taskId);
      if (!task) return;
      const nextStatus = task.status === 'blocked' ? 'in_progress' : 'blocked';
      const prevStatus = applyOptimisticTaskStatus(taskId, nextStatus);
      try {
        await api.updateTask(taskId, { status: nextStatus });
        syncAllViews();
        showToast(
          nextStatus === 'blocked'
            ? 'ติดธง "ติดปัญหา / ค้างอยู่" และปักหมุดด้านบนแล้ว'
            : 'ปลดสถานะติดปัญหาเรียบร้อย',
          nextStatus === 'blocked' ? 'warning' : 'success'
        );
      } catch (err) {
        if (prevStatus) applyOptimisticTaskStatus(taskId, prevStatus);
        showToast(err.message, 'error');
      }
      return;
    }

    // Edit task
    const editBtn = e.target.closest('[data-edit-task]');
    if (editBtn) {
      const taskId = editBtn.dataset.editTask;
      const task = state.activeProjectDetail?.tasks.find((t) => t.id === taskId);
      if (task) openTaskEditModal(task);
      return;
    }

    // Delete task
    const delBtn = e.target.closest('[data-delete-task]');
    if (delBtn) {
      const taskId = delBtn.dataset.deleteTask;
      const task = state.activeProjectDetail?.tasks.find((t) => t.id === taskId);
      if (!task) return;
      const confirmed = await openConfirmDialog({
        title: 'ลบงานย่อยนี้?',
        message: `ต้องการลบงาน "${task.title}" ออกจากโปรเจกต์ใช่หรือไม่`,
        confirmText: 'ลบงาน'
      });
      if (!confirmed) return;
      try {
        await api.deleteTask(taskId);
        await syncAllViews();
        showToast('ลบงานย่อยเรียบร้อย', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  // Add Expense preselected for current project
  document.getElementById('drawer-add-expense-btn')?.addEventListener('click', () => {
    openExpenseModal({ preselectProjectId: state.activeProjectId });
  });

  // Delegated Expense Actions (shared by Desktop Table & Mobile Expense Cards)
  const handleExpenseActionClick = async (e) => {
    const receiptBtn = e.target.closest('[data-preview-receipt]');
    if (receiptBtn) {
      openReceiptPreview(receiptBtn.dataset.previewReceipt, receiptBtn.dataset.receiptTitle);
      return;
    }

    const editBtn = e.target.closest('[data-edit-expense]');
    if (editBtn) {
      const expId = editBtn.dataset.editExpense;
      const exp = state.activeProjectDetail?.expenses.find((x) => x.id === expId);
      if (exp) openExpenseModal({ expense: exp });
      return;
    }

    const delBtn = e.target.closest('[data-delete-expense]');
    if (delBtn) {
      const expId = delBtn.dataset.deleteExpense;
      const exp = state.activeProjectDetail?.expenses.find((x) => x.id === expId);
      if (!exp) return;
      const confirmed = await openConfirmDialog({
        title: 'ลบรายการค่าใช้จ่าย?',
        message: `ต้องการลบรายการ "${exp.title}" ออกจากบันทึกงบประมาณใช่หรือไม่`,
        confirmText: 'ลบรายการ'
      });
      if (!confirmed) return;
      try {
        await api.deleteExpense(expId);
        await syncAllViews();
        showToast('ลบรายการค่าใช้จ่ายและคำนวณงบใหม่แล้ว', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  };

  document.getElementById('drawer-expenses-tbody')?.addEventListener('click', handleExpenseActionClick);
  document.getElementById('drawer-expenses-mobile-list')?.addEventListener('click', handleExpenseActionClick);
}

function bindFormSubmissions() {
  // 1. Quick Expense Form (Create / Edit with optional file upload)
  document.getElementById('expense-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('expense-id').value.trim();
    const projectId = document.getElementById('expense-project').value;
    const title = document.getElementById('expense-title').value.trim();
    const category = document.getElementById('expense-category').value;
    const amount = document.getElementById('expense-amount').value;
    const date = document.getElementById('expense-date').value;
    const note = document.getElementById('expense-note').value.trim();
    const receiptUrl = document.getElementById('expense-receipt-url').value.trim();
    const receiptFile = document.getElementById('expense-receipt-file')?.files?.[0];

    if (!projectId || !title || !amount) {
      showToast('กรุณากรอกข้อมูลสำคัญให้ครบถ้วน', 'warning');
      return;
    }

    let payload;
    if (receiptFile) {
      const fd = new FormData();
      fd.append('projectId', projectId);
      fd.append('title', title);
      fd.append('category', category);
      fd.append('amount', amount);
      if (date) fd.append('date', date);
      fd.append('note', note);
      fd.append('receipt', receiptFile);
      payload = fd;
    } else {
      payload = {
        projectId,
        title,
        category,
        amount: Number(amount),
        date,
        note,
        receiptUrl
      };
    }

    const submitBtn = document.getElementById('expense-submit-btn');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const result = id
        ? await api.updateExpense(id, payload)
        : await api.createExpense(payload);

      closeModal('expense-modal');
      await syncAllViews();

      // Surface instant traffic-light budget warning toast if threshold crossed!
      const bStatus = result?.project?.metrics?.budgetStatus;
      const bPct = result?.project?.metrics?.budgetPercent;
      if (!id && bStatus === 'over') {
        showToast(`บันทึกแล้ว! แจ้งเตือน: โปรเจกต์นี้ใช้งบเกินกำหนด (${bPct}%)`, 'error', 4800);
      } else if (!id && bStatus === 'warning') {
        showToast(`บันทึกแล้ว! แจ้งเตือน: โปรเจกต์นี้ใช้งบไปแล้ว ${bPct}%`, 'warning', 4200);
      } else {
        showToast(id ? 'แก้ไขรายการค่าใช้จ่ายเรียบร้อย' : 'บันทึกค่าใช้จ่ายเรียบร้อยแล้ว', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // 2. Project Form (Create / Edit)
  document.getElementById('project-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('project-id').value.trim();
    const payload = {
      name: document.getElementById('project-name').value.trim(),
      category: document.getElementById('project-category').value.trim() || 'ทั่วไป',
      budget: Number(document.getElementById('project-budget').value),
      deadline: document.getElementById('project-deadline').value || null,
      status: document.getElementById('project-status').value,
      description: document.getElementById('project-description').value.trim()
    };

    const submitBtn = document.getElementById('project-submit-btn');
    if (submitBtn) submitBtn.disabled = true;

    try {
      if (id) {
        await api.updateProject(id, payload);
        showToast('อัปเดตข้อมูลโปรเจกต์เรียบร้อย', 'success');
      } else {
        await api.createProject(payload);
        showToast('สร้างโปรเจกต์ใหม่เรียบร้อยแล้ว', 'success');
      }
      closeModal('project-modal');
      await syncAllViews();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // 3. Task Edit Form
  document.getElementById('task-edit-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const taskId = document.getElementById('edit-task-id').value;
    const payload = {
      title: document.getElementById('edit-task-title').value.trim(),
      status: document.getElementById('edit-task-status').value,
      priority: document.getElementById('edit-task-priority').value,
      dueDate: document.getElementById('edit-task-duedate').value || null,
      note: document.getElementById('edit-task-note').value.trim()
    };

    try {
      await api.updateTask(taskId, payload);
      closeModal('task-modal');
      await syncAllViews();
      showToast('บันทึกการแก้ไขงานเรียบร้อย', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function bindKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Press '/' to focus global search when not typing in an input
    const tag = document.activeElement?.tagName?.toLowerCase();
    const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

    if (e.key === '/' && !isTyping && !isAnyModalOpen()) {
      e.preventDefault();
      document.getElementById('global-search-input')?.focus();
      return;
    }

    if (e.key === 'Escape') {
      if (isAnyModalOpen()) {
        closeAllModals();
      } else if (state.activeProjectId) {
        closeProjectDrawer();
      }
    }
  });
}

function bindAuthEvents() {
  // Handle Google Identity Services credential token
  setGisCredentialHandler(async (credential) => {
    setAuthError('');
    try {
      const { user } = await api.loginWithGoogleToken(credential);
      await enterAuthenticatedWorkspace(user);
      showToast(`ยินดีต้อนรับ ${user.name || user.email}`, 'success');
    } catch (err) {
      setAuthError(err.message || 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้');
    }
  });

  // Auto-return to login screen if session expires mid-use
  setUnauthorizedHandler((msg) => {
    if (state.user) {
      exitToAuthScreen(msg);
      showToast(msg, 'warning');
    }
  });

  // Theme toggle on login screen
  document.getElementById('auth-theme-toggle-btn')?.addEventListener('click', () => {
    toggleTheme();
    refreshIcons();
  });

  // Dev-mode multi-email login form (only active before Google keys are configured)
  document.getElementById('dev-login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    setAuthError('');
    const emailInput = document.getElementById('dev-login-email');
    const submitBtn = document.getElementById('dev-login-submit-btn');
    const email = emailInput?.value.trim() || '';
    if (!email) return;

    if (submitBtn) submitBtn.disabled = true;
    try {
      const { user } = await api.devLogin({ email });
      if (emailInput) emailInput.value = '';
      await enterAuthenticatedWorkspace(user);
      showToast(`เข้าสู่ระบบด้วย ${user.email} เรียบร้อย`, 'success');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // Quick test account pills in dev mode
  document.querySelectorAll('[data-quick-dev-email]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      setAuthError('');
      const email = btn.dataset.quickDevEmail;
      const name = btn.dataset.quickDevName || '';
      try {
        const { user } = await api.devLogin({ email, name });
        await enterAuthenticatedWorkspace(user);
        showToast(`เข้าสู่ระบบด้วย ${user.email} เรียบร้อย`, 'success');
      } catch (err) {
        setAuthError(err.message);
      }
    });
  });

  // User profile dropdown toggle & actions
  document.getElementById('user-menu-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleUserMenu();
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#user-menu-wrapper')) {
      closeUserMenu();
    }
  });

  document.getElementById('menu-logout-btn')?.addEventListener('click', handleLogout);
  document.getElementById('menu-seed-demo-btn')?.addEventListener('click', handleSeedDemo);
  document.getElementById('empty-seed-demo-btn')?.addEventListener('click', handleSeedDemo);
}

document.addEventListener('DOMContentLoaded', () => {
  initModalListeners();
  bindAuthEvents();
  bindNavigationEvents();
  bindDashboardEvents();
  bindDrawerEvents();
  bindFormSubmissions();
  bindKeyboardShortcuts();
  refreshIcons();
  bootstrapAuth();
});
