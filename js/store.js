/* ============================================================
   ExpenseFlow AI — Data Store (Supabase + localStorage Hybrid)
   If running via server.js, fetches/writes to Supabase PostgreSQL.
   Otherwise, falls back seamlessly to localStorage mode.
   ============================================================ */

const Store = (() => {
  'use strict';

  /* ---------- Local Storage Keys (Fallback Mode) ---------- */
  const KEYS = {
    USER: 'ef_user',
    EXPENSES: 'ef_expenses',
    INCOME: 'ef_income',
    BUDGETS: 'ef_budgets',
    GOALS: 'ef_goals',
    BILLS: 'ef_bills',
    SETTINGS: 'ef_settings',
    NOTIFICATIONS: 'ef_notifications',
    INITIALIZED: 'ef_initialized'
  };

  // Centralized Database Cache (holds fetched values from Supabase / localStorage)
  const cache = {
    user: null,
    settings: null,
    expenses: [],
    income: [],
    budgets: [],
    goals: [],
    bills: [],
    notifications: []
  };

  let apiMode = false;

  /* ---------- Core Storage Fallbacks ---------- */
  const getLocalStorage = (key) => {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.error(`Store.getLocalStorage error for ${key}:`, e);
      return null;
    }
  };

  const setLocalStorage = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error(`Store.setLocalStorage error for ${key}:`, e);
      return false;
    }
  };

  const getActiveUserId = () => {
    return localStorage.getItem('ef_active_user_id') || 'u1';
  };

  const getApiBaseUrl = () => {
    if (typeof window === 'undefined') return '';
    if (window.location.protocol === 'file:' || (window.location.port !== '3000' && window.location.port !== '')) {
      return 'http://localhost:3000';
    }
    return '';
  };

  /* ---------- API Services ---------- */
  const loadFromAPI = async () => {
    try {
      const activeUserId = getActiveUserId();
      const baseUrl = getApiBaseUrl();
      const endpoints = [
        '/api/user',
        '/api/settings',
        '/api/expenses',
        '/api/income',
        '/api/budgets',
        '/api/goals',
        '/api/bills',
        '/api/notifications'
      ];

      const [user, settings, expenses, income, budgets, goals, bills, notifications] = await Promise.all(
        endpoints.map(url => fetch(baseUrl + url, {
          headers: { 'X-User-Id': activeUserId }
        }).then(res => {
          if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
          return res.json();
        }))
      );

      cache.user = user;
      cache.settings = settings;
      cache.expenses = expenses;
      cache.income = income;
      cache.budgets = budgets;
      cache.goals = goals;
      cache.bills = bills;
      cache.notifications = notifications;

      apiMode = true;
      console.log(`ExpenseFlow AI connected to Supabase backend API for user ${activeUserId}!`);
      return true;
    } catch (e) {
      console.warn('API Server not detected or connection failed. Falling back to LocalStorage mode.', e);
      apiMode = false;
      return false;
    }
  };

  const syncWriteToAPI = (endpoint, method, data = null) => {
    if (!apiMode) return;
    const activeUserId = getActiveUserId();
    const baseUrl = getApiBaseUrl();
    
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': activeUserId
      }
    };
    if (data) {
      options.body = JSON.stringify(data);
    }

    fetch(baseUrl + endpoint, options).catch(err => {
      console.error(`Failed to sync write to API [${method} ${endpoint}]:`, err);
    });
  };

  /* ---------- CRUD Factory ---------- */
  const createCRUD = (key, apiEndpoint) => ({
    getAll: (filters = {}) => {
      let items = cache[key] || [];

      // Apply filters
      if (filters.category) {
        items = items.filter(i => i.category === filters.category);
      }
      if (filters.startDate) {
        items = items.filter(i => new Date(i.date) >= new Date(filters.startDate));
      }
      if (filters.endDate) {
        items = items.filter(i => new Date(i.date) <= new Date(filters.endDate));
      }
      if (filters.minAmount !== undefined) {
        items = items.filter(i => i.amount >= filters.minAmount);
      }
      if (filters.maxAmount !== undefined) {
        items = items.filter(i => i.amount <= filters.maxAmount);
      }
      if (filters.search) {
        const q = filters.search.toLowerCase();
        items = items.filter(i =>
          (i.description || '').toLowerCase().includes(q) ||
          (i.category || '').toLowerCase().includes(q)
        );
      }

      // Sort
      if (filters.sortBy) {
        const order = filters.sortOrder || 'desc';
        items.sort((a, b) => {
          let valA = a[filters.sortBy];
          let valB = b[filters.sortBy];
          if (filters.sortBy === 'date') {
            valA = new Date(valA);
            valB = new Date(valB);
          }
          if (typeof valA === 'string') {
            return order === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
          }
          return order === 'asc' ? valA - valB : valB - valA;
        });
      }

      return items;
    },

    getById: (id) => {
      const items = cache[key] || [];
      return items.find(i => i.id === id) || null;
    },

    create: (data) => {
      const items = cache[key] || [];
      const newItem = {
        ...data,
        id: data.id || Utils.generateId(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      items.unshift(newItem);
      cache[key] = items;

      if (apiMode) {
        syncWriteToAPI(apiEndpoint, 'POST', newItem);
      } else {
        setLocalStorage(KEYS[key.toUpperCase()], items);
      }
      return newItem;
    },

    update: (id, data) => {
      const items = cache[key] || [];
      const index = items.findIndex(i => i.id === id);
      if (index === -1) return null;
      
      items[index] = {
        ...items[index],
        ...data,
        id,
        updatedAt: new Date().toISOString()
      };
      cache[key] = items;

      if (apiMode) {
        syncWriteToAPI(`${apiEndpoint}/${id}`, 'PUT', items[index]);
      } else {
        setLocalStorage(KEYS[key.toUpperCase()], items);
      }
      return items[index];
    },

    delete: (id) => {
      const items = cache[key] || [];
      const filtered = items.filter(i => i.id !== id);
      const isDeleted = filtered.length < items.length;
      cache[key] = filtered;

      if (apiMode) {
        syncWriteToAPI(`${apiEndpoint}/${id}`, 'DELETE');
      } else {
        setLocalStorage(KEYS[key.toUpperCase()], filtered);
      }
      return isDeleted;
    },

    count: (filters = {}) => {
      return cache[key].length;
    }
  });

  /* ---------- Domain-Specific Stores ---------- */
  const expenses = createCRUD('expenses', '/api/expenses');
  const income = createCRUD('income', '/api/income');
  const budgets = createCRUD('budgets', '/api/budgets');
  const goals = createCRUD('goals', '/api/goals');
  const bills = createCRUD('bills', '/api/bills');
  const notifications = createCRUD('notifications', '/api/notifications');

  /* ---------- User Store ---------- */
  const user = {
    get: () => cache.user || getDefaultUser(),
    update: (data) => {
      const current = user.get();
      const updated = { ...current, ...data };
      cache.user = updated;

      if (apiMode) {
        syncWriteToAPI('/api/user', 'PUT', updated);
      } else {
        setLocalStorage(KEYS.USER, updated);
      }
      return updated;
    }
  };

  /* ---------- Settings Store ---------- */
  const settings = {
    get: () => cache.settings || getDefaultSettings(),
    update: (data) => {
      const current = settings.get();
      const updated = { ...current, ...data };
      cache.settings = updated;

      if (apiMode) {
        syncWriteToAPI('/api/settings', 'PUT', updated);
      } else {
        setLocalStorage(KEYS.SETTINGS, updated);
      }
      return updated;
    }
  };

  /* ---------- Dashboard Aggregations ---------- */
  const dashboard = {
    getSummary: () => {
      const now = new Date();
      const thisMonth = now.getMonth();
      const thisYear = now.getFullYear();

      const allExpenses = expenses.getAll();
      const allIncome = income.getAll();

      const monthlyExpenses = allExpenses.filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
      });

      const monthlyIncome = allIncome.filter(i => {
        const d = new Date(i.date);
        return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
      });

      const totalIncome = monthlyIncome.reduce((sum, i) => sum + i.amount, 0);
      const totalExpenses = monthlyExpenses.reduce((sum, e) => sum + e.amount, 0);
      const balance = totalIncome - totalExpenses;
      const savings = Math.max(0, balance);

      // Previous month for comparison
      const prevMonth = thisMonth === 0 ? 11 : thisMonth - 1;
      const prevYear = thisMonth === 0 ? thisYear - 1 : thisYear;

      const prevExpenses = allExpenses.filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === prevMonth && d.getFullYear() === prevYear;
      }).reduce((sum, e) => sum + e.amount, 0);

      const prevIncome = allIncome.filter(i => {
        const d = new Date(i.date);
        return d.getMonth() === prevMonth && d.getFullYear() === prevYear;
      }).reduce((sum, i) => sum + i.amount, 0);

      // Budget
      const allBudgets = budgets.getAll();
      const totalBudget = allBudgets.reduce((sum, b) => sum + b.amount, 0);
      const budgetRemaining = Math.max(0, totalBudget - totalExpenses);

      // Financial health score
      let healthScore = 70;
      if (totalIncome > 0) {
        const savingsRate = ((totalIncome - totalExpenses) / totalIncome) * 100;
        if (savingsRate >= 30) healthScore = 95;
        else if (savingsRate >= 20) healthScore = 85;
        else if (savingsRate >= 10) healthScore = 75;
        else if (savingsRate >= 0) healthScore = 60;
        else healthScore = 40;
      }

      return {
        balance,
        totalIncome,
        totalExpenses,
        savings,
        budgetRemaining,
        totalBudget,
        healthScore,
        expenseChange: Utils.calcChange(totalExpenses, prevExpenses),
        incomeChange: Utils.calcChange(totalIncome, prevIncome),
        savingsChange: Utils.calcChange(savings, Math.max(0, prevIncome - prevExpenses))
      };
    },

    getRecentTransactions: (limit = 5) => {
      const allExpenses = expenses.getAll().map(e => ({ ...e, type: 'expense' }));
      const allIncome = income.getAll().map(i => ({ ...i, type: 'income' }));
      const all = [...allExpenses, ...allIncome];
      all.sort((a, b) => new Date(b.date) - new Date(a.date));
      return all.slice(0, limit);
    },

    getCategoryBreakdown: () => {
      const now = new Date();
      const monthlyExpenses = expenses.getAll().filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      });

      const byCategory = {};
      monthlyExpenses.forEach(e => {
        if (!byCategory[e.category]) {
          byCategory[e.category] = 0;
        }
        byCategory[e.category] += e.amount;
      });

      return Object.entries(byCategory).map(([category, amount]) => ({
        category,
        amount,
        percentage: Utils.calcPercentage(amount, monthlyExpenses.reduce((s, e) => s + e.amount, 0))
      })).sort((a, b) => b.amount - a.amount);
    },

    getMonthlyTrend: (months = 6) => {
      const result = [];
      const now = new Date();

      for (let i = months - 1; i >= 0; i--) {
        const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const m = month.getMonth();
        const y = month.getFullYear();

        const mExpenses = expenses.getAll().filter(e => {
          const d = new Date(e.date);
          return d.getMonth() === m && d.getFullYear() === y;
        }).reduce((s, e) => s + e.amount, 0);

        const mIncome = income.getAll().filter(item => {
          const d = new Date(item.date);
          return d.getMonth() === m && d.getFullYear() === y;
        }).reduce((s, item) => s + item.amount, 0);

        result.push({
          month: Utils.getMonthShort(m),
          year: y,
          expenses: mExpenses,
          income: mIncome,
          savings: Math.max(0, mIncome - mExpenses)
        });
      }

      return result;
    }
  };

  /* ---------- Default Helpers ---------- */
  function getDefaultUser() {
    return {
      name: 'Alex Johnson',
      email: 'alex@example.com',
      avatar: null,
      currency: 'USD',
      joinDate: '2025-01-15'
    };
  }

  function getDefaultSettings() {
    return {
      theme: 'light',
      language: 'en',
      currency: 'USD',
      notifications: true,
      emailNotifications: true,
      weeklyReport: true,
      budgetAlerts: true,
      dateFormat: 'medium'
    };
  }

  /* ---------- LocalStorage-Only Seeding ---------- */
  const seedDataLocal = () => {
    if (getLocalStorage(KEYS.INITIALIZED)) return;

    const now = new Date();
    const thisYear = now.getFullYear();
    const thisMonth = now.getMonth();
    const daysAgo = (days) => {
      const d = new Date();
      d.setDate(d.getDate() - days);
      return d.toISOString();
    };

    const expenseData = [
      { id: 'e1', description: 'Grocery shopping at Whole Foods', category: 'food', amount: 85.50, date: daysAgo(1), paymentMethod: 'Credit Card' },
      { id: 'e2', description: 'Uber ride to office', category: 'transport', amount: 24.00, date: daysAgo(1), paymentMethod: 'UPI' },
      { id: 'e3', description: 'Netflix subscription', category: 'entertainment', amount: 15.99, date: daysAgo(2), paymentMethod: 'Credit Card' },
      { id: 'e4', description: 'Electricity bill', category: 'bills', amount: 120.00, date: daysAgo(3), paymentMethod: 'Bank Transfer' },
      { id: 'e5', description: 'Coffee at Starbucks', category: 'food', amount: 6.50, date: daysAgo(3), paymentMethod: 'Debit Card' },
      { id: 'e6', description: 'Amazon purchase - headphones', category: 'shopping', amount: 79.99, date: daysAgo(5), paymentMethod: 'Credit Card' },
      { id: 'e7', description: 'Gas station fill up', category: 'fuel', amount: 55.00, date: daysAgo(6), paymentMethod: 'Debit Card' },
      { id: 'e8', description: 'Monthly rent', category: 'rent', amount: 1500.00, date: daysAgo(7), paymentMethod: 'Bank Transfer' },
      { id: 'e9', description: 'Dentist appointment', category: 'medical', amount: 150.00, date: daysAgo(8), paymentMethod: 'Credit Card' }
    ];
    setLocalStorage(KEYS.EXPENSES, expenseData);

    const incomeData = [
      { id: 'i1', description: 'Monthly salary - TechCorp', category: 'salary', amount: 6500.00, date: daysAgo(1), source: 'TechCorp Inc.' },
      { id: 'i2', description: 'Freelance web project', category: 'freelancing', amount: 1200.00, date: daysAgo(8), source: 'Client - StartupXYZ' }
    ];
    setLocalStorage(KEYS.INCOME, incomeData);

    const budgetData = [
      { id: 'b1', category: 'food', amount: 500 },
      { id: 'b2', category: 'transport', amount: 200 }
    ];
    setLocalStorage(KEYS.BUDGETS, budgetData);

    const goalData = [
      { id: 'g1', name: 'Emergency Fund', targetAmount: 15000, currentAmount: 8500, deadline: `${thisYear + 1}-06-30`, icon: '🛡️', color: '#2563EB' }
    ];
    setLocalStorage(KEYS.GOALS, goalData);

    const billData = [
      { id: 'bl1', name: 'Electricity Bill', amount: 120, dueDate: `${thisYear}-${String(thisMonth + 1).padStart(2, '0')}-25`, category: 'electricity', recurring: true, status: 'upcoming' }
    ];
    setLocalStorage(KEYS.BILLS, billData);

    const notifData = [
      { id: 'n1', type: 'warning', title: 'Budget Alert', message: "You've spent 80% of your Food budget this month.", read: false, date: daysAgo(0) }
    ];
    setLocalStorage(KEYS.NOTIFICATIONS, notifData);

    setLocalStorage(KEYS.USER, getDefaultUser());
    setLocalStorage(KEYS.SETTINGS, getDefaultSettings());
    setLocalStorage(KEYS.INITIALIZED, true);
  };

  let isStoreReady = false;

  /* ---------- Load All Cache ---------- */
  const loadCache = () => {
    cache.user = getLocalStorage(KEYS.USER) || getDefaultUser();
    cache.settings = getLocalStorage(KEYS.SETTINGS) || getDefaultSettings();
    cache.expenses = getLocalStorage(KEYS.EXPENSES) || [];
    cache.income = getLocalStorage(KEYS.INCOME) || [];
    cache.budgets = getLocalStorage(KEYS.BUDGETS) || [];
    cache.goals = getLocalStorage(KEYS.GOALS) || [];
    cache.bills = getLocalStorage(KEYS.BILLS) || [];
    cache.notifications = getLocalStorage(KEYS.NOTIFICATIONS) || [];
  };

  /* ---------- Initialize ---------- */
  const init = async () => {
    // 1. Try to load from Supabase Express server API first
    const isAPILoaded = await loadFromAPI();

    // 2. If API load fails, load from local storage
    if (!isAPILoaded) {
      seedDataLocal();
      loadCache();
    }
    isStoreReady = true;
    document.dispatchEvent(new CustomEvent('storeReady'));
  };

  const isReady = () => isStoreReady;

  /* ---------- Clear Data (Reset) ---------- */
  const clearAll = () => {
    if (apiMode) {
      // In API mode, we let the client refresh or call reset endpoints
      // We also clear localStorage for consistency
    }
    Object.values(KEYS).forEach(key => localStorage.removeItem(key));
  };

  const exportAllData = () => {
    return {
      user: user.get(),
      settings: settings.get(),
      expenses: expenses.getAll(),
      income: income.getAll(),
      budgets: budgets.getAll(),
      goals: goals.getAll(),
      bills: bills.getAll(),
      notifications: notifications.getAll()
    };
  };

  const importData = (data) => {
    if (data.user) user.update(data.user);
    if (data.settings) settings.update(data.settings);
    // Bulk create
    if (data.expenses) { cache.expenses = data.expenses; if (!apiMode) setLocalStorage(KEYS.EXPENSES, data.expenses); }
    if (data.income) { cache.income = data.income; if (!apiMode) setLocalStorage(KEYS.INCOME, data.income); }
    if (data.budgets) { cache.budgets = data.budgets; if (!apiMode) setLocalStorage(KEYS.BUDGETS, data.budgets); }
    if (data.goals) { cache.goals = data.goals; if (!apiMode) setLocalStorage(KEYS.GOALS, data.goals); }
    if (data.bills) { cache.bills = data.bills; if (!apiMode) setLocalStorage(KEYS.BILLS, data.bills); }
    if (data.notifications) { cache.notifications = data.notifications; if (!apiMode) setLocalStorage(KEYS.NOTIFICATIONS, data.notifications); }
  };

  return {
    init,
    isReady,
    getApiBaseUrl,
    expenses,
    income,
    budgets,
    goals,
    bills,
    notifications,
    user,
    settings,
    dashboard,
    clearAll,
    exportAllData,
    importData
  };
})();
