/**
 * Main Executive Dashboard Renderer:
 * - Company Switcher Bar (บริษัท › โปรเจกต์ › งาน) + Active Company Context Banner
 * - 4 KPI Summary Cards (auto-scoped to active Company in <1ms)
 * - Status Filter Pills & View Mode Toggle
 * - Clean Project Card Grid View & Dense Table View (with Company badge)
 * - Expense Category Donut Chart & Recent 5 Expenses Feed (company-scoped)
 */
import {
  state,
  normalizeCompanyFilter,
  getActiveCompany,
  getCompanyScopedMetrics,
  getVisibleProjects,
  getMatchingExpensesForProject
} from './state.js';
import {
  CATEGORY_META,
  PROJECT_STATUS_META,
  escapeHtml,
  formatPercent,
  formatRelativeTime,
  formatTHB,
  formatThaiDate,
  getBudgetVisuals,
  getDeadlineAlertInfo,
  refreshIcons
} from './format.js';
import { renderExpenseDonutChart } from './charts.js';

export function renderDashboard() {
  if (!state.summary) return;
  normalizeCompanyFilter();
  const scoped = getCompanyScopedMetrics();
  if (!scoped) return;

  renderCompanyBar();
  renderKpis(scoped.kpis);
  renderFilterPillsAndControls(scoped.statusCounts);
  renderProjectsList();
  renderExpenseDonutChart(scoped.categoryBreakdown, scoped.kpis.totalPortfolioSpent);
  renderRecentExpenses(scoped.recentExpenses);
  renderFinancialScopeLabels();
  refreshIcons();
}

export function renderCompanyDropdownOptions(searchTerm = '') {
  const listContainer = document.getElementById('company-dropdown-list');
  if (!listContainer || !state.summary) return;

  const companies = state.summary.companies || [];
  const totalProjects = state.summary.projects?.length || 0;
  const unassignedCount = state.summary.unassignedProjectsCount || 0;
  const q = searchTerm.trim().toLowerCase();

  const optionRowClass = (isActive) =>
    isActive
      ? 'company-option flex w-full items-center justify-between gap-2.5 rounded-xl bg-indigo-50/90 px-2.5 py-2 text-left transition dark:bg-emerald-500/15'
      : 'company-option flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-100/80 dark:hover:bg-slate-800/80';

  const checkIcon = (isActive) =>
    isActive
      ? '<i data-lucide="check" class="h-4 w-4 shrink-0 text-[#4F46E5] dark:text-[#10B981]"></i>'
      : '<span class="h-4 w-4 shrink-0"></span>';

  const items = [];

  // 1. "ทุกบริษัท"
  if (!q || 'ทุกบริษัท'.includes(q) || 'all'.includes(q)) {
    const isAll = state.companyFilter === 'all';
    items.push(`
      <button
        type="button"
        role="option"
        aria-selected="${isAll ? 'true' : 'false'}"
        data-company-id="all"
        class="${optionRowClass(isAll)}"
      >
        <div class="flex min-w-0 items-center gap-2.5">
          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5] dark:bg-emerald-500/15 dark:text-[#10B981]">
            <i data-lucide="layers" class="h-3.5 w-3.5"></i>
          </span>
          <div class="min-w-0">
            <p class="truncate text-xs font-bold text-slate-900 dark:text-white">ทุกบริษัท</p>
            <p class="truncate text-[11px] text-slate-400 dark:text-slate-400">ภาพรวมทั้งหมดในบัญชี</p>
          </div>
        </div>
        <div class="flex shrink-0 items-center gap-1.5">
          <span class="tabular-nums rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-700/80 dark:text-slate-300">${totalProjects}</span>
          ${checkIcon(isAll)}
        </div>
      </button>
    `);
  }

  // 2. User companies
  const filteredCompanies = q
    ? companies.filter(
        (c) =>
          (c.name || '').toLowerCase().includes(q) || (c.note || '').toLowerCase().includes(q)
      )
    : companies;

  if (filteredCompanies.length > 0) {
    items.push(`
      <div class="px-2.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        บริษัทของคุณ (${filteredCompanies.length})
      </div>
    `);

    for (const company of filteredCompanies) {
      const isActive = state.companyFilter === company.id;
      const count = company.metrics?.projectCount ?? 0;
      const safeColor = /^#[0-9A-Fa-f]{6}$/.test(company.color || '') ? company.color : '#4F46E5';
      items.push(`
        <button
          type="button"
          role="option"
          aria-selected="${isActive ? 'true' : 'false'}"
          data-company-id="${escapeHtml(company.id)}"
          class="${optionRowClass(isActive)}"
        >
          <div class="flex min-w-0 items-center gap-2.5">
            <span
              class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white shadow-sm"
              style="background-color: ${safeColor}"
            >
              <i data-lucide="building-2" class="h-3.5 w-3.5"></i>
            </span>
            <div class="min-w-0">
              <p class="truncate text-xs font-bold text-slate-900 dark:text-white">${escapeHtml(company.name)}</p>
              ${
                company.note
                  ? `<p class="truncate text-[11px] text-slate-400 dark:text-slate-400">${escapeHtml(company.note)}</p>`
                  : ''
              }
            </div>
          </div>
          <div class="flex shrink-0 items-center gap-1.5">
            <span class="tabular-nums rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-700/80 dark:text-slate-300">${count}</span>
            ${checkIcon(isActive)}
          </div>
        </button>
      `);
    }
  } else if (q) {
    items.push(`
      <p class="px-3 py-4 text-center text-xs text-slate-400 dark:text-slate-500">
        ไม่พบบริษัทที่ตรงกับ "${escapeHtml(searchTerm)}"
      </p>
    `);
  }

  // 3. "ไม่ระบุบริษัท" option (only shown when unassigned projects exist alongside companies, or currently active)
  if (
    unassignedCount > 0 &&
    (companies.length > 0 || state.companyFilter === 'unassigned') &&
    (!q || 'ไม่ระบุบริษัท'.includes(q))
  ) {
    const isUnassigned = state.companyFilter === 'unassigned';
    items.push(`
      <div class="my-1 border-t border-slate-100 dark:border-slate-700/70"></div>
      <button
        type="button"
        role="option"
        aria-selected="${isUnassigned ? 'true' : 'false'}"
        data-company-id="unassigned"
        class="${optionRowClass(isUnassigned)}"
      >
        <div class="flex min-w-0 items-center gap-2.5">
          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300">
            <i data-lucide="folder" class="h-3.5 w-3.5"></i>
          </span>
          <div class="min-w-0">
            <p class="truncate text-xs font-bold text-slate-700 dark:text-slate-200">ไม่ระบุบริษัท</p>
            <p class="truncate text-[11px] text-slate-400 dark:text-slate-400">โปรเจกต์ที่ยังไม่จัดหมวดบริษัท</p>
          </div>
        </div>
        <div class="flex shrink-0 items-center gap-1.5">
          <span class="tabular-nums rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-700/80 dark:text-slate-300">${unassignedCount}</span>
          ${checkIcon(isUnassigned)}
        </div>
      </button>
    `);
  }

  listContainer.innerHTML = items.join('');
  refreshIcons();
}

function renderCompanyBar() {
  const triggerBadge = document.getElementById('company-trigger-badge');
  const triggerName = document.getElementById('company-trigger-name');
  const triggerCount = document.getElementById('company-trigger-count');
  const searchWrap = document.getElementById('company-dropdown-search-wrap');
  const searchInput = document.getElementById('company-dropdown-search');
  const noteEl = document.getElementById('active-company-note');
  const defaultActions = document.getElementById('company-default-actions');
  const activeActions = document.getElementById('company-active-actions');

  const companies = state.summary?.companies || [];
  const totalProjects = state.summary?.projects?.length || 0;
  const unassignedCount = state.summary?.unassignedProjectsCount || 0;
  const activeCompany = getActiveCompany();

  // 1. Update Dropdown Trigger appearance
  if (activeCompany) {
    const safeColor = /^#[0-9A-Fa-f]{6}$/.test(activeCompany.color || '')
      ? activeCompany.color
      : '#4F46E5';
    const count = activeCompany.metrics?.projectCount ?? 0;
    if (triggerBadge) {
      triggerBadge.style.backgroundColor = safeColor;
      triggerBadge.className =
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow-sm';
      triggerBadge.innerHTML = '<i data-lucide="building-2" class="h-4 w-4"></i>';
    }
    if (triggerName) triggerName.textContent = activeCompany.name;
    if (triggerCount) triggerCount.textContent = `${count} โปรเจกต์`;
  } else if (state.companyFilter === 'unassigned') {
    if (triggerBadge) {
      triggerBadge.style.backgroundColor = '';
      triggerBadge.className =
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200/80 text-slate-600 shadow-sm dark:bg-slate-700 dark:text-slate-200';
      triggerBadge.innerHTML = '<i data-lucide="folder" class="h-4 w-4"></i>';
    }
    if (triggerName) triggerName.textContent = 'ไม่ระบุบริษัท';
    if (triggerCount) triggerCount.textContent = `${unassignedCount} โปรเจกต์`;
  } else {
    if (triggerBadge) {
      triggerBadge.style.backgroundColor = '';
      triggerBadge.className =
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5] shadow-sm dark:bg-emerald-500/15 dark:text-[#10B981]';
      triggerBadge.innerHTML = '<i data-lucide="layers" class="h-4 w-4"></i>';
    }
    if (triggerName) triggerName.textContent = 'ทุกบริษัท';
    if (triggerCount) triggerCount.textContent = `${totalProjects} โปรเจกต์`;
  }

  // 2. Toggle search input visibility inside dropdown (when 5+ companies)
  if (searchWrap) {
    searchWrap.classList.toggle('hidden', companies.length < 5);
  }

  // 3. Render dropdown option rows (preserving any live filter text)
  renderCompanyDropdownOptions(searchInput?.value || '');

  // 4. Optional Company Note & Right-Side Contextual Actions
  if (noteEl) {
    if (activeCompany?.note) {
      noteEl.textContent = activeCompany.note;
      noteEl.classList.remove('hidden');
    } else {
      noteEl.textContent = '';
      noteEl.classList.add('hidden');
    }
  }

  if (defaultActions && activeActions) {
    const showActiveActions = Boolean(activeCompany);
    defaultActions.classList.toggle('hidden', showActiveActions);
    activeActions.classList.toggle('hidden', !showActiveActions);
    activeActions.classList.toggle('flex', showActiveActions);
  }
}

function renderFinancialScopeLabels() {
  const chartSub = document.getElementById('chart-scope-subtitle');
  const recentSub = document.getElementById('recent-expenses-subtitle');
  const activeCompany = getActiveCompany();

  if (activeCompany) {
    if (chartSub) chartSub.textContent = `ยอดเบิกจ่ายสะสมในบริษัท "${activeCompany.name}"`;
    if (recentSub) {
      recentSub.textContent = `5 รายการล่าสุดในบริษัท "${activeCompany.name}" · คลิกเพื่อเปิดดูในโปรเจกต์`;
    }
  } else if (state.companyFilter === 'unassigned') {
    if (chartSub) chartSub.textContent = 'ยอดเบิกจ่ายสะสมจากโปรเจกต์ที่ยังไม่ระบุบริษัท';
    if (recentSub) {
      recentSub.textContent = '5 รายการล่าสุด (ไม่ระบุบริษัท) · คลิกเพื่อเปิดดูในโปรเจกต์';
    }
  } else {
    if (chartSub) chartSub.textContent = 'ยอดเบิกจ่ายสะสมจากทุกโปรเจกต์';
    if (recentSub) recentSub.textContent = '5 รายการล่าสุดจากทุกโปรเจกต์ · คลิกเพื่อเปิดดูในโปรเจกต์';
  }
}

function renderKpis(kpis) {

  // Card 1: Active Projects
  const activeCountEl = document.getElementById('kpi-active-count');
  const activeSubEl = document.getElementById('kpi-active-subtitle');
  if (activeCountEl) activeCountEl.textContent = String(kpis.activeProjectsCount);
  if (activeSubEl) {
    const holdSuffix =
      kpis.onHoldProjectsCount > 0 ? ` · พักไว้ ${kpis.onHoldProjectsCount}` : '';
    activeSubEl.innerHTML = `
      <span class="inline-block h-2 w-2 rounded-full bg-emerald-500"></span>
      <span class="tabular-nums">เสร็จแล้ว ${kpis.completedProjectsCount} โปรเจกต์${holdSuffix}</span>
    `;
  }

  // Card 2: Blocked Tasks (Clickable Filter)
  const blockedCard = document.getElementById('kpi-blocked-card');
  const blockedCountEl = document.getElementById('kpi-blocked-count');
  const blockedSubEl = document.getElementById('kpi-blocked-subtitle');
  const blockedIconWrap = document.getElementById('kpi-blocked-icon-wrap');

  const count = kpis.blockedTasksCount || 0;
  if (blockedCountEl) {
    blockedCountEl.textContent = String(count);
    blockedCountEl.className = `tabular-nums text-2xl font-extrabold tracking-tight sm:text-3xl ${
      count > 0
        ? 'text-red-600 dark:text-red-400'
        : 'text-emerald-600 dark:text-emerald-400'
    }`;
  }

  if (blockedIconWrap) {
    blockedIconWrap.className = `flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition group-hover:scale-105 sm:h-10 sm:w-10 ${
      count > 0
        ? 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400'
        : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
    }`;
  }

  if (blockedSubEl) {
    if (count > 0) {
      blockedSubEl.className =
        'mt-2.5 flex items-center justify-between gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 sm:mt-3 sm:text-xs';
      blockedSubEl.innerHTML = `
        <span class="tabular-nums truncate">ใน ${kpis.projectsWithBlockedCount} โปรเจกต์ · แตะกรอง</span>
        <i data-lucide="arrow-up-right" class="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"></i>
      `;
    } else {
      blockedSubEl.className =
        'mt-2.5 flex items-center justify-between gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 sm:mt-3 sm:text-xs';
      blockedSubEl.innerHTML = `
        <span class="truncate">ไม่มีงานติดปัญหา</span>
        <i data-lucide="check-circle-2" class="h-3.5 w-3.5 shrink-0"></i>
      `;
    }
  }

  // Sync mobile bottom dock blocked badge & active indicator
  const dockBlockedBadge = document.getElementById('mobile-dock-blocked-badge');
  const dockBlockedBtn = document.getElementById('mobile-dock-blocked-btn');
  if (dockBlockedBadge) {
    dockBlockedBadge.textContent = count > 99 ? '99+' : String(count);
    dockBlockedBadge.classList.toggle('hidden', count === 0);
  }
  if (dockBlockedBtn) {
    const isBlockedActive = state.statusFilter === 'blocked';
    dockBlockedBtn.classList.toggle('text-red-600', isBlockedActive);
    dockBlockedBtn.classList.toggle('dark:text-red-400', isBlockedActive);
    dockBlockedBtn.classList.toggle('bg-red-50/80', isBlockedActive);
    dockBlockedBtn.classList.toggle('dark:bg-red-500/10', isBlockedActive);
  }

  if (blockedCard) {
    const isBlockedFilterActive = state.statusFilter === 'blocked';
    blockedCard.classList.toggle('ring-2', isBlockedFilterActive);
    blockedCard.classList.toggle('ring-red-500', isBlockedFilterActive);
    blockedCard.classList.toggle('border-red-300', isBlockedFilterActive);
  }

  // Card 3: Total Combined Active Budget
  const totalBudgetEl = document.getElementById('kpi-total-budget');
  const budgetSubEl = document.getElementById('kpi-budget-subtitle');
  if (totalBudgetEl) totalBudgetEl.textContent = formatTHB(kpis.totalActiveBudget);
  if (budgetSubEl) {
    budgetSubEl.textContent = `งบโปรเจกต์ทั้งหมด (รวมเสร็จแล้ว) ${formatTHB(kpis.totalPortfolioBudget)}`;
  }

  // Card 4: Spent & Remaining + Progress Bar
  const spentEl = document.getElementById('kpi-total-spent');
  const utilBadgeEl = document.getElementById('kpi-utilization-badge');
  const utilBarEl = document.getElementById('kpi-utilization-bar');
  const remEl = document.getElementById('kpi-total-remaining');

  const budgetVisuals = getBudgetVisuals(
    kpis.activeBudgetStatus,
    kpis.totalActiveSpent,
    kpis.totalActiveBudget
  );

  if (spentEl) spentEl.textContent = formatTHB(kpis.totalActiveSpent);
  if (utilBadgeEl) {
    utilBadgeEl.textContent = formatPercent(kpis.activeUtilizationPercent);
    utilBadgeEl.className = `tabular-nums rounded-full px-2 py-0.5 text-xs font-bold ${budgetVisuals.pillClass}`;
  }
  if (utilBarEl) {
    utilBarEl.style.width = `${Math.min(100, Math.max(0, kpis.activeUtilizationPercent))}%`;
    utilBarEl.className = `progress-fill h-full rounded-full ${budgetVisuals.barClass}`;
  }
  if (remEl) {
    remEl.textContent =
      kpis.totalActiveRemaining < 0
        ? `เกินงบ ${formatTHB(Math.abs(kpis.totalActiveRemaining))}`
        : formatTHB(kpis.totalActiveRemaining);
    remEl.className = `tabular-nums font-bold ${
      kpis.totalActiveRemaining < 0
        ? 'text-red-600 dark:text-red-400'
        : kpis.activeBudgetStatus === 'warning'
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-emerald-600 dark:text-emerald-400'
    }`;
  }
}

function renderFilterPillsAndControls(counts = {}) {
  const pills = document.querySelectorAll('#status-filter-pills .filter-pill');

  pills.forEach((pill) => {
    const status = pill.dataset.status;
    const isActive = state.statusFilter === status;
    const countSpan = pill.querySelector('[data-count]');
    if (countSpan) countSpan.textContent = String(counts[status] ?? 0);

    if (isActive) {
      pill.className =
        'filter-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition sm:py-1.5 sm:text-sm bg-[#4F46E5] text-white shadow-sm dark:bg-[#10B981] dark:text-slate-950';
      if (countSpan) {
        countSpan.className =
          'tabular-nums rounded-full bg-white/20 px-1.5 py-0.5 text-[11px] font-bold text-white dark:bg-slate-950/20 dark:text-slate-950';
      }
    } else {
      pill.className =
        'filter-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition sm:py-1.5 sm:text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800';
      if (countSpan) {
        countSpan.className =
          'tabular-nums rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400';
      }
    }
  });

  // View Mode Toggle
  const gridBtn = document.getElementById('view-grid-btn');
  const tableBtn = document.getElementById('view-table-btn');
  const activeToggle =
    'inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1 text-xs font-bold transition bg-white text-slate-900 shadow-sm dark:bg-[#1E293B] dark:text-white';
  const inactiveToggle =
    'inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1 text-xs font-semibold transition text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200';

  if (gridBtn) gridBtn.className = state.viewMode === 'grid' ? activeToggle : inactiveToggle;
  if (tableBtn) tableBtn.className = state.viewMode === 'table' ? activeToggle : inactiveToggle;

  // Sort select sync
  const sortSelect = document.getElementById('project-sort-select');
  if (sortSelect && sortSelect.value !== state.sortBy) {
    sortSelect.value = state.sortBy;
  }

  // Search / Active Filter Banner
  const banner = document.getElementById('search-banner');
  const bannerText = document.getElementById('search-banner-text');
  const q = state.searchQuery.trim();
  if (banner && bannerText) {
    if (q) {
      const visible = getVisibleProjects();
      banner.classList.remove('hidden');
      bannerText.textContent = `ผลการค้นหา "${q}" — พบ ${visible.length} โปรเจกต์ที่เกี่ยวข้อง`;
    } else {
      banner.classList.add('hidden');
    }
  }
}

function buildAlertBadgesHtml(project) {
  const m = project.metrics;
  const pills = [];

  if (m.blockedTasks > 0) {
    pills.push(`
      <span class="tabular-nums inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700 ring-1 ring-inset ring-red-600/20 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30">
        <i data-lucide="alert-circle" class="h-3.5 w-3.5"></i>
        ค้าง ${m.blockedTasks} รายการ
      </span>
    `);
  }

  const deadlineAlert = getDeadlineAlertInfo(project);
  if (deadlineAlert) {
    pills.push(`
      <span class="tabular-nums inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${deadlineAlert.pillClass}">
        <i data-lucide="clock" class="h-3.5 w-3.5"></i>
        ${escapeHtml(deadlineAlert.label)}
      </span>
    `);
  }

  // If search matched an expense inside this project, surface a concise indicator
  const matchedExpenses = getMatchingExpensesForProject(project.id);
  if (matchedExpenses.length > 0 && state.searchQuery.trim()) {
    pills.push(`
      <span class="tabular-nums inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-[#4F46E5] dark:bg-emerald-500/15 dark:text-[#10B981]">
        <i data-lucide="receipt" class="h-3 w-3"></i>
        พบค่าใช้จ่าย ${matchedExpenses.length} รายการ
      </span>
    `);
  }

  if (pills.length === 0) {
    const deadlineText = project.deadline
      ? project.status === 'completed'
        ? `ปิดโปรเจกต์แล้ว · เดดไลน์ ${formatThaiDate(project.deadline)}`
        : `เดดไลน์ ${formatThaiDate(project.deadline)}`
      : 'ไม่ได้กำหนดเดดไลน์';
    return `
      <span class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 dark:text-slate-400">
        <i data-lucide="calendar" class="h-3.5 w-3.5"></i>
        <span>${escapeHtml(deadlineText)}</span>
      </span>
    `;
  }

  return pills.join('');
}

function renderProjectsList() {
  const projects = getVisibleProjects();
  const gridView = document.getElementById('projects-grid-view');
  const tableView = document.getElementById('projects-table-view');
  const tableBody = document.getElementById('projects-table-body');
  const emptyState = document.getElementById('projects-empty-state');

  if (!gridView || !tableView || !tableBody || !emptyState) return;

  if (projects.length === 0) {
    gridView.classList.add('hidden');
    tableView.classList.add('hidden');
    emptyState.classList.remove('hidden');

    const totalOwned = state.summary?.projects?.length || 0;
    const activeCompany = getActiveCompany();
    const isBrandNewAccount = totalOwned === 0;
    const emptyTitle = document.getElementById('empty-state-title');
    const emptySubtitle = document.getElementById('empty-state-subtitle');
    const emptyResetBtn = document.getElementById('empty-reset-btn');

    if (isBrandNewAccount) {
      if (emptyTitle) {
        emptyTitle.textContent = activeCompany
          ? `ยังไม่มีโปรเจกต์ในบริษัท "${activeCompany.name}"`
          : 'ยังไม่มีโปรเจกต์ในบัญชีนี้';
      }
      if (emptySubtitle) {
        const emailLabel = state.user?.email ? ` (${state.user.email})` : '';
        emptySubtitle.textContent = activeCompany
          ? `กดปุ่ม "+ เพิ่มโปรเจกต์ใหม่" เพื่อเริ่มสร้างโปรเจกต์แรกภายใต้บริษัท "${activeCompany.name}"`
          : `พื้นที่ทำงานของคุณ${emailLabel} พร้อมใช้งานแล้ว กดปุ่ม "+ เพิ่มโปรเจกต์ใหม่" เพื่อเริ่มสร้างโปรเจกต์แรกของคุณ`;
      }
      emptyResetBtn?.classList.add('hidden');
    } else if (activeCompany && state.statusFilter === 'all' && !state.searchQuery.trim()) {
      if (emptyTitle) emptyTitle.textContent = `ยังไม่มีโปรเจกต์ในบริษัท "${activeCompany.name}"`;
      if (emptySubtitle) {
        emptySubtitle.textContent =
          'กดปุ่ม "+ เพิ่มโปรเจกต์ใหม่" เพื่อสร้างโปรเจกต์ในบริษัทนี้ หรือสลับกลับไปดูทุกบริษัท';
      }
      emptyResetBtn?.classList.remove('hidden');
    } else {
      if (emptyTitle) emptyTitle.textContent = 'ไม่พบโปรเจกต์ที่ตรงกับเงื่อนไข';
      if (emptySubtitle) {
        emptySubtitle.textContent = 'ลองเปลี่ยนตัวกรองบริษัท/สถานะ ล้างคำค้นหา หรือสร้างโปรเจกต์ใหม่';
      }
      emptyResetBtn?.classList.remove('hidden');
    }
    return;
  }

  emptyState.classList.add('hidden');

  if (state.viewMode === 'table') {
    gridView.classList.add('hidden');
    tableView.classList.remove('hidden');
    tableBody.innerHTML = projects.map(renderProjectTableRow).join('');
  } else {
    tableView.classList.add('hidden');
    gridView.classList.remove('hidden');
    gridView.innerHTML = projects.map(renderProjectCard).join('');
  }
}

/**
 * Clean 5-Element Project Card:
 * 1. Header: Project Name + Status Badge
 * 2. Task Progress Bar: % + "เสร็จ X/Y งาน"
 * 3. Budget Progress Bar: "ใช้ไป ฿X / ฿Y" with dynamic thresholds (Amber 80-99%, Red 100%+ "เกินงบ")
 * 4. Alert Indicator: Red/Amber pill for blocked tasks / approaching deadline
 * 5. Footer Action: Whole card clickable + "ดูรายละเอียด"
 */
function renderProjectCard(project) {
  const m = project.metrics;
  const statusMeta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.active;
  const budgetVis = getBudgetVisuals(m.budgetStatus, m.totalSpent, project.budget);
  const taskBarClass =
    m.progressPercent >= 100
      ? 'bg-[#10B981]'
      : 'bg-[#4F46E5] dark:bg-[#10B981]';

  const overBudgetBadge =
    m.budgetStatus === 'over'
      ? `<span class="tabular-nums ml-1.5 inline-flex items-center rounded-md bg-red-100 px-1.5 py-0.5 text-[10px] font-extrabold text-red-700 dark:bg-red-500/20 dark:text-red-300">${budgetVis.shortLabel} ${formatPercent(m.budgetPercent)}</span>`
      : m.budgetStatus === 'warning'
        ? `<span class="tabular-nums ml-1.5 inline-flex items-center rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">${formatPercent(m.budgetPercent)}</span>`
        : `<span class="tabular-nums ml-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-400">${formatPercent(m.budgetPercent)}</span>`;

  const cardBorderHighlight =
    m.budgetStatus === 'over'
      ? 'border-red-200/90 hover:border-red-400 dark:border-red-500/35 dark:hover:border-red-400'
      : 'border-[#E2E8F0] hover:border-indigo-300 dark:border-[#334155] dark:hover:border-emerald-500/60';

  const safeCompanyColor = /^#[0-9A-Fa-f]{6}$/.test(project.companyColor || '')
    ? project.companyColor
    : '#4F46E5';
  const companyTagHtml = project.companyName
    ? `<span class="mb-1 inline-flex max-w-full items-center gap-1.5 rounded-md bg-slate-100/90 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
         <span class="h-1.5 w-1.5 shrink-0 rounded-full" style="background-color: ${safeCompanyColor}"></span>
         <span class="truncate">${escapeHtml(project.companyName)}</span>
       </span>`
    : '';

  return `
    <article
      data-open-project="${escapeHtml(project.id)}"
      tabindex="0"
      role="button"
      class="group flex cursor-pointer flex-col justify-between rounded-2xl border bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-cardHover focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] dark:bg-[#1E293B] dark:focus-visible:ring-[#10B981] ${cardBorderHighlight}"
    >
      <div class="space-y-4">
        <!-- 1. Header: Company Tag + Project Name + Status Badge -->
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 flex-1">
            ${companyTagHtml}
            <h3 class="line-clamp-2 text-[15px] font-bold leading-snug text-slate-900 transition-colors group-hover:text-[#4F46E5] dark:text-white dark:group-hover:text-[#10B981]">
              ${escapeHtml(project.name)}
            </h3>
          </div>
          <span class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${statusMeta.badgeClass}">
            <span class="h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}"></span>
            ${escapeHtml(statusMeta.label)}
          </span>
        </div>

        <!-- 2. Task Progress Bar -->
        <div>
          <div class="mb-1.5 flex items-center justify-between text-xs">
            <span class="font-medium text-slate-500 dark:text-slate-400">ความคืบหน้างาน</span>
            <span class="tabular-nums font-bold text-slate-800 dark:text-slate-100">
              เสร็จ ${m.doneTasks}/${m.totalTasks} งาน
              <span class="ml-1 text-slate-400 dark:text-slate-400">(${m.progressPercent}%)</span>
            </span>
          </div>
          <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700/80">
            <div class="progress-fill h-full rounded-full ${taskBarClass}" style="width: ${m.progressPercent}%"></div>
          </div>
        </div>

        <!-- 3. Budget Progress Bar -->
        <div>
          <div class="mb-1.5 flex items-center justify-between gap-2 text-xs">
            <span class="font-medium text-slate-500 dark:text-slate-400">งบประมาณ</span>
            <div class="tabular-nums flex items-center text-right font-bold ${budgetVis.textClass}">
              <span>ใช้ไป ${formatTHB(m.totalSpent)} <span class="font-medium text-slate-400 dark:text-slate-400">/ ${formatTHB(project.budget)}</span></span>
              ${overBudgetBadge}
            </div>
          </div>
          <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700/80">
            <div class="progress-fill h-full rounded-full ${budgetVis.barClass}" style="width: ${Math.min(100, m.budgetPercent)}%"></div>
          </div>
        </div>

        <!-- 4. Alert Indicator -->
        <div class="flex min-h-[26px] flex-wrap items-center gap-1.5">
          ${buildAlertBadgesHtml(project)}
        </div>
      </div>

      <!-- 5. Footer Action -->
      <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs dark:border-slate-700/70">
        <span class="text-slate-400 dark:text-slate-400">
          อัปเดต ${escapeHtml(formatRelativeTime(project.updatedAt))}
        </span>
        <span class="inline-flex items-center gap-1 font-bold text-[#4F46E5] transition-transform group-hover:translate-x-0.5 dark:text-[#10B981]">
          <span>ดูรายละเอียด</span>
          <i data-lucide="arrow-right" class="h-3.5 w-3.5"></i>
        </span>
      </div>
    </article>
  `;
}

function renderProjectTableRow(project) {
  const m = project.metrics;
  const statusMeta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.active;
  const budgetVis = getBudgetVisuals(m.budgetStatus, m.totalSpent, project.budget);
  const taskBarClass =
    m.progressPercent >= 100
      ? 'bg-[#10B981]'
      : 'bg-[#4F46E5] dark:bg-[#10B981]';

  const safeCompanyColor = /^#[0-9A-Fa-f]{6}$/.test(project.companyColor || '')
    ? project.companyColor
    : '#4F46E5';
  const companySubHtml = project.companyName
    ? `<span class="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300"><span class="h-1.5 w-1.5 rounded-full" style="background-color: ${safeCompanyColor}"></span>${escapeHtml(project.companyName)}</span> · `
    : '';

  return `
    <tr
      data-open-project="${escapeHtml(project.id)}"
      class="cursor-pointer transition-colors hover:bg-slate-50/90 dark:hover:bg-slate-800/60"
    >
      <td class="px-4 py-3.5">
        <div class="max-w-xs">
          <p class="truncate font-bold text-slate-900 dark:text-white">${escapeHtml(project.name)}</p>
          <p class="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-400">${companySubHtml}${escapeHtml(project.category || 'ทั่วไป')}</p>
        </div>
      </td>
      <td class="whitespace-nowrap px-4 py-3.5">
        <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${statusMeta.badgeClass}">
          <span class="h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}"></span>
          ${escapeHtml(statusMeta.label)}
        </span>
      </td>
      <td class="whitespace-nowrap px-4 py-3.5">
        <div class="w-32">
          <div class="tabular-nums mb-1 flex items-center justify-between text-xs font-semibold">
            <span class="text-slate-700 dark:text-slate-200">${m.doneTasks}/${m.totalTasks} งาน</span>
            <span class="text-slate-500 dark:text-slate-400">${m.progressPercent}%</span>
          </div>
          <div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
            <div class="progress-fill h-full rounded-full ${taskBarClass}" style="width: ${m.progressPercent}%"></div>
          </div>
        </div>
      </td>
      <td class="whitespace-nowrap px-4 py-3.5">
        <div class="w-44">
          <div class="tabular-nums mb-1 flex items-center justify-between text-xs">
            <span class="font-bold ${budgetVis.textClass}">${formatTHB(m.totalSpent)}</span>
            <span class="text-slate-400 dark:text-slate-400">/ ${formatTHB(project.budget)} (${formatPercent(m.budgetPercent)})</span>
          </div>
          <div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
            <div class="progress-fill h-full rounded-full ${budgetVis.barClass}" style="width: ${Math.min(100, m.budgetPercent)}%"></div>
          </div>
        </div>
      </td>
      <td class="px-4 py-3.5">
        <div class="flex flex-wrap items-center gap-1.5">
          ${buildAlertBadgesHtml(project)}
        </div>
      </td>
      <td class="whitespace-nowrap px-4 py-3.5 text-right">
        <span class="inline-flex items-center gap-1 text-xs font-bold text-[#4F46E5] dark:text-[#10B981]">
          <span>ดูรายละเอียด</span>
          <i data-lucide="chevron-right" class="h-3.5 w-3.5"></i>
        </span>
      </td>
    </tr>
  `;
}

function renderRecentExpenses(list = []) {
  const container = document.getElementById('recent-expenses-list');
  if (!container) return;

  if (list.length === 0) {
    container.innerHTML = `
      <div class="py-10 text-center text-sm text-slate-400 dark:text-slate-500">
        ยังไม่มีรายการเบิกจ่ายล่าสุด
      </div>
    `;
    return;
  }

  container.innerHTML = list
    .map((exp) => {
      const catMeta = CATEGORY_META[exp.category] || CATEGORY_META['อื่นๆ'];
      const safeCompanyColor = /^#[0-9A-Fa-f]{6}$/.test(exp.companyColor || '')
        ? exp.companyColor
        : '#4F46E5';
      const companyBadge = exp.companyName
        ? `<span class="inline-flex max-w-[130px] items-center gap-1 truncate rounded-md bg-slate-100/90 px-2 py-0.5 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
             <span class="h-1.5 w-1.5 shrink-0 rounded-full" style="background-color: ${safeCompanyColor}"></span>
             <span class="truncate">${escapeHtml(exp.companyName)}</span>
           </span>`
        : '';
      return `
        <button
          type="button"
          data-open-project-budget="${escapeHtml(exp.projectId)}"
          class="group flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-slate-50/80 dark:hover:bg-slate-800/50 rounded-xl px-2 -mx-2"
        >
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <p class="truncate text-sm font-bold text-slate-800 group-hover:text-[#4F46E5] dark:text-slate-100 dark:group-hover:text-[#10B981]">
                ${escapeHtml(exp.title)}
              </p>
            </div>
            <div class="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              ${companyBadge}
              <span class="max-w-[200px] truncate rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                ${escapeHtml(exp.projectName)}
              </span>
              <span class="rounded-md px-2 py-0.5 font-semibold ${catMeta.badgeClass}">
                ${escapeHtml(exp.category)}
              </span>
              <span class="tabular-nums text-slate-400 dark:text-slate-400">
                · ${escapeHtml(formatThaiDate(exp.date))}
              </span>
            </div>
          </div>
          <div class="tabular-nums shrink-0 text-right">
            <span class="text-sm font-extrabold text-slate-900 dark:text-white">
              ${formatTHB(exp.amount)}
            </span>
          </div>
        </button>
      `;
    })
    .join('');
}
