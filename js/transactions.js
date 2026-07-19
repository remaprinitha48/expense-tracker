/* ============================================================
   ExpenseFlow AI — Transaction History Scripts
   ============================================================ */

const initPage = () => {
  'use strict';

  const currency = Store.settings.get().currency || 'USD';
  let currentPage = 1;
  const perPage = 10;
  let filters = { search: '', type: '', sortBy: 'date', sortOrder: 'desc' };

  const getCombinedTransactions = () => {
    let expList = [];
    let incList = [];

    if (filters.type === '' || filters.type === 'expense') {
      expList = Store.expenses.getAll({ search: filters.search }).map(e => ({ ...e, type: 'expense' }));
    }

    if (filters.type === '' || filters.type === 'income') {
      incList = Store.income.getAll({ search: filters.search }).map(i => ({ ...i, type: 'income' }));
    }

    const combined = [...expList, ...incList];

    // Sort
    combined.sort((a, b) => {
      let valA = a[filters.sortBy];
      let valB = b[filters.sortBy];

      if (filters.sortBy === 'date') {
        valA = new Date(valA);
        valB = new Date(valB);
      }

      if (typeof valA === 'string') {
        return filters.sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return filters.sortOrder === 'asc' ? valA - valB : valB - valA;
    });

    return combined;
  };

  const renderTransactions = () => {
    const tbody = document.getElementById('tx-table-body');
    if (!tbody) return;

    const allTx = getCombinedTransactions();
    const totalPages = Math.ceil(allTx.length / perPage);
    const start = (currentPage - 1) * perPage;
    const pageTx = allTx.slice(start, start + perPage);

    if (pageTx.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="text-center" style="padding: var(--space-8); color: var(--color-text-tertiary);">
            No transactions found.
          </td>
        </tr>`;
    } else {
      tbody.innerHTML = pageTx.map(t => {
        const isExp = t.type === 'expense';
        const cat = Utils.getCategoryColor(t.category);
        const details = t.paymentMethod || t.source || '—';

        return `
          <tr>
            <td>${Utils.formatDate(t.date, 'medium')}</td>
            <td><strong>${t.description}</strong></td>
            <td>
              <span class="badge ${isExp ? 'badge-danger' : 'badge-secondary'}">${Utils.capitalize(t.type)}</span>
            </td>
            <td>
              <span class="category-tag cat-${t.category}">${cat.icon} ${Utils.capitalize(t.category)}</span>
            </td>
            <td>${details}</td>
            <td class="text-right font-semibold ${isExp ? 'expense' : 'income'}" style="color:${isExp ? 'var(--color-danger-500)' : 'var(--color-secondary-600)'}">
              ${isExp ? '-' : '+'}${Utils.formatCurrency(t.amount, currency)}
            </td>
            <td class="text-center">
              <button class="btn btn-icon btn-ghost btn-sm delete" onclick="deleteTx('${t.id}', '${t.type}')" title="Delete Transaction">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </td>
          </tr>`;
      }).join('');
    }

    renderPagination(allTx.length, totalPages);
  };

  const renderPagination = (total, totalPages) => {
    const wrapper = document.getElementById('pagination-wrapper');
    if (!wrapper) return;

    if (total === 0) {
      wrapper.innerHTML = '';
      return;
    }

    wrapper.innerHTML = `
      <span class="pagination-info">Showing ${Math.min((currentPage - 1) * perPage + 1, total)} - ${Math.min(currentPage * perPage, total)} of ${total} transactions</span>
      <div class="pagination">
        <button class="pagination-btn" ${currentPage <= 1 ? 'disabled' : ''} onclick="goToPage(${currentPage - 1})">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        ${Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
          const pg = i + 1;
          return `<button class="pagination-btn ${pg === currentPage ? 'active' : ''}" onclick="goToPage(${pg})">${pg}</button>`;
        }).join('')}
        <button class="pagination-btn" ${currentPage >= totalPages ? 'disabled' : ''} onclick="goToPage(${currentPage + 1})">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
      </div>`;
  };

  window.goToPage = (page) => {
    currentPage = page;
    renderTransactions();
  };

  window.deleteTx = async (id, type) => {
    const confirmed = await App.Modal.confirm({
      title: 'Delete Transaction',
      message: 'Are you sure you want to permanently delete this transaction from your ledger?',
      confirmText: 'Delete',
      type: 'danger'
    });

    if (confirmed) {
      if (type === 'expense') {
        Store.expenses.delete(id);
      } else {
        Store.income.delete(id);
      }

      App.Toast.success('Deleted', 'Transaction has been deleted successfully.');
      renderTransactions();
    }
  };

  /* ---------- Filter Event Bindings ---------- */
  document.getElementById('tx-search')?.addEventListener('input', Utils.debounce((e) => {
    filters.search = e.target.value.trim();
    currentPage = 1;
    renderTransactions();
  }, 300));

  document.getElementById('filter-type')?.addEventListener('change', (e) => {
    filters.type = e.target.value;
    currentPage = 1;
    renderTransactions();
  });

  document.getElementById('filter-sort')?.addEventListener('change', (e) => {
    const [sortBy, sortOrder] = e.target.value.split('-');
    filters.sortBy = sortBy;
    filters.sortOrder = sortOrder;
    currentPage = 1;
    renderTransactions();
  });

  renderTransactions();
};

if (Store.isReady()) {
  initPage();
} else {
  document.addEventListener('storeReady', initPage);
}
