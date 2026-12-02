/**
 * Chart.js Expense Category Donut Chart with Clean Legend & Percentage Tooltips
 */
import { CATEGORY_META, escapeHtml, formatPercent, formatTHB } from './format.js';
import { isDarkMode } from './theme.js';

let donutChartInstance = null;
let lastBreakdown = [];
let lastTotal = 0;

export function renderExpenseDonutChart(categoryBreakdown = [], totalPortfolioSpent = 0) {
  lastBreakdown = categoryBreakdown;
  lastTotal = totalPortfolioSpent;

  const canvas = document.getElementById('expense-donut-chart');
  const legendEl = document.getElementById('expense-chart-legend');
  const centerTotalEl = document.getElementById('donut-center-total');
  const countBadgeEl = document.getElementById('chart-total-count');

  if (!canvas || !legendEl) return;

  const dark = isDarkMode();
  if (centerTotalEl) centerTotalEl.textContent = formatTHB(totalPortfolioSpent);
  if (countBadgeEl) countBadgeEl.textContent = `${categoryBreakdown.length} หมวดหมู่`;

  if (!categoryBreakdown.length) {
    if (donutChartInstance) {
      donutChartInstance.destroy();
      donutChartInstance = null;
    }
    legendEl.innerHTML = `
      <li class="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-400 dark:border-slate-700 dark:text-slate-500">
        ยังไม่มีรายการเบิกจ่ายในระบบ
      </li>
    `;
    return;
  }

  const labels = categoryBreakdown.map((item) => item.category);
  const values = categoryBreakdown.map((item) => item.amount);
  const percents = categoryBreakdown.map((item) => item.percent);
  const colors = categoryBreakdown.map((item) => {
    const meta = CATEGORY_META[item.category] || CATEGORY_META['อื่นๆ'];
    return dark ? meta.darkColor : meta.color;
  });

  // Render clean custom HTML legend
  legendEl.innerHTML = categoryBreakdown
    .map((item, idx) => {
      const color = colors[idx];
      return `
        <li class="flex items-center justify-between gap-2 rounded-lg px-2 py-1 transition hover:bg-slate-50 dark:hover:bg-slate-800/70">
          <div class="flex min-w-0 items-center gap-2">
            <span class="h-2.5 w-2.5 shrink-0 rounded-full" style="background-color: ${color}"></span>
            <span class="truncate text-xs font-medium text-slate-700 dark:text-slate-200">${escapeHtml(item.category)}</span>
          </div>
          <div class="tabular-nums flex shrink-0 items-center gap-2 text-xs">
            <span class="font-bold text-slate-900 dark:text-white">${formatTHB(item.amount)}</span>
            <span class="w-11 text-right font-semibold text-slate-400 dark:text-slate-400">${formatPercent(item.percent)}</span>
          </div>
        </li>
      `;
    })
    .join('');

  if (!window.Chart) return;

  const surfaceBorder = dark ? '#1E293B' : '#FFFFFF';
  const tooltipBg = dark ? '#0F172A' : '#0F172A';

  if (donutChartInstance) {
    donutChartInstance.data.labels = labels;
    donutChartInstance.data.datasets[0].data = values;
    donutChartInstance.data.datasets[0].backgroundColor = colors;
    donutChartInstance.data.datasets[0].borderColor = surfaceBorder;
    donutChartInstance.options.plugins.tooltip.callbacks.label = (ctx) => {
      const val = ctx.parsed || 0;
      const pct = percents[ctx.dataIndex] ?? 0;
      return ` ${formatTHB(val)} (${formatPercent(pct)})`;
    };
    donutChartInstance.update();
    return;
  }

  donutChartInstance = new window.Chart(canvas.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels,
      datasets: [
        {
          data: values,
          backgroundColor: colors,
          borderColor: surfaceBorder,
          borderWidth: 3,
          hoverOffset: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '70%',
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: tooltipBg,
          titleColor: '#F8FAFC',
          bodyColor: '#E2E8F0',
          borderColor: '#334155',
          borderWidth: 1,
          padding: 10,
          cornerRadius: 10,
          displayColors: true,
          titleFont: {
            family: "'Plus Jakarta Sans', 'IBM Plex Sans Thai', sans-serif",
            weight: '700',
            size: 12
          },
          bodyFont: {
            family: "'Plus Jakarta Sans', 'IBM Plex Sans Thai', sans-serif",
            weight: '600',
            size: 12
          },
          callbacks: {
            label: (ctx) => {
              const val = ctx.parsed || 0;
              const pct = percents[ctx.dataIndex] ?? 0;
              return ` ${formatTHB(val)} (${formatPercent(pct)})`;
            }
          }
        }
      }
    }
  });
}

export function refreshChartTheme() {
  if (lastBreakdown.length > 0) {
    renderExpenseDonutChart(lastBreakdown, lastTotal);
  }
}

export function destroyExpenseChart() {
  if (donutChartInstance) {
    donutChartInstance.destroy();
    donutChartInstance = null;
  }
  lastBreakdown = [];
  lastTotal = 0;
}
