/* ============================================================
   ExpenseFlow AI — Bill Reminders Scripts
   ============================================================ */

const initPage = () => {
  'use strict';

  const currency = Store.settings.get().currency || 'USD';
  let activeTab = 'upcoming'; // 'upcoming' or 'paid'

  const renderBills = () => {
    const grid = document.getElementById('bills-grid');
    if (!grid) return;

    const allBills = Store.bills.getAll();
    const filtered = allBills.filter(b => b.status === activeTab);

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-state-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
          </div>
          <h3>No ${activeTab} bills</h3>
          <p>${activeTab === 'upcoming' ? 'Great job! You do not have any pending bills to pay.' : 'Bills you mark as paid will appear here.'}</p>
          ${activeTab === 'upcoming' ? '<button class="btn btn-primary" onclick="openBillModal()">Add Bill Reminder</button>' : ''}
        </div>`;
    } else {
      grid.innerHTML = filtered.map(b => {
        const dueDate = new Date(b.dueDate);
        const diffDays = Math.ceil((dueDate - new Date()) / (1000 * 60 * 60 * 24));
        const isOverdue = diffDays < 0 && b.status === 'upcoming';
        const isDueSoon = diffDays >= 0 && diffDays <= 3 && b.status === 'upcoming';

        const categoryIcons = {
          electricity: { icon: '⚡', bg: '#FEF3C7' },
          internet: { icon: '🌐', bg: '#CFFAFE' },
          rent: { icon: '🏠', bg: '#F5F3FF' },
          emi: { icon: '💳', bg: '#FFF7ED' },
          insurance: { icon: '🛡️', bg: '#F0FDF4' },
          creditcard: { icon: '💳', bg: '#FEE2E2' },
          subscription: { icon: '🎬', bg: '#EDE9FE' }
        };

        const cat = categoryIcons[b.category] || { icon: '📄', bg: '#F1F5F9' };

        return `
          <div class="bill-card ${isOverdue ? 'bill-overdue' : ''}">
            <div class="bill-card-icon" style="background:${cat.bg}">${cat.icon}</div>
            
            <div class="bill-card-info">
              <div class="bill-card-name">${b.name}</div>
              <div class="bill-card-due">
                ${b.status === 'paid' 
                  ? 'Paid on ' + Utils.formatDate(b.dueDate) 
                  : (isOverdue 
                    ? `<span style="color:var(--color-danger-500); font-weight:600;">Overdue by ${Math.abs(diffDays)} days</span>` 
                    : (isDueSoon 
                      ? `<span style="color:var(--color-accent-600); font-weight:600;">Due in ${diffDays} days</span>` 
                      : 'Due ' + Utils.formatDate(b.dueDate)
                    )
                  )
                }
              </div>
            </div>

            <div class="bill-card-right">
              <div class="bill-card-amount">${Utils.formatCurrency(b.amount, currency)}</div>
              ${b.recurring ? '<span class="badge badge-primary" style="font-size:9px; padding: 1px 4px; margin-top:2px;">Recurring</span>' : ''}
            </div>

            <div class="item-actions" style="margin-left: var(--space-2)">
              ${b.status === 'upcoming' 
                ? `<button class="btn btn-icon btn-ghost btn-sm" onclick="markAsPaid('${b.id}')" title="Mark as Paid" style="color:var(--color-secondary-600);">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
                   </button>`
                : ''
              }
              <button class="btn btn-icon btn-ghost btn-sm" onclick="editBill('${b.id}')" title="Edit Bill">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
              <button class="btn btn-icon btn-ghost btn-sm delete" onclick="deleteBill('${b.id}')" title="Delete Bill">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </div>`;
      }).join('');
    }
  };

  /* ---------- Switch tabs ---------- */
  const tabContainer = document.getElementById('bills-tabs');
  if (tabContainer) {
    tabContainer.querySelectorAll('.tab').forEach(t => {
      t.addEventListener('click', () => {
        tabContainer.querySelectorAll('.tab').forEach(el => el.classList.remove('active'));
        t.classList.add('active');
        activeTab = t.dataset.tab;
        renderBills();
      });
    });
  }

  /* ---------- Modal operations ---------- */
  let editingId = null;

  window.openBillModal = (id = null) => {
    editingId = id;
    const form = document.getElementById('bill-form');
    const title = document.getElementById('bill-modal-title');

    App.FormValidator.clearErrors(form);
    form.reset();

    if (id) {
      const bill = Store.bills.getById(id);
      if (bill) {
        title.textContent = 'Edit Bill Reminder';
        document.getElementById('bill-name').value = bill.name;
        document.getElementById('bill-amount').value = bill.amount;
        document.getElementById('bill-category').value = bill.category;
        document.getElementById('bill-duedate').value = bill.dueDate.split('T')[0];
        document.getElementById('bill-recurring').checked = bill.recurring;
      }
    } else {
      title.textContent = 'Add Bill Reminder';
      document.getElementById('bill-duedate').value = new Date().toISOString().split('T')[0];
    }

    App.Modal.open('bill-modal');
  };

  window.editBill = (id) => window.openBillModal(id);

  window.deleteBill = async (id) => {
    const confirmed = await App.Modal.confirm({
      title: 'Delete Bill Reminder',
      message: 'Are you sure you want to delete this bill reminder?',
      confirmText: 'Delete',
      type: 'danger'
    });

    if (confirmed) {
      Store.bills.delete(id);
      App.Toast.success('Deleted', 'Bill reminder removed.');
      renderBills();
    }
  };

  window.markAsPaid = async (id) => {
    const bill = Store.bills.getById(id);
    if (!bill) return;

    const confirmed = await App.Modal.confirm({
      title: 'Mark Bill as Paid',
      message: `Would you like to record an expense transaction for ${Utils.formatCurrency(bill.amount, currency)} under category "bills"?`,
      confirmText: 'Record & Mark Paid',
      confirmButtonClass: 'btn-secondary',
      type: 'info'
    });

    if (confirmed) {
      // 1. Mark bill as paid
      Store.bills.update(id, { status: 'paid' });

      // 2. Create expense transaction
      Store.expenses.create({
        description: `Paid Bill: ${bill.name}`,
        amount: bill.amount,
        category: 'bills',
        date: new Date().toISOString(),
        paymentMethod: 'Bank Transfer'
      });

      // 3. Create a notification
      Store.notifications.create({
        type: 'success',
        title: 'Bill Paid',
        message: `Your bill "${bill.name}" of ${Utils.formatCurrency(bill.amount, currency)} has been recorded as paid.`,
        read: false,
        date: new Date().toISOString()
      });

      App.Toast.success('Bill Paid', 'Bill marked as paid and expense recorded.');
      renderBills();
    }
  };

  // Submit bill reminder
  const billForm = document.getElementById('bill-form');
  if (billForm) {
    billForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const { isValid } = App.FormValidator.validate(billForm);

      if (isValid) {
        const data = {
          name: document.getElementById('bill-name').value.trim(),
          amount: parseFloat(document.getElementById('bill-amount').value),
          category: document.getElementById('bill-category').value,
          dueDate: new Date(document.getElementById('bill-duedate').value).toISOString(),
          recurring: document.getElementById('bill-recurring').checked,
          status: 'upcoming'
        };

        if (editingId) {
          Store.bills.update(editingId, data);
          App.Toast.success('Updated', 'Bill reminder updated.');
        } else {
          Store.bills.create(data);
          App.Toast.success('Created', 'Bill reminder created.');
        }

        App.Modal.close('bill-modal');
        renderBills();
        editingId = null;
      }
    });
  }

  renderBills();
};

if (Store.isReady()) {
  initPage();
} else {
  document.addEventListener('storeReady', initPage);
}
