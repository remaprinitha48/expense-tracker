/* ============================================================
   ExpenseFlow AI — Income Page Scripts
   ============================================================ */
const initPage = () => {
  'use strict';
  const currency = Store.settings.get().currency || 'USD';
  let currentPage = 1;
  const perPage = 8;
  let filters = { search: '', category: '', sortBy: 'date', sortOrder: 'desc' };

  const renderSummary = () => {
    const all = Store.income.getAll();
    const now = new Date();
    const thisMonth = all.filter(i => {
      const d = new Date(i.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const total = thisMonth.reduce((s, i) => s + i.amount, 0);
    document.getElementById('summary-total').textContent = Utils.formatCurrency(total, currency);
    document.getElementById('summary-count').textContent = thisMonth.length;
    document.getElementById('summary-avg').textContent = Utils.formatCurrency(thisMonth.length > 0 ? total / thisMonth.length : 0, currency);
  };

  const renderIncome = () => {
    const container = document.getElementById('income-list');
    if (!container) return;
    const allItems = Store.income.getAll({ search: filters.search, category: filters.category, sortBy: filters.sortBy, sortOrder: filters.sortOrder });
    const totalPages = Math.ceil(allItems.length / perPage);
    const start = (currentPage - 1) * perPage;
    const pageItems = allItems.slice(start, start + perPage);

    if (pageItems.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/></svg></div><h3>No income recorded</h3><p>Add your first income source to start tracking.</p><button class="btn btn-secondary" onclick="openIncomeModal()">Add Income</button></div>';
    } else {
      container.innerHTML = pageItems.map(item => {
        const cat = Utils.getCategoryColor(item.category);
        return `<div class="item-card" data-id="${item.id}"><div class="item-icon" style="background:${cat.bg}">${cat.icon}</div><div class="item-details"><div class="item-description">${item.description}</div><div class="item-meta"><span class="category-tag cat-${item.category || 'others'}">${Utils.capitalize(item.category)}</span><span class="dot"></span><span>${Utils.formatDate(item.date, 'medium')}</span>${item.source ? `<span class="dot"></span><span>${item.source}</span>` : ''}</div></div><div class="item-amount income">+${Utils.formatCurrency(item.amount, currency)}</div><div class="item-actions"><button class="btn btn-icon btn-ghost" onclick="editIncome('${item.id}')" title="Edit"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button><button class="btn btn-icon btn-ghost delete" onclick="deleteIncome('${item.id}')" title="Delete"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button></div></div>`;
      }).join('');
    }

    const wrapper = document.getElementById('pagination-wrapper');
    if (wrapper) {
      wrapper.innerHTML = `<span class="pagination-info">Showing ${Math.min((currentPage-1)*perPage+1, allItems.length)} - ${Math.min(currentPage*perPage, allItems.length)} of ${allItems.length}</span><div class="pagination"><button class="pagination-btn" ${currentPage<=1?'disabled':''} onclick="goToPage(${currentPage-1})"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg></button>${Array.from({length:Math.min(totalPages,5)},(_,i)=>`<button class="pagination-btn ${i+1===currentPage?'active':''}" onclick="goToPage(${i+1})">${i+1}</button>`).join('')}<button class="pagination-btn" ${currentPage>=totalPages?'disabled':''} onclick="goToPage(${currentPage+1})"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></button></div>`;
    }
  };

  let editingId = null;
  window.openIncomeModal = (id = null) => {
    editingId = id;
    const form = document.getElementById('income-form');
    App.FormValidator.clearErrors(form);
    form.reset();
    if (id) {
      const item = Store.income.getById(id);
      if (item) {
        document.getElementById('modal-title').textContent = 'Edit Income';
        document.getElementById('inc-description').value = item.description;
        document.getElementById('inc-amount').value = item.amount;
        document.getElementById('inc-category').value = item.category;
        document.getElementById('inc-date').value = item.date.split('T')[0];
        document.getElementById('inc-source').value = item.source || '';
      }
    } else {
      document.getElementById('modal-title').textContent = 'Add Income';
      document.getElementById('inc-date').value = new Date().toISOString().split('T')[0];
    }
    App.Modal.open('income-modal');
  };
  window.editIncome = (id) => window.openIncomeModal(id);
  window.deleteIncome = async (id) => {
    const confirmed = await App.Modal.confirm({ title: 'Delete Income', message: 'Are you sure you want to delete this income entry?', confirmText: 'Delete', type: 'danger' });
    if (confirmed) { Store.income.delete(id); App.Toast.success('Deleted', 'Income entry removed.'); renderIncome(); renderSummary(); }
  };
  window.goToPage = (p) => { currentPage = p; renderIncome(); };

  const form = document.getElementById('income-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const { isValid } = App.FormValidator.validate(form);
      if (isValid) {
        const data = { description: document.getElementById('inc-description').value.trim(), amount: parseFloat(document.getElementById('inc-amount').value), category: document.getElementById('inc-category').value, date: new Date(document.getElementById('inc-date').value).toISOString(), source: document.getElementById('inc-source').value.trim() };
        if (editingId) { Store.income.update(editingId, data); App.Toast.success('Updated', 'Income updated.'); }
        else { Store.income.create(data); App.Toast.success('Added', 'Income recorded.'); }
        App.Modal.close('income-modal'); renderIncome(); renderSummary(); editingId = null;
      }
    });
  }

  document.getElementById('income-search')?.addEventListener('input', Utils.debounce(e => { filters.search = e.target.value; currentPage = 1; renderIncome(); }, 300));
  document.getElementById('filter-category')?.addEventListener('change', e => { filters.category = e.target.value; currentPage = 1; renderIncome(); });
  document.getElementById('filter-sort')?.addEventListener('change', e => { const [sb, so] = e.target.value.split('-'); filters.sortBy = sb; filters.sortOrder = so; currentPage = 1; renderIncome(); });

  renderSummary();
  renderIncome();
};

if (Store.isReady()) {
  initPage();
} else {
  document.addEventListener('storeReady', initPage);
}
