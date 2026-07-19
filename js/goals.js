/* ============================================================
   ExpenseFlow AI — Savings Goals Scripts
   ============================================================ */

const initPage = () => {
  'use strict';

  const currency = Store.settings.get().currency || 'USD';

  const renderSavingsGoals = () => {
    const grid = document.getElementById('goals-grid');
    if (!grid) return;

    const allGoals = Store.goals.getAll();

    if (allGoals.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-state-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
          </div>
          <h3>No savings goals yet</h3>
          <p>Create a savings goal to start tracking progress towards your big purchases or emergency funds.</p>
          <button class="btn btn-primary" onclick="openGoalModal()">Create Savings Goal</button>
        </div>`;
    } else {
      grid.innerHTML = allGoals.map(g => {
        const pct = Utils.calcPercentage(g.currentAmount, g.targetAmount);
        const isCompleted = g.currentAmount >= g.targetAmount;
        const color = g.color || '#2563EB';

        let progressClass = '';
        if (pct >= 100) progressClass = 'success';
        else if (pct >= 50) progressClass = 'warning';

        return `
          <div class="goal-card ${isCompleted ? 'goal-completed' : ''}" style="border-top: 4px solid ${color};">
            <div class="goal-card-icon">${g.icon || '🎯'}</div>
            <h3>${g.name}</h3>
            
            <div class="goal-amounts">
              <strong>${Utils.formatCurrency(g.currentAmount, currency)}</strong>
              <span style="color: var(--color-text-tertiary);">saved of ${Utils.formatCurrency(g.targetAmount, currency)}</span>
            </div>

            <div class="progress-bar" style="height: 10px; margin: var(--space-4) 0 var(--space-2) 0;">
              <div class="progress-fill ${progressClass}" style="width: ${pct}%; background: ${color}"></div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="badge ${isCompleted ? 'badge-secondary' : 'badge-neutral'}" style="font-size:11px;">
                ${pct}% Complete
              </span>
              ${g.deadline ? `<span class="goal-deadline">Due by ${Utils.formatDate(g.deadline, 'short')}</span>` : ''}
            </div>

            <div class="divider" style="margin: var(--space-4) 0 var(--space-3) 0;"></div>

            <div class="flex justify-between items-center">
              <button class="btn btn-primary btn-sm" onclick="openAddFundsModal('${g.id}')" ${isCompleted ? 'disabled' : ''}>
                Add Funds
              </button>
              <div class="item-actions">
                <button class="btn btn-icon btn-ghost btn-sm" onclick="editGoal('${g.id}')" title="Edit Goal">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                </button>
                <button class="btn btn-icon btn-ghost btn-sm delete" onclick="deleteGoal('${g.id}')" title="Delete Goal">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              </div>
            </div>
          </div>`;
      }).join('');
    }
  };

  /* ---------- Modal operations ---------- */
  let editingId = null;

  window.openGoalModal = (id = null) => {
    editingId = id;
    const form = document.getElementById('goal-form');
    const title = document.getElementById('goal-modal-title');

    App.FormValidator.clearErrors(form);
    form.reset();

    if (id) {
      const goal = Store.goals.getById(id);
      if (goal) {
        title.textContent = 'Edit Savings Goal';
        document.getElementById('goal-name').value = goal.name;
        document.getElementById('goal-target').value = goal.targetAmount;
        document.getElementById('goal-current').value = goal.currentAmount;
        if (goal.deadline) {
          document.getElementById('goal-deadline').value = goal.deadline.split('T')[0];
        }
        document.getElementById('goal-icon').value = goal.icon || '🎯';
        document.getElementById('goal-color').value = goal.color || '#2563EB';
      }
    } else {
      title.textContent = 'Create Savings Goal';
    }

    App.Modal.open('goal-modal');
  };

  window.editGoal = (id) => window.openGoalModal(id);

  window.deleteGoal = async (id) => {
    const confirmed = await App.Modal.confirm({
      title: 'Delete Savings Goal',
      message: 'Are you sure you want to delete this savings goal? Any saved progress detail will be deleted.',
      confirmText: 'Delete',
      type: 'danger'
    });

    if (confirmed) {
      Store.goals.delete(id);
      App.Toast.success('Deleted', 'Savings goal deleted.');
      renderSavingsGoals();
    }
  };

  // Submit main goal form
  const goalForm = document.getElementById('goal-form');
  if (goalForm) {
    goalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const { isValid } = App.FormValidator.validate(goalForm);

      if (isValid) {
        const currentAmountVal = document.getElementById('goal-current').value;
        const currentAmount = currentAmountVal ? parseFloat(currentAmountVal) : 0;
        const targetAmount = parseFloat(document.getElementById('goal-target').value);
        const deadlineVal = document.getElementById('goal-deadline').value;

        const data = {
          name: document.getElementById('goal-name').value.trim(),
          targetAmount,
          currentAmount,
          deadline: deadlineVal ? new Date(deadlineVal).toISOString() : null,
          icon: document.getElementById('goal-icon').value,
          color: document.getElementById('goal-color').value
        };

        if (editingId) {
          Store.goals.update(editingId, data);
          App.Toast.success('Updated', 'Savings goal has been updated.');
          if (currentAmount >= targetAmount) {
            Utils.showConfetti();
            App.Toast.success('Goal Achieved!', `Congratulations! You have completed your goal "${data.name}"!`);
          }
        } else {
          Store.goals.create(data);
          App.Toast.success('Created', 'New savings goal has been created.');
          if (currentAmount >= targetAmount) {
            Utils.showConfetti();
          }
        }

        App.Modal.close('goal-modal');
        renderSavingsGoals();
        editingId = null;
      }
    });
  }

  /* ---------- Add Funds operations ---------- */
  let activeGoalIdForFunds = null;

  window.openAddFundsModal = (id) => {
    activeGoalIdForFunds = id;
    const goal = Store.goals.getById(id);
    if (!goal) return;

    document.getElementById('add-funds-goal-name').textContent = `Adding savings for: ${goal.name}`;
    const form = document.getElementById('add-funds-form');
    App.FormValidator.clearErrors(form);
    form.reset();

    App.Modal.open('add-funds-modal');
  };

  const addFundsForm = document.getElementById('add-funds-form');
  if (addFundsForm) {
    addFundsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const { isValid } = App.FormValidator.validate(addFundsForm);

      if (isValid && activeGoalIdForFunds) {
        const amountToAdd = parseFloat(document.getElementById('funds-amount').value);
        const goal = Store.goals.getById(activeGoalIdForFunds);

        if (goal) {
          const newCurrent = goal.currentAmount + amountToAdd;
          Store.goals.update(activeGoalIdForFunds, { currentAmount: newCurrent });

          App.Toast.success('Savings Added', `Added ${Utils.formatCurrency(amountToAdd, currency)} to your goal.`);

          if (newCurrent >= goal.targetAmount) {
            setTimeout(() => {
              Utils.showConfetti();
              App.Toast.success('Goal Achieved!', `🎉 Amazing job! You reached your savings goal of ${Utils.formatCurrency(goal.targetAmount, currency)}!`);
            }, 600);
          }

          App.Modal.close('add-funds-modal');
          renderSavingsGoals();
          activeGoalIdForFunds = null;
        }
      }
    });
  }

  renderSavingsGoals();
};

if (Store.isReady()) {
  initPage();
} else {
  document.addEventListener('storeReady', initPage);
}
