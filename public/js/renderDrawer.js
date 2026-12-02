/**
 * Project Detail Slide-over Drawer Renderer:
 * - Header with Inline Status Switcher, Edit & Delete actions
 * - Tab 1: Tasks & Milestones (Auto-grouped: Blocked pinned top -> In Progress -> Done)
 * - Tab 2: Budget & Expenses (3 mini KPI cards + Full Expense Log Table)
 */
import { state } from './state.js';
import {
  CATEGORY_META,
  PRIORITY_META,
  PROJECT_STATUS_META,
  escapeHtml,
  formatPercent,
  formatTHB,
  formatThaiDate,
  getBudgetVisuals,
  getDeadlineAlertInfo,
  refreshIcons
} from './format.js';

export function openDrawerShell() {
  const root = document.getElementById('drawer-root');
  if (!root) return;
  root.classList.add('drawer-open');
  root.classList.remove('pointer-events-none');
  root.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

export function closeDrawerShell() {
  const root = document.getElementById('drawer-root');
  if (!root) return;
  root.classList.remove('drawer-open');
  root.classList.add('pointer-events-none');
  root.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

export function renderDrawer() {
  const detail = state.activeProjectDetail;
  if (!detail || !detail.project) return;

  const { project, tasks, expenses } = detail;
  const m = project.metrics;

  // Header metadata & Company › Project breadcrumb
  const companyBreadcrumb = document.getElementById('drawer-company-breadcrumb');
  const catEl = document.getElementById('drawer-project-category');
  const deadlineEl = document.getElementById('drawer-project-deadline');
  const nameEl = document.getElementById('drawer-project-name');
  const descEl = document.getElementById('drawer-project-desc');
  const statusSelect = document.getElementById('drawer-status-select');

  if (companyBreadcrumb) {
    if (project.companyName && project.companyId) {
      const safeColor = /^#[0-9A-Fa-f]{6}$/.test(project.companyColor || '')
        ? project.companyColor
        : '#4F46E5';
      companyBreadcrumb.dataset.companyId = project.companyId;
      companyBreadcrumb.innerHTML = `
        <span class="h-2 w-2 shrink-0 rounded-full" style="background-color: ${safeColor}"></span>
        <span class="truncate">${escapeHtml(project.companyName)}</span>
      `;
    } else {
      companyBreadcrumb.dataset.companyId = 'unassigned';
      companyBreadcrumb.innerHTML = `
        <i data-lucide="building-2" class="h-3 w-3 shrink-0 opacity-60"></i>
        <span class="truncate text-slate-500 dark:text-slate-400">ไม่ระบุบริษัท</span>
      `;
    }
  }

  if (catEl) catEl.textContent = project.category || 'ทั่วไป';
  if (nameEl) nameEl.textContent = project.name;
  if (descEl) {
    descEl.textContent = project.description || '';
    descEl.classList.toggle('hidden', !project.description);
  }

  if (deadlineEl) {
    const alertInfo = getDeadlineAlertInfo(project);
    if (alertInfo) {
      deadlineEl.innerHTML = `
        <span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${alertInfo.pillClass}">
          <i data-lucide="clock" class="h-3 w-3"></i>
          ${escapeHtml(alertInfo.label)} (${formatThaiDate(project.deadline)})
        </span>
      `;
    } else if (project.deadline) {
      deadlineEl.innerHTML = `
        <i data-lucide="calendar" class="h-3.5 w-3.5"></i>
        <span>เดดไลน์ ${formatThaiDate(project.deadline)}</span>
      `;
    } else {
      deadlineEl.innerHTML = '';
    }
  }

  if (statusSelect) {
    statusSelect.value = project.status;
    const statusMeta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.active;
    statusSelect.className = `rounded-xl border px-3 py-1.5 text-xs font-bold transition focus:outline-none focus:ring-2 ${statusMeta.selectClass}`;
  }

  // Tab Badges & Active Tab Styles
  const tasksBadge = document.getElementById('drawer-tab-tasks-badge');
  const budgetBadge = document.getElementById('drawer-tab-budget-badge');
  const budgetVis = getBudgetVisuals(m.budgetStatus, m.totalSpent, project.budget);

  if (tasksBadge) {
    tasksBadge.textContent = `${m.doneTasks}/${m.totalTasks}`;
  }
  if (budgetBadge) {
    budgetBadge.textContent = formatPercent(m.budgetPercent);
    budgetBadge.className = `tabular-nums rounded-full px-2 py-0.5 text-xs font-bold ${budgetVis.pillClass}`;
  }

  syncDrawerTabs();
  renderDrawerTasksTab(project, tasks);
  renderDrawerBudgetTab(project, expenses);
  refreshIcons();
}

export function syncDrawerTabs() {
  const isTasks = state.drawerTab === 'tasks';
  const tasksTabBtn = document.getElementById('drawer-tab-tasks');
  const budgetTabBtn = document.getElementById('drawer-tab-budget');
  const tasksPanel = document.getElementById('drawer-panel-tasks');
  const budgetPanel = document.getElementById('drawer-panel-budget');

  const activeBtnCls =
    'drawer-tab-btn relative inline-flex items-center justify-center gap-1.5 border-b-2 border-[#4F46E5] px-2 py-3 text-xs font-bold text-[#4F46E5] dark:border-[#10B981] dark:text-[#10B981] sm:justify-start sm:gap-2 sm:px-4 sm:text-sm';
  const inactiveBtnCls =
    'drawer-tab-btn relative inline-flex items-center justify-center gap-1.5 border-b-2 border-transparent px-2 py-3 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 sm:justify-start sm:gap-2 sm:px-4 sm:text-sm';

  if (tasksTabBtn) tasksTabBtn.className = isTasks ? activeBtnCls : inactiveBtnCls;
  if (budgetTabBtn) budgetTabBtn.className = !isTasks ? activeBtnCls : inactiveBtnCls;
  if (tasksPanel) tasksPanel.classList.toggle('hidden', !isTasks);
  if (budgetPanel) budgetPanel.classList.toggle('hidden', isTasks);
}

function renderDrawerTasksTab(project, tasks) {
  const m = project.metrics;
  const progressLabel = document.getElementById('drawer-progress-label');
  const progressBar = document.getElementById('drawer-progress-bar');
  const container = document.getElementById('drawer-tasks-container');

  if (progressLabel) {
    progressLabel.textContent = `${m.progressPercent}% (เสร็จ ${m.doneTasks}/${m.totalTasks} งาน)`;
  }
  if (progressBar) {
    progressBar.style.width = `${m.progressPercent}%`;
    progressBar.className = `progress-fill h-full rounded-full ${
      m.progressPercent >= 100 ? 'bg-[#10B981]' : 'bg-[#4F46E5] dark:bg-[#10B981]'
    }`;
  }

  if (!container) return;

  if (!tasks.length) {
    container.innerHTML = `
      <div class="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-[#1E293B]/50 dark:text-slate-400">
        ยังไม่มีรายการงานในโปรเจกต์นี้ เพิ่มงานย่อยแรกได้จากช่องด้านบนเลย
      </div>
    `;
    return;
  }

  const priorityRank = { high: 0, medium: 1, low: 2 };
  const sortByPriority = (a, b) =>
    (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1);

  const blockedTasks = tasks.filter((t) => t.status === 'blocked').sort(sortByPriority);
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').sort(sortByPriority);
  const doneTasks = tasks.filter((t) => t.status === 'done');

  const sections = [];

  // 1. Pinned Blocked / Pending Section
  if (blockedTasks.length > 0) {
    sections.push(`
      <div class="rounded-2xl border border-red-200/90 bg-red-50/50 p-4 dark:border-red-500/30 dark:bg-red-500/10">
        <div class="mb-3 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="flex h-6 w-6 items-center justify-center rounded-lg bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-400">
              <i data-lucide="alert-triangle" class="h-3.5 w-3.5"></i>
            </span>
            <h3 class="text-sm font-extrabold text-red-700 dark:text-red-300">ติดปัญหา / ค้างอยู่</h3>
            <span class="tabular-nums rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700 dark:bg-red-500/25 dark:text-red-200">${blockedTasks.length}</span>
          </div>
          <span class="text-[11px] font-semibold text-red-600/80 dark:text-red-300/80">ปักหมุดด้านบนสุด</span>
        </div>
        <div class="space-y-2">
          ${blockedTasks.map(renderTaskRow).join('')}
        </div>
      </div>
    `);
  }

  // 2. In Progress Section
  sections.push(`
    <div class="surface-card rounded-2xl p-4">
      <div class="mb-3 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="h-2.5 w-2.5 rounded-full bg-[#4F46E5] dark:bg-[#10B981]"></span>
          <h3 class="text-sm font-bold text-slate-800 dark:text-slate-100">กำลังทำ</h3>
          <span class="tabular-nums rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300">${inProgressTasks.length}</span>
        </div>
      </div>
      ${
        inProgressTasks.length > 0
          ? `<div class="space-y-2">${inProgressTasks.map(renderTaskRow).join('')}</div>`
          : `<p class="py-3 text-center text-xs text-slate-400 dark:text-slate-500">ไม่มีงานที่กำลังทำค้างอยู่</p>`
      }
    </div>
  `);

  // 3. Completed Section (Collapsible with strikethrough)
  if (doneTasks.length > 0) {
    const collapsed = state.completedTasksCollapsed;
    sections.push(`
      <div class="surface-card rounded-2xl p-4 opacity-95">
        <button
          id="toggle-completed-tasks-btn"
          type="button"
          class="flex w-full items-center justify-between text-left"
        >
          <div class="flex items-center gap-2">
            <span class="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
            <h3 class="text-sm font-bold text-slate-600 dark:text-slate-300">เสร็จแล้ว</h3>
            <span class="tabular-nums rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">${doneTasks.length}</span>
          </div>
          <i data-lucide="${collapsed ? 'chevron-right' : 'chevron-down'}" class="h-4 w-4 text-slate-400"></i>
        </button>
        <div class="${collapsed ? 'hidden' : 'mt-3 space-y-2'}">
          ${doneTasks.map(renderTaskRow).join('')}
        </div>
      </div>
    `);
  }

  container.innerHTML = sections.join('');
}

function renderTaskRow(task) {
  const isDone = task.status === 'done';
  const isBlocked = task.status === 'blocked';
  const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;

  const rowSurface = isBlocked
    ? 'border-red-200/80 bg-white dark:border-red-500/30 dark:bg-[#1E293B]'
    : isDone
      ? 'border-transparent bg-slate-50/80 dark:bg-slate-800/40'
      : 'border-[#E2E8F0] bg-white dark:border-[#334155] dark:bg-[#0F172A]/60';

  return `
    <div class="group flex items-start gap-3 rounded-xl border p-3 transition ${rowSurface}">
      <label class="flex cursor-pointer items-center pt-0.5" title="${isDone ? 'ยกเลิกสถานะเสร็จแล้ว' : 'ทำเครื่องหมายว่าเสร็จแล้ว'}">
        <input
          type="checkbox"
          class="task-checkbox"
          data-toggle-task="${escapeHtml(task.id)}"
          ${isDone ? 'checked' : ''}
        />
      </label>

      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <p class="text-sm font-semibold leading-snug ${
            isDone
              ? 'text-slate-400 line-through dark:text-slate-500'
              : 'text-slate-800 dark:text-slate-100'
          }">
            ${escapeHtml(task.title)}
          </p>
          ${
            !isDone
              ? `<span class="rounded-md px-1.5 py-0.5 text-[10px] font-bold ${pMeta.badgeClass}">สำคัญ${pMeta.label}</span>`
              : ''
          }
          ${
            task.dueDate
              ? `<span class="tabular-nums text-[11px] text-slate-400 dark:text-slate-400">กำหนด ${formatThaiDate(task.dueDate)}</span>`
              : ''
          }
        </div>
        ${
          task.note
            ? `<p class="mt-1.5 flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-xs leading-relaxed ${
                isBlocked
                  ? 'bg-amber-50/90 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'bg-slate-100/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }">
                <i data-lucide="${isBlocked ? 'message-square-warning' : 'sticky-note'}" class="mt-0.5 h-3.5 w-3.5 shrink-0"></i>
                <span>${escapeHtml(task.note)}</span>
              </p>`
            : ''
        }
      </div>

      <!-- Task Quick Actions (Touch-friendly targets on mobile) -->
      <div class="flex shrink-0 items-center gap-0.5 sm:gap-1">
        ${
          !isDone
            ? `<button
                type="button"
                data-flag-task="${escapeHtml(task.id)}"
                title="${isBlocked ? 'ปลดสถานะติดปัญหา (กลับเป็นกำลังทำ)' : 'ติดธงว่าติดปัญหา / ค้างอยู่'}"
                class="rounded-lg p-2 transition sm:p-1.5 ${
                  isBlocked
                    ? 'bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-500/20 dark:text-red-300'
                    : 'text-slate-400 hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-amber-500/15 dark:hover:text-amber-300'
                }"
              >
                <i data-lucide="flag" class="h-4 w-4 sm:h-3.5 sm:w-3.5"></i>
              </button>`
            : ''
        }
        <button
          type="button"
          data-edit-task="${escapeHtml(task.id)}"
          title="แก้ไขงาน"
          class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200 sm:p-1.5"
        >
          <i data-lucide="pencil" class="h-4 w-4 sm:h-3.5 sm:w-3.5"></i>
        </button>
        <button
          type="button"
          data-delete-task="${escapeHtml(task.id)}"
          title="ลบงาน"
          class="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-400 sm:p-1.5"
        >
          <i data-lucide="trash-2" class="h-4 w-4 sm:h-3.5 sm:w-3.5"></i>
        </button>
      </div>
    </div>
  `;
}

function renderDrawerBudgetTab(project, expenses) {
  const m = project.metrics;
  const budgetVis = getBudgetVisuals(m.budgetStatus, m.totalSpent, project.budget);

  const initEl = document.getElementById('drawer-budget-initial');
  const spentEl = document.getElementById('drawer-budget-spent');
  const pctEl = document.getElementById('drawer-budget-percent');
  const remLabelEl = document.getElementById('drawer-budget-remaining-label');
  const remEl = document.getElementById('drawer-budget-remaining');
  const statusTextEl = document.getElementById('drawer-budget-status-text');
  const barEl = document.getElementById('drawer-budget-bar');
  const countEl = document.getElementById('drawer-expense-count');
  const tbody = document.getElementById('drawer-expenses-tbody');
  const mobileList = document.getElementById('drawer-expenses-mobile-list');
  const emptyEl = document.getElementById('drawer-expenses-empty');

  if (initEl) initEl.textContent = formatTHB(project.budget);
  if (spentEl) spentEl.textContent = formatTHB(m.totalSpent);

  if (pctEl) {
    pctEl.textContent = formatPercent(m.budgetPercent);
    pctEl.className = `tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold sm:px-2 sm:text-xs ${budgetVis.pillClass}`;
  }

  if (remLabelEl) {
    remLabelEl.textContent = m.remainingBudget < 0 ? 'เกินงบ' : 'คงเหลือ';
  }
  if (remEl) {
    remEl.textContent = formatTHB(m.remainingBudget);
    remEl.className = `tabular-nums mt-1 truncate text-sm font-extrabold sm:mt-1.5 sm:text-xl ${
      m.remainingBudget < 0
        ? 'text-red-600 dark:text-red-400'
        : m.budgetStatus === 'warning'
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-emerald-600 dark:text-emerald-400'
    }`;
  }

  if (statusTextEl) {
    statusTextEl.textContent = budgetVis.statusText;
    statusTextEl.className = `font-bold ${budgetVis.textClass}`;
  }
  if (barEl) {
    barEl.style.width = `${Math.min(100, m.budgetPercent)}%`;
    barEl.className = `progress-fill h-full rounded-full ${budgetVis.barClass}`;
  }

  if (countEl) countEl.textContent = `${expenses.length} รายการ`;

  if (!tbody || !emptyEl) return;

  if (!expenses.length) {
    tbody.innerHTML = '';
    if (mobileList) mobileList.innerHTML = '';
    emptyEl.classList.remove('hidden');
    return;
  }

  emptyEl.classList.add('hidden');

  // Render clean Mobile Expense Cards (< 640px)
  if (mobileList) {
    mobileList.innerHTML = expenses
      .map((exp) => {
        const catMeta = CATEGORY_META[exp.category] || CATEGORY_META['อื่นๆ'];
        return `
          <div class="p-3.5 space-y-2">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">
                <p class="text-sm font-bold leading-snug text-slate-900 dark:text-slate-100">${escapeHtml(exp.title)}</p>
                ${
                  exp.note
                    ? `<p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">${escapeHtml(exp.note)}</p>`
                    : ''
                }
              </div>
              <span class="tabular-nums shrink-0 text-sm font-extrabold text-slate-900 dark:text-white">
                ${formatTHB(exp.amount)}
              </span>
            </div>

            <div class="flex items-center justify-between gap-2 pt-0.5">
              <div class="flex flex-wrap items-center gap-1.5 text-xs">
                <span class="inline-flex rounded-lg px-2 py-0.5 text-[11px] font-semibold ${catMeta.badgeClass}">
                  ${escapeHtml(exp.category)}
                </span>
                <span class="tabular-nums text-[11px] text-slate-400 dark:text-slate-400">
                  ${escapeHtml(formatThaiDate(exp.date))}
                </span>
              </div>

              <div class="flex shrink-0 items-center gap-1">
                ${
                  exp.receiptUrl
                    ? `<button
                        type="button"
                        data-preview-receipt="${escapeHtml(exp.receiptUrl)}"
                        data-receipt-title="${escapeHtml(exp.title)}"
                        title="ดูสลิป / ใบเสร็จ"
                        class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5] dark:bg-emerald-500/15 dark:text-[#10B981]"
                      >
                        <i data-lucide="paperclip" class="h-4 w-4"></i>
                      </button>`
                    : ''
                }
                <button
                  type="button"
                  data-edit-expense="${escapeHtml(exp.id)}"
                  title="แก้ไขรายการ"
                  class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                >
                  <i data-lucide="pencil" class="h-4 w-4"></i>
                </button>
                <button
                  type="button"
                  data-delete-expense="${escapeHtml(exp.id)}"
                  title="ลบรายการ"
                  class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-400"
                >
                  <i data-lucide="trash-2" class="h-4 w-4"></i>
                </button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }
  tbody.innerHTML = expenses
    .map((exp) => {
      const catMeta = CATEGORY_META[exp.category] || CATEGORY_META['อื่นๆ'];
      const receiptCell = exp.receiptUrl
        ? `<button
            type="button"
            data-preview-receipt="${escapeHtml(exp.receiptUrl)}"
            data-receipt-title="${escapeHtml(exp.title)}"
            title="ดูสลิป / ใบเสร็จ"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5] transition hover:bg-indigo-100 dark:bg-emerald-500/15 dark:text-[#10B981] dark:hover:bg-emerald-500/25"
          >
            <i data-lucide="paperclip" class="h-4 w-4"></i>
          </button>`
        : `<span class="text-xs text-slate-300 dark:text-slate-600">—</span>`;

      return `
        <tr class="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
          <td class="tabular-nums whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            ${escapeHtml(formatThaiDate(exp.date))}
          </td>
          <td class="px-4 py-3">
            <p class="font-semibold text-slate-800 dark:text-slate-100">${escapeHtml(exp.title)}</p>
            ${
              exp.note
                ? `<p class="mt-0.5 text-xs text-slate-400 dark:text-slate-400">${escapeHtml(exp.note)}</p>`
                : ''
            }
          </td>
          <td class="whitespace-nowrap px-4 py-3">
            <span class="inline-flex rounded-lg px-2 py-0.5 text-xs font-semibold ${catMeta.badgeClass}">
              ${escapeHtml(exp.category)}
            </span>
          </td>
          <td class="tabular-nums whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900 dark:text-white">
            ${formatTHB(exp.amount)}
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-center">
            ${receiptCell}
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-right">
            <div class="inline-flex items-center gap-1">
              <button
                type="button"
                data-edit-expense="${escapeHtml(exp.id)}"
                title="แก้ไขรายการ"
                class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <i data-lucide="pencil" class="h-3.5 w-3.5"></i>
              </button>
              <button
                type="button"
                data-delete-expense="${escapeHtml(exp.id)}"
                title="ลบรายการ"
                class="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-400"
              >
                <i data-lucide="trash-2" class="h-3.5 w-3.5"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}
