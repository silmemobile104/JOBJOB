/**
 * Low-Friction Modals Controller:
 * - Quick Expense Modal (< 5 seconds entry + edit)
 * - Create / Edit Project Modal (with Company selector)
 * - Create / Edit Company Modal (with color swatches)
 * - Edit Task Modal
 * - Receipt Lightbox Preview Modal
 * - Promise-based Thai Confirmation Dialog
 */
import { state } from './state.js';
import { escapeHtml, getTodayInputDate, toInputDateValue, refreshIcons } from './format.js';

const MODAL_IDS = [
  'confirm-modal',
  'company-modal',
  'expense-modal',
  'project-modal',
  'task-modal',
  'receipt-modal'
];

let confirmResolver = null;
let companySavedCallback = null;

export function openModal(modalId) {
  const el = document.getElementById(modalId);
  if (!el) return;
  el.classList.remove('hidden');
  el.classList.add('flex');
  refreshIcons();
}

export function closeModal(modalId) {
  const el = document.getElementById(modalId);
  if (!el) return;
  el.classList.add('hidden');
  el.classList.remove('flex');
  if (modalId === 'company-modal') {
    companySavedCallback = null;
  }
}

export function closeAllModals() {
  MODAL_IDS.forEach(closeModal);
  if (confirmResolver) {
    confirmResolver(false);
    confirmResolver = null;
  }
}

/**
 * Closes only the topmost visible modal (so Escape inside inline Company modal preserves Project modal).
 */
export function closeTopModal() {
  for (const id of MODAL_IDS) {
    const el = document.getElementById(id);
    if (el && !el.classList.contains('hidden')) {
      if (id === 'confirm-modal' && confirmResolver) {
        closeModal(id);
        confirmResolver(false);
        confirmResolver = null;
      } else {
        closeModal(id);
      }
      return true;
    }
  }
  return false;
}

export function isAnyModalOpen() {
  return MODAL_IDS.some((id) => {
    const el = document.getElementById(id);
    return el && !el.classList.contains('hidden');
  });
}

/**
 * Populates the #project-company dropdown from state.summary.companies.
 */
export function populateProjectCompanySelect(selectedCompanyId = '') {
  const select = document.getElementById('project-company');
  if (!select) return;
  const companies = state.summary?.companies || [];
  const options = [
    `<option value="">— ไม่ระบุบริษัท —</option>`,
    ...companies.map(
      (c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`
    )
  ];
  select.innerHTML = options.join('');
  select.value = selectedCompanyId || '';
}

/**
 * Updates active ring styling on the 6 color swatch buttons in #company-modal.
 */
export function setSelectedCompanyColor(hexColor = '#4F46E5') {
  const normalized = /^#[0-9A-Fa-f]{6}$/.test(hexColor) ? hexColor.toUpperCase() : '#4F46E5';
  const hiddenInput = document.getElementById('company-color');
  if (hiddenInput) hiddenInput.value = normalized;

  document.querySelectorAll('#company-color-swatches .company-color-btn').forEach((btn) => {
    const btnColor = (btn.dataset.companyColor || '').toUpperCase();
    const isSelected = btnColor === normalized;
    btn.classList.toggle('ring-2', isSelected);
    btn.classList.toggle('ring-offset-2', isSelected);
    btn.classList.toggle('scale-110', isSelected);
    btn.classList.toggle('ring-slate-900', isSelected);
    btn.classList.toggle('dark:ring-white', isSelected);
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
  });
}

/**
 * Opens Company Create or Edit Modal.
 * Optional onSaved(company) callback fires when created/updated (used by inline Project modal).
 */
export function openCompanyModal(company = null, { onSaved = null } = {}) {
  const heading = document.getElementById('company-modal-title');
  const submitBtn = document.getElementById('company-submit-btn');
  const idInput = document.getElementById('company-id');
  const nameInput = document.getElementById('company-name');
  const noteInput = document.getElementById('company-note');

  companySavedCallback = typeof onSaved === 'function' ? onSaved : null;

  if (company) {
    if (heading) heading.textContent = 'แก้ไขข้อมูลบริษัท';
    if (submitBtn) {
      submitBtn.innerHTML = '<i data-lucide="check" class="h-4 w-4"></i><span>บันทึกการแก้ไข</span>';
    }
    if (idInput) idInput.value = company.id;
    if (nameInput) nameInput.value = company.name || '';
    if (noteInput) noteInput.value = company.note || '';
    setSelectedCompanyColor(company.color || '#4F46E5');
  } else {
    if (heading) heading.textContent = 'เพิ่มบริษัทใหม่';
    if (submitBtn) {
      submitBtn.innerHTML = '<i data-lucide="check" class="h-4 w-4"></i><span>สร้างบริษัท</span>';
    }
    if (idInput) idInput.value = '';
    if (nameInput) nameInput.value = '';
    if (noteInput) noteInput.value = '';
    setSelectedCompanyColor('#4F46E5');
  }

  openModal('company-modal');
  requestAnimationFrame(() => nameInput?.focus());
}

/**
 * Consumes and returns the pending onSaved callback after saving a company.
 */
export function consumeCompanySavedCallback() {
  const cb = companySavedCallback;
  companySavedCallback = null;
  return cb;
}

/**
 * Opens Quick Expense Modal for creating or editing an expense.
 */
export function openExpenseModal({ preselectProjectId = null, expense = null } = {}) {
  const projects = state.summary?.projects || [];
  const projectSelect = document.getElementById('expense-project');
  const titleHeading = document.getElementById('expense-modal-title');
  const submitBtn = document.getElementById('expense-submit-btn');
  const idInput = document.getElementById('expense-id');
  const titleInput = document.getElementById('expense-title');
  const catSelect = document.getElementById('expense-category');
  const amountInput = document.getElementById('expense-amount');
  const dateInput = document.getElementById('expense-date');
  const noteInput = document.getElementById('expense-note');
  const receiptUrlInput = document.getElementById('expense-receipt-url');
  const receiptFileInput = document.getElementById('expense-receipt-file');
  const existingReceiptEl = document.getElementById('expense-existing-receipt');
  const optionalFields = document.getElementById('expense-optional-fields');
  const optionalChevron = document.getElementById('expense-optional-chevron');

  if (!projectSelect) return;

  // Populate projects dropdown (projects in active company filter first, then active status first)
  const activeCompId =
    state.companyFilter !== 'all' && state.companyFilter !== 'unassigned'
      ? state.companyFilter
      : null;

  const orderedProjects = [...projects].sort((a, b) => {
    if (activeCompId) {
      const aMatch = a.companyId === activeCompId ? 0 : 1;
      const bMatch = b.companyId === activeCompId ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
    }
    const score = (p) =>
      p.status === 'active' ? 0 : p.status === 'blocked' ? 1 : p.status === 'on_hold' ? 2 : 3;
    return score(a) - score(b);
  });

  projectSelect.innerHTML = orderedProjects
    .map((p) => {
      const label = p.companyName ? `[${p.companyName}] ${p.name}` : p.name;
      return `<option value="${escapeHtml(p.id)}">${escapeHtml(label)}</option>`;
    })
    .join('');

  if (receiptFileInput) receiptFileInput.value = '';

  if (expense) {
    if (titleHeading) titleHeading.textContent = 'แก้ไขรายการค่าใช้จ่าย';
    if (submitBtn) submitBtn.innerHTML = '<i data-lucide="check" class="h-4 w-4"></i><span>บันทึกการแก้ไข</span>';
    idInput.value = expense.id;
    projectSelect.value = expense.projectId;
    titleInput.value = expense.title || '';
    catSelect.value = expense.category || 'อื่นๆ';
    amountInput.value = expense.amount ?? '';
    dateInput.value = toInputDateValue(expense.date) || getTodayInputDate();
    noteInput.value = expense.note || '';
    receiptUrlInput.value = expense.receiptUrl || '';

    const hasOptional = Boolean(expense.note || expense.receiptUrl);
    optionalFields.classList.toggle('hidden', !hasOptional);
    optionalChevron.classList.toggle('rotate-180', hasOptional);

    if (expense.receiptUrl) {
      existingReceiptEl.textContent = `มีไฟล์/ลิงก์แนบอยู่แล้ว: ${expense.receiptUrl}`;
      existingReceiptEl.classList.remove('hidden');
    } else {
      existingReceiptEl.classList.add('hidden');
    }
  } else {
    if (titleHeading) titleHeading.textContent = 'บันทึกค่าใช้จ่ายด่วน';
    if (submitBtn) submitBtn.innerHTML = '<i data-lucide="check" class="h-4 w-4"></i><span>บันทึกค่าใช้จ่าย</span>';
    idInput.value = '';
    if (preselectProjectId) {
      projectSelect.value = preselectProjectId;
    } else if (orderedProjects.length > 0) {
      projectSelect.value = orderedProjects[0].id;
    }
    titleInput.value = '';
    catSelect.value = 'อุปกรณ์/ฮาร์ดแวร์';
    amountInput.value = '';
    dateInput.value = getTodayInputDate();
    noteInput.value = '';
    receiptUrlInput.value = '';
    existingReceiptEl.classList.add('hidden');

    // Keep optional section collapsed for sub-5-second entry
    optionalFields.classList.add('hidden');
    optionalChevron.classList.remove('rotate-180');
  }

  openModal('expense-modal');
  requestAnimationFrame(() => titleInput?.focus());
}

/**
 * Opens Project Create or Edit Modal.
 */
export function openProjectModal(project = null, { preselectCompanyId = null } = {}) {
  const heading = document.getElementById('project-modal-title');
  const submitBtn = document.getElementById('project-submit-btn');
  const idInput = document.getElementById('project-id');
  const nameInput = document.getElementById('project-name');
  const catInput = document.getElementById('project-category');
  const budgetInput = document.getElementById('project-budget');
  const deadlineInput = document.getElementById('project-deadline');
  const statusSelect = document.getElementById('project-status');
  const descInput = document.getElementById('project-description');

  if (project) {
    if (heading) heading.textContent = 'แก้ไขข้อมูลโปรเจกต์';
    if (submitBtn) submitBtn.innerHTML = '<i data-lucide="check" class="h-4 w-4"></i><span>บันทึกการแก้ไข</span>';
    idInput.value = project.id;
    populateProjectCompanySelect(project.companyId || '');
    nameInput.value = project.name || '';
    catInput.value = project.category || '';
    budgetInput.value = project.budget ?? '';
    deadlineInput.value = toInputDateValue(project.deadline);
    statusSelect.value = project.status || 'active';
    descInput.value = project.description || '';
  } else {
    if (heading) heading.textContent = 'เพิ่มโปรเจกต์ใหม่';
    if (submitBtn) submitBtn.innerHTML = '<i data-lucide="check" class="h-4 w-4"></i><span>สร้างโปรเจกต์</span>';
    idInput.value = '';
    const defaultCompanyId =
      preselectCompanyId !== null
        ? preselectCompanyId
        : state.companyFilter !== 'all' && state.companyFilter !== 'unassigned'
          ? state.companyFilter
          : '';
    populateProjectCompanySelect(defaultCompanyId);
    nameInput.value = '';
    catInput.value = '';
    budgetInput.value = '';
    deadlineInput.value = '';
    statusSelect.value = 'active';
    descInput.value = '';
  }

  openModal('project-modal');
  requestAnimationFrame(() => nameInput?.focus());
}

/**
 * Opens Task Edit Modal.
 */
export function openTaskEditModal(task) {
  if (!task) return;
  document.getElementById('edit-task-id').value = task.id;
  document.getElementById('edit-task-title').value = task.title || '';
  document.getElementById('edit-task-status').value = task.status || 'in_progress';
  document.getElementById('edit-task-priority').value = task.priority || 'medium';
  document.getElementById('edit-task-duedate').value = toInputDateValue(task.dueDate);
  document.getElementById('edit-task-note').value = task.note || '';

  openModal('task-modal');
  requestAnimationFrame(() => document.getElementById('edit-task-title')?.focus());
}

/**
 * Opens Receipt Lightbox Preview.
 */
export function openReceiptPreview(url, title = 'สลิป / ใบเสร็จรับเงิน') {
  const titleEl = document.getElementById('receipt-modal-title');
  const openLink = document.getElementById('receipt-open-link');
  const bodyEl = document.getElementById('receipt-preview-body');

  if (titleEl) titleEl.textContent = `หลักฐานใบเสร็จ: ${title}`;
  if (openLink) openLink.href = url;

  const isPdf = /\.pdf(\?.*)?$/i.test(url) || /^data:application\/pdf;/i.test(url);
  if (bodyEl) {
    if (isPdf) {
      bodyEl.innerHTML = `
        <div class="py-10 text-center">
          <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">ไฟล์ใบเสร็จรูปแบบ PDF</p>
          <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="btn-primary-accent mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold">
            <i data-lucide="external-link" class="h-4 w-4"></i>
            <span>เปิดดูไฟล์ PDF</span>
          </a>
        </div>
      `;
    } else {
      bodyEl.innerHTML = `
        <img
          src="${escapeHtml(url)}"
          alt="${escapeHtml(title)}"
          class="max-h-[68vh] w-auto rounded-xl object-contain shadow-md"
          onerror="this.replaceWith(Object.assign(document.createElement('p'), { className: 'py-8 text-sm text-red-500', textContent: 'ไม่สามารถโหลดรูปภาพใบเสร็จได้ กรุณาตรวจสอบลิงก์หรือเปิดในแท็บใหม่' }))"
        />
      `;
    }
  }

  openModal('receipt-modal');
}

/**
 * Promise-based confirmation dialog.
 */
export function openConfirmDialog({ title = 'ยืนยันการลบข้อมูล', message = '', confirmText = 'ยืนยันการลบ' }) {
  const titleEl = document.getElementById('confirm-modal-title');
  const msgEl = document.getElementById('confirm-modal-message');
  const okBtn = document.getElementById('confirm-ok-btn');

  if (titleEl) titleEl.textContent = title;
  if (msgEl) msgEl.textContent = message;
  if (okBtn) okBtn.textContent = confirmText;

  openModal('confirm-modal');

  return new Promise((resolve) => {
    confirmResolver = resolve;
  });
}

export function initModalListeners() {
  // Close buttons & backdrop click
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  ['company-modal', 'expense-modal', 'project-modal', 'task-modal', 'receipt-modal'].forEach(
    (id) => {
      const modal = document.getElementById(id);
      if (!modal) return;
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(id);
      });
    }
  );

  // Company color swatch picker
  document.getElementById('company-color-swatches')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-company-color]');
    if (!btn) return;
    setSelectedCompanyColor(btn.dataset.companyColor);
  });

  // Confirm dialog controls
  const cancelConfirm = () => {
    closeModal('confirm-modal');
    if (confirmResolver) {
      confirmResolver(false);
      confirmResolver = null;
    }
  };

  document.getElementById('confirm-cancel-btn')?.addEventListener('click', cancelConfirm);
  document.getElementById('confirm-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'confirm-modal') cancelConfirm();
  });
  document.getElementById('confirm-ok-btn')?.addEventListener('click', () => {
    closeModal('confirm-modal');
    if (confirmResolver) {
      confirmResolver(true);
      confirmResolver = null;
    }
  });

  // Expense optional fields collapsible toggle
  document.getElementById('expense-optional-toggle')?.addEventListener('click', () => {
    const fields = document.getElementById('expense-optional-fields');
    const chevron = document.getElementById('expense-optional-chevron');
    if (!fields || !chevron) return;
    const isHidden = fields.classList.toggle('hidden');
    chevron.classList.toggle('rotate-180', !isHidden);
  });
}
