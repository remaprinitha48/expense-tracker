/* ============================================================
   ExpenseFlow AI — Dashboard Scripts
   Loads data, renders KPIs, charts, transactions, etc.
   ============================================================ */

const initPage = () => {
  'use strict';

  /* ---------- 1. Load Dashboard Data ---------- */
  const summary = Store.dashboard.getSummary();
  const user = Store.user.get();
  const settings = Store.settings.get();

  /* ---------- 2. Welcome Message ---------- */
  const hour = new Date().getHours();
  let greeting = 'Good Evening';
  if (hour < 12) greeting = 'Good Morning';
  else if (hour < 17) greeting = 'Good Afternoon';

  const welcomeText = document.getElementById('welcome-text');
  if (welcomeText) {
    welcomeText.textContent = `${greeting}, ${user.name.split(' ')[0]}! 👋`;
  }

  /* ---------- 3. User Info ---------- */
  const avatarLetter = user.name.charAt(0).toUpperCase();
  ['user-avatar', 'topbar-avatar'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = avatarLetter;
  });
  const userName = document.getElementById('user-name');
  const userEmail = document.getElementById('user-email');
  if (userName) userName.textContent = user.name;
  if (userEmail) userEmail.textContent = user.email;

  /* ---------- 4. KPI Cards (Animated) ---------- */
  const currency = settings.currency || 'USD';

  const animateKPI = (id, value, prefix = '$') => {
    const el = document.getElementById(id);
    if (!el) return;
    Utils.animateCounter(el, Math.abs(value), 1500, prefix === '$' ? '$' : '', '');
    // After animation, set the properly formatted value
    setTimeout(() => {
      el.textContent = Utils.formatCurrency(value, currency);
    }, 1600);
  };

  animateKPI('kpi-balance', summary.balance);
  animateKPI('kpi-income', summary.totalIncome);
  animateKPI('kpi-expenses', summary.totalExpenses);
  animateKPI('kpi-savings', summary.savings);

  // Change indicators
  const setChange = (id, change) => {
    const el = document.getElementById(id);
    if (!el) return;
    const isPositive = change >= 0;
    el.className = `kpi-change ${isPositive ? 'positive' : 'negative'}`;
    el.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        ${isPositive
          ? '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>'
          : '<polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/>'}
      </svg>
      <span>${isPositive ? '+' : ''}${change}%</span>
    `;
  };

  setChange('kpi-balance-change', summary.incomeChange);
  setChange('kpi-income-change', summary.incomeChange);
  setChange('kpi-expense-change', -summary.expenseChange);
  setChange('kpi-savings-change', summary.savingsChange);

  /* ---------- 5. Financial Health Score ---------- */
  const healthFill = document.getElementById('health-fill');
  const healthValue = document.getElementById('health-value');
  const healthLabel = document.getElementById('health-label');

  if (healthFill && healthValue) {
    const score = summary.healthScore;
    const circumference = 2 * Math.PI * 50; // r=50
    const offset = circumference - (score / 100) * circumference;

    setTimeout(() => {
      healthFill.style.strokeDashoffset = offset;
      Utils.animateCounter(healthValue, score, 1500);
    }, 300);

    // Color based on score
    let color = 'var(--color-secondary-500)';
    let label = 'Excellent';
    if (score < 50) { color = 'var(--color-danger-500)'; label = 'Needs Attention'; }
    else if (score < 70) { color = 'var(--color-accent-500)'; label = 'Fair'; }
    else if (score < 85) { color = 'var(--color-primary-500)'; label = 'Good'; }

    healthFill.style.stroke = color;
    if (healthLabel) {
      healthLabel.textContent = label;
      healthLabel.style.color = color;
    }
  }

  /* ---------- 6. Recent Transactions ---------- */
  const txContainer = document.getElementById('recent-transactions');
  if (txContainer) {
    const transactions = Store.dashboard.getRecentTransactions(6);

    if (transactions.length === 0) {
      txContainer.innerHTML = `
        <div class="empty-state" style="padding:var(--space-8)">
          <p class="text-sm">No transactions yet. Add your first expense or income!</p>
        </div>`;
    } else {
      txContainer.innerHTML = transactions.map(tx => {
        const cat = Utils.getCategoryColor(tx.category);
        const isExpense = tx.type === 'expense';
        return `
          <div class="recent-tx-item">
            <div class="recent-tx-icon" style="background:${cat.bg}">${cat.icon}</div>
            <div class="recent-tx-info">
              <div class="recent-tx-desc">${Utils.truncate(tx.description, 35)}</div>
              <div class="recent-tx-category">${Utils.capitalize(tx.category)} · ${Utils.formatRelativeTime(tx.date)}</div>
            </div>
            <div class="recent-tx-amount ${isExpense ? 'expense' : 'income'}">
              ${isExpense ? '-' : '+'}${Utils.formatCurrency(tx.amount, currency)}
            </div>
          </div>`;
      }).join('');
    }
  }

  /* ---------- 7. Budget Status ---------- */
  const budgetContainer = document.getElementById('budget-status');
  if (budgetContainer) {
    const used = summary.totalExpenses;
    const total = summary.totalBudget;
    const percentage = total > 0 ? Math.min(Math.round((used / total) * 100), 100) : 0;
    const remaining = Math.max(0, total - used);

    let barClass = '';
    if (percentage > 90) barClass = 'danger';
    else if (percentage > 70) barClass = 'warning';
    else barClass = 'success';

    budgetContainer.innerHTML = `
      <div class="flex justify-between items-center mb-2">
        <span class="text-sm font-semibold">${Utils.formatCurrency(used, currency)} spent</span>
        <span class="text-sm" style="color:var(--color-text-tertiary)">of ${Utils.formatCurrency(total, currency)}</span>
      </div>
      <div class="progress-bar" style="height:10px;margin-bottom:var(--space-3)">
        <div class="progress-fill ${barClass} striped" style="width:${percentage}%"></div>
      </div>
      <div class="flex justify-between">
        <span class="text-xs" style="color:var(--color-text-tertiary)">${percentage}% used</span>
        <span class="text-xs font-semibold" style="color:var(--color-secondary-600)">${Utils.formatCurrency(remaining, currency)} remaining</span>
      </div>`;
  }

  /* ---------- 8. Savings Goals ---------- */
  const goalsContainer = document.getElementById('savings-goals-list');
  if (goalsContainer) {
    const goals = Store.goals.getAll();

    if (goals.length === 0) {
      goalsContainer.innerHTML = '<p class="text-sm text-center p-4" style="color:var(--color-text-tertiary)">No savings goals set. Create one!</p>';
    } else {
      goalsContainer.innerHTML = goals.slice(0, 4).map(goal => {
        const pct = Utils.calcPercentage(goal.currentAmount, goal.targetAmount);
        let barClass = 'success';
        if (pct < 30) barClass = '';
        else if (pct < 60) barClass = 'warning';

        return `
          <div class="goal-mini">
            <div class="goal-mini-icon" style="background:${goal.color}20">${goal.icon}</div>
            <div class="goal-mini-info">
              <div class="goal-mini-name">${goal.name}</div>
              <div class="goal-mini-progress">${Utils.formatCurrency(goal.currentAmount, currency)} / ${Utils.formatCurrency(goal.targetAmount, currency)}</div>
              <div class="progress-bar" style="height:4px">
                <div class="progress-fill ${barClass}" style="width:${pct}%"></div>
              </div>
            </div>
            <span class="badge ${pct >= 100 ? 'badge-secondary' : 'badge-neutral'}" style="font-size:11px">${pct}%</span>
          </div>`;
      }).join('');
    }
  }

  /* ---------- 9. Upcoming Bills ---------- */
  const billsContainer = document.getElementById('upcoming-bills-list');
  if (billsContainer) {
    const bills = Store.bills.getAll().filter(b => b.status === 'upcoming');

    if (bills.length === 0) {
      billsContainer.innerHTML = '<p class="text-sm text-center p-4" style="color:var(--color-text-tertiary)">No upcoming bills.</p>';
    } else {
      billsContainer.innerHTML = bills.slice(0, 5).map(bill => {
        const dueDate = new Date(bill.dueDate);
        const day = dueDate.getDate();
        const month = Utils.getMonthShort(dueDate.getMonth());

        return `
          <div class="upcoming-bill">
            <div class="bill-date">
              <span class="day">${day}</span>
              <span class="month">${month}</span>
            </div>
            <div class="bill-info">
              <div class="bill-name">${bill.name}</div>
            </div>
            <div class="bill-amount">${Utils.formatCurrency(bill.amount, currency)}</div>
          </div>`;
      }).join('');
    }
  }

  /* ---------- 10. Notifications Dropdown ---------- */
  const notifList = document.getElementById('notif-list');
  if (notifList) {
    const notifications = Store.notifications.getAll().slice(0, 5);
    const typeIcons = {
      warning: '⚠️',
      info: 'ℹ️',
      success: '✅',
      error: '❌'
    };

    notifList.innerHTML = notifications.map(n => `
      <div class="dropdown-item" style="flex-direction:column;align-items:flex-start;gap:var(--space-1);padding:var(--space-3) var(--space-4)${!n.read ? ';background:var(--color-primary-50)' : ''}">
        <div class="flex items-center gap-2">
          <span>${typeIcons[n.type] || 'ℹ️'}</span>
          <strong style="font-size:var(--text-sm)">${n.title}</strong>
        </div>
        <span style="font-size:var(--text-xs);color:var(--color-text-tertiary)">${n.message}</span>
      </div>
    `).join('');
  }

  /* ---------- 11. Charts ---------- */
  if (typeof Chart !== 'undefined') {
    // Common chart options
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridColor = isDark ? 'rgba(148,163,184,0.1)' : 'rgba(0,0,0,0.05)';
    const textColor = isDark ? '#94A3B8' : '#6B7280';

    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.color = textColor;

    // Monthly trend data
    const trendData = Store.dashboard.getMonthlyTrend(6);

    /* Income vs Expense Bar Chart */
    const incExpCtx = document.getElementById('income-expense-chart');
    if (incExpCtx) {
      new Chart(incExpCtx, {
        type: 'bar',
        data: {
          labels: trendData.map(d => d.month),
          datasets: [
            {
              label: 'Income',
              data: trendData.map(d => d.income),
              backgroundColor: isDark ? 'rgba(16,185,129,0.7)' : 'rgba(16,185,129,0.8)',
              borderRadius: 8,
              borderSkipped: false,
              barPercentage: 0.6,
              categoryPercentage: 0.7
            },
            {
              label: 'Expenses',
              data: trendData.map(d => d.expenses),
              backgroundColor: isDark ? 'rgba(239,68,68,0.7)' : 'rgba(239,68,68,0.8)',
              borderRadius: 8,
              borderSkipped: false,
              barPercentage: 0.6,
              categoryPercentage: 0.7
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: { usePointStyle: true, pointStyle: 'circle', padding: 20 }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              border: { display: false }
            },
            y: {
              grid: { color: gridColor },
              border: { display: false },
              ticks: {
                callback: val => '$' + Utils.formatCompact(val)
              }
            }
          }
        }
      });
    }

    /* Category Doughnut Chart */
    const catCtx = document.getElementById('category-chart');
    if (catCtx) {
      const breakdown = Store.dashboard.getCategoryBreakdown();
      const topCategories = breakdown.slice(0, 6);

      new Chart(catCtx, {
        type: 'doughnut',
        data: {
          labels: topCategories.map(c => Utils.capitalize(c.category)),
          datasets: [{
            data: topCategories.map(c => c.amount),
            backgroundColor: Utils.chartColors.slice(0, topCategories.length),
            borderWidth: 0,
            hoverOffset: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '70%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { usePointStyle: true, pointStyle: 'circle', padding: 15, font: { size: 11 } }
            }
          }
        }
      });
    }

    /* Spending Trend Line Chart */
    const trendCtx = document.getElementById('spending-trend-chart');
    if (trendCtx) {
      new Chart(trendCtx, {
        type: 'line',
        data: {
          labels: trendData.map(d => d.month),
          datasets: [
            {
              label: 'Expenses',
              data: trendData.map(d => d.expenses),
              borderColor: '#EF4444',
              backgroundColor: 'rgba(239,68,68,0.1)',
              fill: true,
              tension: 0.4,
              borderWidth: 2.5,
              pointRadius: 4,
              pointBackgroundColor: '#EF4444',
              pointBorderColor: isDark ? '#1E293B' : '#FFFFFF',
              pointBorderWidth: 2
            },
            {
              label: 'Savings',
              data: trendData.map(d => d.savings),
              borderColor: '#10B981',
              backgroundColor: 'rgba(16,185,129,0.1)',
              fill: true,
              tension: 0.4,
              borderWidth: 2.5,
              pointRadius: 4,
              pointBackgroundColor: '#10B981',
              pointBorderColor: isDark ? '#1E293B' : '#FFFFFF',
              pointBorderWidth: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: { usePointStyle: true, pointStyle: 'circle', padding: 20 }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              border: { display: false }
            },
            y: {
              grid: { color: gridColor },
              border: { display: false },
              ticks: {
                callback: val => '$' + Utils.formatCompact(val)
              }
            }
          }
        }
      });
    }
  }

  /* ---------- 12. Sidebar & Mobile Interactions ---------- */
  // Sidebar toggle
  const sidebarToggle = document.getElementById('sidebar-toggle');
  const sidebar = document.getElementById('sidebar');
  const mainContent = document.getElementById('main-content');

  if (sidebarToggle && sidebar) {
    // Restore state
    if (localStorage.getItem('ef_sidebar_collapsed') === 'true') {
      sidebar.classList.add('collapsed');
      if (mainContent) mainContent.classList.add('sidebar-collapsed');
    }

    sidebarToggle.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
      if (mainContent) mainContent.classList.toggle('sidebar-collapsed');
      localStorage.setItem('ef_sidebar_collapsed', sidebar.classList.contains('collapsed'));
    });
  }

  // Mobile menu
  const mobileToggle = document.getElementById('mobile-menu-toggle');
  const overlay = document.getElementById('sidebar-overlay');

  if (mobileToggle && sidebar) {
    mobileToggle.addEventListener('click', () => {
      sidebar.classList.toggle('mobile-open');
      if (overlay) overlay.classList.toggle('active');
    });

    if (overlay) {
      overlay.addEventListener('click', () => {
        sidebar.classList.remove('mobile-open');
        overlay.classList.remove('active');
      });
    }
  }
};

if (Store.isReady()) {
  initPage();
} else {
  document.addEventListener('storeReady', initPage);
}
