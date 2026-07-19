/* ============================================================
   ExpenseFlow AI — Budget Planner Scripts
   ============================================================ */

const initPage = () => {
  'use strict';

  const currency = Store.settings.get().currency || 'USD';

  const renderBudgetPlanner = () => {
    const grid = document.getElementById('budget-grid');
    if (!grid) return;

    const allBudgets = Store.budgets.getAll();
    const allExpenses = Store.expenses.getAll();

    // Get current month's expenses
    const now = new Date();
    const thisMonthExpenses = allExpenses.filter(e => {
      const d = new Date(e.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });

    // Group expenses by category
    const expensesByCategory = {};
    thisMonthExpenses.forEach(e => {
      expensesByCategory[e.category] = (expensesByCategory[e.category] || 0) + e.amount;
    });

    let totalBudget = 0;
    let totalSpent = 0;

    if (allBudgets.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-state-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="20" height="20" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
          </div>
          <h3>No category budgets set</h3>
          <p>Set budget limits for categories like Food, Rent, etc., to control your spending.</p>
          <button class="btn btn-primary" onclick="openBudgetModal()">Set Category Budget</button>
        </div>`;
    } else {
      grid.innerHTML = allBudgets.map(b => {
        const spent = expensesByCategory[b.category] || 0;
        const limit = b.amount;
        totalBudget += limit;
        totalSpent += spent;

        const pct = limit > 0 ? Math.min(Math.round((spent / limit) * 100), 100) : 0;
        const isExceeded = spent > limit;
        const remaining = Math.max(0, limit - spent);
        const cat = Utils.getCategoryColor(b.category);

        let progressClass = 'success';
        if (pct > 90) progressClass = 'danger';
        else if (pct > 70) progressClass = 'warning';

        return `
          <div class="budget-card ${isExceeded ? 'budget-exceeded' : ''}">
            <div class="budget-card-header">
              <div class="budget-cat">
                <div class="budget-cat-icon" style="background:${cat.bg}">${cat.icon}</div>
                <div class="budget-cat-name">${Utils.capitalize(b.category)}</div>
              </div>
              <div class="item-actions">
                <button class="btn btn-icon btn-ghost btn-sm" onclick="editBudget('${b.id}')" title="Edit Limit">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                </button>
                <button class="btn btn-icon btn-ghost btn-sm delete" onclick="deleteBudget('${b.id}')" title="Remove Budget">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              </div>
            </div>
            
            <div class="progress-bar" style="height: 8px;">
              <div class="progress-fill ${progressClass}" style="width: ${pct}%;"></div>
            </div>

            <div class="budget-amounts">
              <span>Spent: <strong>${Utils.formatCurrency(spent, currency)}</strong></span>
              <span>Limit: <strong>${Utils.formatCurrency(limit, currency)}</strong></span>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:var(--space-3)">
              <span class="badge ${isExceeded ? 'badge-danger' : 'badge-neutral'}">${pct}% Used</span>
              <span style="font-size:var(--text-xs); font-weight:600; color:${isExceeded ? 'var(--color-danger-600)' : 'var(--color-secondary-600)'}">
                ${isExceeded ? 'Exceeded by ' + Utils.formatCurrency(spent - limit, currency) : Utils.formatCurrency(remaining, currency) + ' remaining'}
              </span>
            </div>
          </div>`;
      }).join('');
    }

    // Render summary KPI cards
    document.getElementById('total-budget-limit').textContent = Utils.formatCurrency(totalBudget, currency);
    document.getElementById('total-budget-spent').textContent = Utils.formatCurrency(totalSpent, currency);
    document.getElementById('total-budget-remaining').textContent = Utils.formatCurrency(Math.max(0, totalBudget - totalSpent), currency);
  };

  /* ---------- Modal operations ---------- */
  let editingId = null;

  window.openBudgetModal = (id = null) => {
    editingId = id;
    const form = document.getElementById('budget-form');
    const title = document.getElementById('budget-modal-title');
    const categorySelect = document.getElementById('budget-category');

    App.FormValidator.clearErrors(form);
    form.reset();
    categorySelect.disabled = false;

    if (id) {
      const item = Store.budgets.getById(id);
      if (item) {
        title.textContent = 'Edit Category Budget';
        categorySelect.value = item.category;
        categorySelect.disabled = true; // Category cannot be changed on edit
        document.getElementById('budget-amount').value = item.amount;
      }
    } else {
      title.textContent = 'Set Category Budget';
    }

    App.Modal.open('budget-modal');
  };

  window.editBudget = (id) => window.openBudgetModal(id);

  window.deleteBudget = async (id) => {
    const confirmed = await App.Modal.confirm({
      title: 'Remove Budget Limit',
      message: 'Are you sure you want to remove the budget limit for this category? Spent transactions will not be deleted.',
      confirmText: 'Remove',
      type: 'danger'
    });

    if (confirmed) {
      Store.budgets.delete(id);
      App.Toast.success('Removed', 'Category budget removed.');
      renderBudgetPlanner();
    }
  };

  // Submit budget limit
  const budgetForm = document.getElementById('budget-form');
  if (budgetForm) {
    budgetForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const { isValid } = App.FormValidator.validate(budgetForm);

      if (isValid) {
        const categorySelect = document.getElementById('budget-category');
        const data = {
          category: categorySelect.value,
          amount: parseFloat(document.getElementById('budget-amount').value),
          period: 'monthly'
        };

        if (editingId) {
          Store.budgets.update(editingId, data);
          App.Toast.success('Updated', 'Budget limit updated.');
        } else {
          // Check if budget limit already exists for this category
          const existing = Store.budgets.getAll().find(b => b.category === data.category);
          if (existing) {
            App.Toast.warning('Duplicate Budget', `A budget limit already exists for ${Utils.capitalize(data.category)}. Please edit it instead.`);
            return;
          }
          Store.budgets.create(data);
          App.Toast.success('Created', 'Category budget limit has been set.');
        }

        App.Modal.close('budget-modal');
        renderBudgetPlanner();
        editingId = null;
      }
    });
  }

  renderBudgetPlanner();
};

if (Store.isReady()) {
  initPage();
} else {
  document.addEventListener('storeReady', initPage);
}
