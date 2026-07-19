/* ============================================================
   ExpenseFlow AI — Reports Scripts
   Processes period filters, populates preview table, exports files.
   ============================================================ */

const initPage = () => {
  'use strict';

  const currency = Store.settings.get().currency || 'USD';
  let activePeriod = 'month'; // 'month', 'week', 'year', 'custom'
  let reportData = [];

  const getFilteredTransactions = () => {
    const expenses = Store.expenses.getAll().map(e => ({ ...e, type: 'Expense' }));
    const income = Store.income.getAll().map(i => ({ ...i, type: 'Income' }));
    let combined = [...expenses, ...income];

    // Filter by dates
    let startDate, endDate;
    const now = new Date();

    if (activePeriod === 'month') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      endDate = now;
    } else if (activePeriod === 'week') {
      startDate = new Date();
      startDate.setDate(now.getDate() - 7);
      endDate = now;
    } else if (activePeriod === 'year') {
      startDate = new Date(now.getFullYear(), 0, 1);
      endDate = now;
    } else if (activePeriod === 'custom') {
      const customStart = document.getElementById('report-start').value;
      const customEnd = document.getElementById('report-end').value;
      startDate = customStart ? new Date(customStart) : new Date(0);
      endDate = customEnd ? new Date(customEnd) : now;
      // Set end date to final hour of the day
      endDate.setHours(23, 59, 59, 999);
    }

    combined = combined.filter(t => {
      const d = new Date(t.date);
      return d >= startDate && d <= endDate;
    });

    // Sort by newest date
    combined.sort((a, b) => new Date(b.date) - new Date(a.date));
    return combined;
  };

  const renderReport = () => {
    const tableBody = document.getElementById('report-table-body');
    if (!tableBody) return;

    reportData = getFilteredTransactions();

    let totalIncome = 0;
    let totalExpenses = 0;

    if (reportData.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" class="text-center" style="padding:var(--space-8); color:var(--color-text-tertiary);">
            No transactions found for the selected period.
          </td>
        </tr>`;
    } else {
      tableBody.innerHTML = reportData.map(t => {
        const isExp = t.type === 'Expense';
        if (isExp) totalExpenses += t.amount;
        else totalIncome += t.amount;

        const catColor = Utils.getCategoryColor(t.category);

        return `
          <tr>
            <td>${Utils.formatDate(t.date, 'medium')}</td>
            <td><strong>${t.description}</strong></td>
            <td>
              <span class="badge ${isExp ? 'badge-danger' : 'badge-secondary'}">${t.type}</span>
            </td>
            <td>
              <span class="category-tag cat-${t.category}">${catColor.icon} ${Utils.capitalize(t.category)}</span>
            </td>
            <td>${t.paymentMethod || t.source || '—'}</td>
            <td class="text-right font-semibold ${isExp ? 'expense' : 'income'}" style="color:${isExp ? 'var(--color-danger-500)' : 'var(--color-secondary-600)'}">
              ${isExp ? '-' : '+'}${Utils.formatCurrency(t.amount, currency)}
            </td>
          </tr>`;
      }).join('');
    }

    // Render reports KPIs
    document.getElementById('report-kpi-income').textContent = Utils.formatCurrency(totalIncome, currency);
    document.getElementById('report-kpi-expenses').textContent = Utils.formatCurrency(totalExpenses, currency);
    const netFlow = totalIncome - totalExpenses;
    const netEl = document.getElementById('report-kpi-net');
    netEl.textContent = (netFlow >= 0 ? '+' : '') + Utils.formatCurrency(netFlow, currency);
    netEl.style.color = netFlow >= 0 ? 'var(--color-secondary-600)' : 'var(--color-danger-500)';
  };

  /* ---------- Switch periods ---------- */
  const periodSelector = document.getElementById('report-period-selector');
  if (periodSelector) {
    periodSelector.querySelectorAll('.report-option').forEach(opt => {
      opt.addEventListener('click', () => {
        periodSelector.querySelectorAll('.report-option').forEach(el => el.classList.remove('active'));
        opt.classList.add('active');
        activePeriod = opt.dataset.period;

        const customFilters = document.getElementById('custom-date-filters');
        if (activePeriod === 'custom') {
          customFilters.classList.remove('hidden');
          // Seed standard dates
          const now = new Date().toISOString().split('T')[0];
          document.getElementById('report-start').value = now;
          document.getElementById('report-end').value = now;
        } else {
          customFilters.classList.add('hidden');
        }

        renderReport();
      });
    });
  }

  // Apply custom dates click
  document.getElementById('apply-custom-dates')?.addEventListener('click', renderReport);

  /* ---------- Statement Exporters ---------- */
  window.exportData = (format) => {
    if (reportData.length === 0) {
      App.Toast.warning('Empty Report', 'There are no transactions in the current report to export.');
      return;
    }

    const filename = `ExpenseFlow_Report_${activePeriod}_${new Date().toISOString().split('T')[0]}`;

    if (format === 'csv') {
      // Map for standard columns
      const csvItems = reportData.map(r => ({
        Date: Utils.formatDate(r.date, 'iso'),
        Description: r.description,
        Type: r.type,
        Category: Utils.capitalize(r.category),
        Details: r.paymentMethod || r.source || '',
        Amount: r.amount
      }));
      Utils.exportToCSV(csvItems, `${filename}.csv`);
      App.Toast.success('Export Successful', 'Your report has been downloaded as CSV.');

    } else if (format === 'excel') {
      if (typeof XLSX === 'undefined') {
        App.Toast.error('Export Error', 'Spreadsheet exporter is currently loading. Please try again.');
        return;
      }
      const sheetData = reportData.map(r => [
        Utils.formatDate(r.date, 'iso'),
        r.description,
        r.type,
        Utils.capitalize(r.category),
        r.paymentMethod || r.source || '',
        r.amount
      ]);
      sheetData.unshift(['Date', 'Description', 'Type', 'Category', 'Details', 'Amount']); // headers

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(sheetData);
      XLSX.utils.book_append_sheet(wb, ws, 'Financial Statement');
      XLSX.writeFile(wb, `${filename}.xlsx`);
      App.Toast.success('Export Successful', 'Your report has been downloaded as Excel.');

    } else if (format === 'pdf') {
      const { jsPDF } = window.jspdf;
      if (!jsPDF) {
        App.Toast.error('Export Error', 'PDF generation toolkit is loading. Please try again.');
        return;
      }

      const doc = new jsPDF();
      
      // Document Styling / Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.setTextColor(37, 99, 235); // Blue
      doc.text('ExpenseFlow AI', 14, 20);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`Financial Report — Period: ${activePeriod.toUpperCase()}`, 14, 27);
      doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 32);
      
      // Line separation
      doc.setDrawColor(220);
      doc.line(14, 37, 196, 37);

      // Render items
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(50);
      doc.text('Date', 14, 46);
      doc.text('Description', 42, 46);
      doc.text('Type', 105, 46);
      doc.text('Category', 130, 46);
      doc.text('Amount', 175, 46);
      doc.line(14, 49, 196, 49);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      let y = 56;

      reportData.forEach((r, index) => {
        if (y > 280) { // page overflow
          doc.addPage();
          y = 20;
        }

        const dateStr = Utils.formatDate(r.date, 'short');
        const descStr = Utils.truncate(r.description, 32);
        const typeStr = r.type;
        const catStr = Utils.capitalize(r.category);
        const amtStr = `${r.type === 'Expense' ? '-' : '+'}$${r.amount.toFixed(2)}`;

        doc.text(dateStr, 14, y);
        doc.text(descStr, 42, y);
        doc.text(typeStr, 105, y);
        doc.text(catStr, 130, y);
        
        // Align amounts
        doc.text(amtStr, 175, y);

        y += 9;
      });

      doc.save(`${filename}.pdf`);
      App.Toast.success('Export Successful', 'Your statement has been downloaded as PDF.');
    }
  };

  renderReport();
};

if (Store.isReady()) {
  initPage();
} else {
  document.addEventListener('storeReady', initPage);
}
