/**
 * Low-Friction Modals Controller:
 * - Quick Expense Modal (< 5 seconds entry + edit)
 * - Create / Edit Project Modal
 * - Edit Task Modal
 * - Receipt Lightbox Preview Modal
 * - Promise-based Thai Confirmation Dialog
 */
import { state } from './state.js';
import { escapeHtml, getTodayInputDate, toInputDateValue, refreshIcons } from './format.js';

let confirmResolver = null;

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
}

export function closeAllModals() {
  ['expense-modal', 'project-modal', 'task-modal', 'confirm-modal', 'receipt-modal'].forEach(
    closeModal
  );
  if (confirmResolver) {
    confirmResolver(false);
    confirmResolver = null;
  }
}

export function isAnyModalOpen() {
  return ['expense-modal', 'project-modal', 'task-modal', 'confirm-modal', 'receipt-modal'].some(
    (id) => {
      const el = document.getElementById(id);
      return el && !el.classList.contains('hidden');
    }
  );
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

  // Populate projects dropdown (active projects first for faster selection)
  const orderedProjects = [...projects].sort((a, b) => {
    const score = (p) => (p.status === 'active' ? 0 : p.status === 'blocked' ? 1 : p.status === 'on_hold' ? 2 : 3);
    return score(a) - score(b);
  });

  projectSelect.innerHTML = orderedProjects
    .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`)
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
export function openProjectModal(project = null) {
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

  ['expense-modal', 'project-modal', 'task-modal', 'receipt-modal'].forEach((id) => {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(id);
    });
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
