/* ============================================================
   ExpenseFlow AI — Expenses Page Scripts
   Full CRUD, filtering, searching, sorting, pagination
   ============================================================ */

const initPage = () => {
  'use strict';

  const currency = Store.settings.get().currency || 'USD';
  let currentPage = 1;
  const perPage = 8;
  let filters = { search: '', category: '', sortBy: 'date', sortOrder: 'desc' };

  /* ---------- Render Functions ---------- */

  const renderSummary = () => {
    const allExpenses = Store.expenses.getAll();
    const now = new Date();
    const thisMonth = allExpenses.filter(e => {
      const d = new Date(e.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const total = thisMonth.reduce((s, e) => s + e.amount, 0);
    const count = thisMonth.length;
    const avg = count > 0 ? total / count : 0;

    document.getElementById('summary-total').textContent = Utils.formatCurrency(total, currency);
    document.getElementById('summary-count').textContent = count;
    document.getElementById('summary-avg').textContent = Utils.formatCurrency(avg, currency);
  };

  const renderExpenses = () => {
    const container = document.getElementById('expenses-list');
    if (!container) return;

    const allItems = Store.expenses.getAll({
      search: filters.search,
      category: filters.category,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder
    });

    const totalPages = Math.ceil(allItems.length / perPage);
    const start = (currentPage - 1) * perPage;
    const pageItems = allItems.slice(start, start + perPage);

    if (pageItems.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
          <h3>No expenses found</h3>
          <p>Start tracking your spending by adding your first expense.</p>
          <button class="btn btn-primary" onclick="openExpenseModal()">Add Expense</button>
        </div>`;
    } else {
      container.innerHTML = pageItems.map(item => {
        const cat = Utils.getCategoryColor(item.category);
        return `
        <div class="item-card" data-id="${item.id}">
          <div class="item-icon" style="background:${cat.bg}">${cat.icon}</div>
          <div class="item-details">
            <div class="item-description">${item.description}</div>
            <div class="item-meta">
              <span class="category-tag cat-${item.category}">${Utils.capitalize(item.category)}</span>
              <span class="dot"></span>
              <span>${Utils.formatDate(item.date, 'medium')}</span>
              ${item.paymentMethod ? `<span class="dot"></span><span>${item.paymentMethod}</span>` : ''}
            </div>
          </div>
          <div class="item-amount expense">-${Utils.formatCurrency(item.amount, currency)}</div>
          <div class="item-actions">
            <button class="btn btn-icon btn-ghost" onclick="editExpense('${item.id}')" aria-label="Edit" title="Edit">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="btn btn-icon btn-ghost delete" onclick="deleteExpense('${item.id}')" aria-label="Delete" title="Delete">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </div>`;
      }).join('');
    }

    // Pagination
    renderPagination(allItems.length, totalPages);
  };

  const renderPagination = (total, totalPages) => {
    const wrapper = document.getElementById('pagination-wrapper');
    if (!wrapper) return;

    wrapper.innerHTML = `
      <span class="pagination-info">Showing ${Math.min((currentPage-1)*perPage+1, total)} - ${Math.min(currentPage*perPage, total)} of ${total} expenses</span>
      <div class="pagination">
        <button class="pagination-btn" ${currentPage <= 1 ? 'disabled' : ''} onclick="goToPage(${currentPage-1})">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        ${Array.from({length: Math.min(totalPages, 5)}, (_, i) => {
          const page = i + 1;
          return `<button class="pagination-btn ${page === currentPage ? 'active' : ''}" onclick="goToPage(${page})">${page}</button>`;
        }).join('')}
        ${totalPages > 5 ? `<span style="padding:0 var(--space-2);color:var(--color-text-tertiary)">...</span><button class="pagination-btn ${totalPages === currentPage ? 'active' : ''}" onclick="goToPage(${totalPages})">${totalPages}</button>` : ''}
        <button class="pagination-btn" ${currentPage >= totalPages ? 'disabled' : ''} onclick="goToPage(${currentPage+1})">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
      </div>`;
  };

  /* ---------- Modal Functions ---------- */
  let editingId = null;

  window.openExpenseModal = (id = null) => {
    editingId = id;
    const form = document.getElementById('expense-form');
    const title = document.getElementById('modal-title');

    App.FormValidator.clearErrors(form);
    form.reset();

    if (id) {
      const item = Store.expenses.getById(id);
      if (item) {
        title.textContent = 'Edit Expense';
        document.getElementById('exp-description').value = item.description;
        document.getElementById('exp-amount').value = item.amount;
        document.getElementById('exp-category').value = item.category;
        document.getElementById('exp-date').value = item.date.split('T')[0];
        document.getElementById('exp-payment').value = item.paymentMethod || '';
      }
    } else {
      title.textContent = 'Add Expense';
      document.getElementById('exp-date').value = new Date().toISOString().split('T')[0];
    }

    App.Modal.open('expense-modal');
  };

  window.editExpense = (id) => window.openExpenseModal(id);

  window.deleteExpense = async (id) => {
    const confirmed = await App.Modal.confirm({
      title: 'Delete Expense',
      message: 'Are you sure you want to delete this expense? This action cannot be undone.',
      confirmText: 'Delete',
      type: 'danger'
    });

    if (confirmed) {
      Store.expenses.delete(id);
      App.Toast.success('Deleted', 'Expense has been removed.');
      renderExpenses();
      renderSummary();
    }
  };

  window.goToPage = (page) => {
    currentPage = page;
    renderExpenses();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /* ---------- Form Submission ---------- */
  const form = document.getElementById('expense-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const { isValid } = App.FormValidator.validate(form);

      if (isValid) {
        const data = {
          description: document.getElementById('exp-description').value.trim(),
          amount: parseFloat(document.getElementById('exp-amount').value),
          category: document.getElementById('exp-category').value,
          date: new Date(document.getElementById('exp-date').value).toISOString(),
          paymentMethod: document.getElementById('exp-payment').value
        };

        if (editingId) {
          Store.expenses.update(editingId, data);
          App.Toast.success('Updated', 'Expense has been updated.');
        } else {
          Store.expenses.create(data);
          App.Toast.success('Added', 'New expense has been recorded.');
        }

        App.Modal.close('expense-modal');
        renderExpenses();
        renderSummary();
        editingId = null;
      }
    });
  }

  /* ---------- Filters ---------- */
  const searchInput = document.getElementById('expense-search');
  if (searchInput) {
    searchInput.addEventListener('input', Utils.debounce((e) => {
      filters.search = e.target.value.trim();
      currentPage = 1;
      renderExpenses();
    }, 300));
  }

  const categoryFilter = document.getElementById('filter-category');
  if (categoryFilter) {
    categoryFilter.addEventListener('change', (e) => {
      filters.category = e.target.value;
      currentPage = 1;
      renderExpenses();
    });
  }

  const sortSelect = document.getElementById('filter-sort');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      const [sortBy, sortOrder] = e.target.value.split('-');
      filters.sortBy = sortBy;
      filters.sortOrder = sortOrder;
      currentPage = 1;
      renderExpenses();
    });
  }

  /* ---------- Initial Render ---------- */
  renderSummary();
  renderExpenses();
};

if (Store.isReady()) {
  initPage();
} else {
  document.addEventListener('storeReady', initPage);
}
