/**
 * Thai Localization, Currency, Date & Traffic Light Status Formatting Utilities
 */

const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatTHB(amount, { showSign = false } = {}) {
  const num = Number(amount) || 0;
  const isNegative = num < 0;
  const abs = Math.abs(num);
  const hasDecimals = Math.round(abs * 100) % 100 !== 0;

  const formatted = new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2
  }).format(abs);

  if (isNegative) return `-฿${formatted}`;
  if (showSign && num > 0) return `+฿${formatted}`;
  return `฿${formatted}`;
}

export function formatPercent(value) {
  const num = Number(value) || 0;
  const rounded = Math.round(num * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

export function formatThaiDate(dateInput) {
  if (!dateInput) return 'ไม่กำหนด';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'ไม่กำหนด';
  const day = date.getDate();
  const month = THAI_MONTHS_SHORT[date.getMonth()];
  const beYearShort = String(date.getFullYear() + 543).slice(-2);
  return `${day} ${month} ${beYearShort}`;
}

export function toInputDateValue(dateInput) {
  if (!dateInput) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(String(dateInput))) return String(dateInput).slice(0, 10);
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayInputDate() {
  return toInputDateValue(new Date());
}

export function formatRelativeTime(isoString) {
  if (!isoString) return '';
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'เมื่อสักครู่';
  if (mins < 60) return `${mins} นาทีที่แล้ว`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ชม. ที่แล้ว`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'เมื่อวาน';
  if (days < 7) return `${days} วันที่แล้ว`;
  return formatThaiDate(isoString);
}

export const PROJECT_STATUS_META = {
  active: {
    label: 'กำลังทำ',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
    selectClass:
      'border-emerald-200 bg-emerald-50 text-emerald-700 focus:ring-emerald-500/30 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
  },
  blocked: {
    label: 'ค้าง/ติดปัญหา',
    dotClass: 'bg-red-500',
    badgeClass:
      'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30',
    selectClass:
      'border-red-200 bg-red-50 text-red-700 focus:ring-red-500/30 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300'
  },
  on_hold: {
    label: 'พักไว้',
    dotClass: 'bg-slate-400',
    badgeClass:
      'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20 dark:bg-slate-700/80 dark:text-slate-300 dark:ring-slate-500/30',
    selectClass:
      'border-slate-300 bg-slate-100 text-slate-700 focus:ring-slate-400/30 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200'
  },
  completed: {
    label: 'เสร็จแล้ว',
    dotClass: 'bg-teal-500',
    badgeClass:
      'bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-600/20 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30',
    selectClass:
      'border-teal-200 bg-teal-50 text-teal-700 focus:ring-teal-500/30 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300'
  }
};

export const CATEGORY_META = {
  'อุปกรณ์/ฮาร์ดแวร์': {
    color: '#4F46E5',
    darkColor: '#6366F1',
    badgeClass: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
  },
  'ค่าจ้าง/บริการ': {
    color: '#0EA5E9',
    darkColor: '#38BDF8',
    badgeClass: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
  },
  'ซอฟต์แวร์/ระบบ': {
    color: '#10B981',
    darkColor: '#34D399',
    badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
  },
  'ค่าเดินทาง/ขนส่ง': {
    color: '#F59E0B',
    darkColor: '#FBBF24',
    badgeClass: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
  },
  'การตลาด': {
    color: '#EC4899',
    darkColor: '#F472B6',
    badgeClass: 'bg-pink-50 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300'
  },
  'อื่นๆ': {
    color: '#64748B',
    darkColor: '#94A3B8',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
  }
};

export const PRIORITY_META = {
  high: {
    label: 'สูง',
    badgeClass: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
  },
  medium: {
    label: 'กลาง',
    badgeClass: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
  },
  low: {
    label: 'ต่ำ',
    badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
  }
};

export function getBudgetVisuals(budgetStatus, totalSpent = 0, budget = 0) {
  if (budgetStatus === 'over') {
    const isStrictlyOver = totalSpent > budget;
    return {
      barClass: 'bg-[#EF4444]',
      textClass: 'text-red-600 dark:text-red-400',
      pillClass: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
      statusText: isStrictlyOver ? 'เกินงบประมาณ' : 'ครบงบ 100%',
      shortLabel: 'เกินงบ'
    };
  }
  if (budgetStatus === 'warning') {
    return {
      barClass: 'bg-[#F59E0B]',
      textClass: 'text-amber-600 dark:text-amber-400',
      pillClass: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
      statusText: 'ใกล้เต็มงบ (80–99%)',
      shortLabel: 'ใกล้เต็มงบ'
    };
  }
  return {
    barClass: 'bg-[#4F46E5] dark:bg-[#10B981]',
    textClass: 'text-slate-700 dark:text-slate-200',
    pillClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    statusText: 'งบประมาณปกติ',
    shortLabel: 'ปกติ'
  };
}

export function getDeadlineAlertInfo(project) {
  const { daysUntilDeadline, deadlineStatus } = project.metrics || {};
  if (project.status === 'completed') return null;
  if (deadlineStatus === 'overdue') {
    const overdueDays = Math.abs(daysUntilDeadline);
    return {
      type: 'overdue',
      label: `เลยกำหนด ${overdueDays} วัน`,
      pillClass:
        'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30',
      icon: 'clock'
    };
  }
  if (deadlineStatus === 'approaching') {
    const label =
      daysUntilDeadline === 0 ? 'ครบกำหนดวันนี้' : `เหลือ ${daysUntilDeadline} วัน`;
    return {
      type: 'approaching',
      label,
      pillClass:
        'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
      icon: 'clock'
    };
  }
  return null;
}

export function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}
