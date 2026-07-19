/* ============================================================
   ExpenseFlow AI — Analytics Scripts
   Renders detailed analytical graphs using Chart.js
   ============================================================ */

const initPage = () => {
  'use strict';

  let charts = {};
  const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';

  const initAnalytics = () => {
    const monthsSelect = document.getElementById('analytics-months');
    const monthsLimit = monthsSelect ? parseInt(monthsSelect.value) : 6;

    const trendData = Store.dashboard.getMonthlyTrend(monthsLimit);
    const breakdown = Store.dashboard.getCategoryBreakdown();
    const allBudgets = Store.budgets.getAll();
    const allExpenses = Store.expenses.getAll();

    // Reset existing charts to prevent memory leak / overlay rendering
    Object.keys(charts).forEach(key => {
      if (charts[key]) charts[key].destroy();
    });

    const gridColor = isDark() ? 'rgba(148,163,184,0.1)' : 'rgba(0,0,0,0.05)';
    const textColor = isDark() ? '#94A3B8' : '#6B7280';

    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.color = textColor;

    /* 1. Bar Chart: Income vs Expenses */
    const incExpCtx = document.getElementById('analytics-inc-exp');
    if (incExpCtx) {
      charts.incExp = new Chart(incExpCtx, {
        type: 'bar',
        data: {
          labels: trendData.map(d => d.month),
          datasets: [
            {
              label: 'Income',
              data: trendData.map(d => d.income),
              backgroundColor: isDark() ? 'rgba(16,185,129,0.7)' : 'rgba(16,185,129,0.8)',
              borderRadius: 6
            },
            {
              label: 'Expenses',
              data: trendData.map(d => d.expenses),
              backgroundColor: isDark() ? 'rgba(239,68,68,0.7)' : 'rgba(239,68,68,0.8)',
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } },
          scales: {
            x: { grid: { display: false } },
            y: { grid: { color: gridColor }, ticks: { callback: val => '$' + Utils.formatCompact(val) } }
          }
        }
      });
    }

    /* 2. Doughnut Chart: Categories Breakdown */
    const pieCtx = document.getElementById('analytics-pie-cat');
    if (pieCtx) {
      charts.pieCat = new Chart(pieCtx, {
        type: 'doughnut',
        data: {
          labels: breakdown.slice(0, 8).map(c => Utils.capitalize(c.category)),
          datasets: [{
            data: breakdown.slice(0, 8).map(c => c.amount),
            backgroundColor: Utils.chartColors.slice(0, 8),
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'right' } }
        }
      });
    }

    /* 3. Area Chart: Cumulative Savings growth */
    const areaCtx = document.getElementById('analytics-area-savings');
    if (areaCtx) {
      let cumulative = 0;
      const savingsTrend = trendData.map(d => {
        cumulative += d.savings;
        return cumulative;
      });

      charts.savingsGrowth = new Chart(areaCtx, {
        type: 'line',
        data: {
          labels: trendData.map(d => d.month),
          datasets: [{
            label: 'Total Saved Assets',
            data: savingsTrend,
            borderColor: '#2563EB',
            backgroundColor: isDark() ? 'rgba(37,99,235,0.1)' : 'rgba(37,99,235,0.05)',
            fill: true,
            tension: 0.4,
            borderWidth: 3
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } },
          scales: {
            x: { grid: { display: false } },
            y: { grid: { color: gridColor }, ticks: { callback: val => '$' + Utils.formatCompact(val) } }
          }
        }
      });
    }

    /* 4. Radar Chart / Horizontal bar: Budget limits vs Actual spent */
    const compareCtx = document.getElementById('analytics-budget-compare');
    if (compareCtx) {
      const now = new Date();
      const currentExpenses = allExpenses.filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      });

      // category spend map
      const spentMap = {};
      currentExpenses.forEach(e => {
        spentMap[e.category] = (spentMap[e.category] || 0) + e.amount;
      });

      const categories = allBudgets.slice(0, 6).map(b => b.category);
      const budgetLimits = allBudgets.slice(0, 6).map(b => b.amount);
      const spentAmounts = categories.map(cat => spentMap[cat] || 0);

      charts.budgetCompare = new Chart(compareCtx, {
        type: 'bar',
        data: {
          labels: categories.map(c => Utils.capitalize(c)),
          datasets: [
            {
              label: 'Limit Set',
              data: budgetLimits,
              backgroundColor: isDark() ? 'rgba(71,85,105,0.3)' : 'rgba(203,213,225,0.5)',
              borderWidth: 1,
              borderRadius: 4
            },
            {
              label: 'Spent Amount',
              data: spentAmounts,
              backgroundColor: '#EF4444',
              borderRadius: 4
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } },
          scales: {
            x: { grid: { color: gridColor } },
            y: { grid: { display: false } }
          }
        }
      });
    }
  };

  const monthsSelect = document.getElementById('analytics-months');
  if (monthsSelect) {
    monthsSelect.addEventListener('change', initAnalytics);
  }

  // Hook theme change triggers
  document.querySelectorAll('.theme-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      // Small timeout to allow attributes to propagate
      setTimeout(initAnalytics, 100);
    });
  });

  initAnalytics();
};

if (Store.isReady()) {
  initPage();
} else {
  document.addEventListener('storeReady', initPage);
}
