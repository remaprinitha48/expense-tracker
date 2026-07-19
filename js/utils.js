/* ============================================================
   ExpenseFlow AI — Utility Functions
   Reusable helpers: formatting, animations, dates, etc.
   ============================================================ */

const Utils = (() => {
  'use strict';

  /* ---------- Currency Formatting ---------- */
  const formatCurrency = (amount, currency = 'USD') => {
    const formatter = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    });
    return formatter.format(amount);
  };

  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-US').format(num);
  };

  const formatCompact = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  /* ---------- Date Formatting ---------- */
  const formatDate = (date, format = 'medium') => {
    const d = new Date(date);
    const options = {
      short: { month: 'short', day: 'numeric' },
      medium: { year: 'numeric', month: 'short', day: 'numeric' },
      long: { year: 'numeric', month: 'long', day: 'numeric' },
      full: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
      iso: null
    };

    if (format === 'iso') return d.toISOString().split('T')[0];
    return d.toLocaleDateString('en-US', options[format]);
  };

  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatRelativeTime = (date) => {
    const now = new Date();
    const d = new Date(date);
    const diff = now - d;
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    const months = Math.floor(days / 30);

    if (seconds < 60) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    if (days < 30) return `${Math.floor(days / 7)}w ago`;
    if (months < 12) return `${months}mo ago`;
    return formatDate(date, 'medium');
  };

  const getMonthName = (month) => {
    const months = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];
    return months[month];
  };

  const getMonthShort = (month) => {
    return getMonthName(month).substring(0, 3);
  };

  const getDaysInMonth = (year, month) => {
    return new Date(year, month + 1, 0).getDate();
  };

  /* ---------- String Utilities ---------- */
  const capitalize = (str) => {
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  };

  const truncate = (str, length = 50) => {
    if (str.length <= length) return str;
    return str.substring(0, length) + '...';
  };

  const slugify = (str) => {
    return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  };

  /* ---------- ID Generation ---------- */
  const generateId = () => {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  };

  /* ---------- Debounce & Throttle ---------- */
  const debounce = (func, wait = 300) => {
    let timeout;
    return function executedFunction(...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), wait);
    };
  };

  const throttle = (func, limit = 200) => {
    let inThrottle;
    return function executedFunction(...args) {
      if (!inThrottle) {
        func.apply(this, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  };

  /* ---------- Scroll Animations (IntersectionObserver) ---------- */
  const initScrollAnimations = () => {
    const elements = document.querySelectorAll('.scroll-animate');
    if (!elements.length) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -50px 0px'
    });

    elements.forEach(el => observer.observe(el));
  };

  /* ---------- Animated Counter ---------- */
  const animateCounter = (element, target, duration = 2000, prefix = '', suffix = '') => {
    const start = 0;
    const startTime = performance.now();
    const easeOutQuart = t => 1 - Math.pow(1 - t, 4);

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeOutQuart(progress);
      const current = Math.round(start + (target - start) * eased);

      element.textContent = prefix + formatNumber(current) + suffix;

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  };

  /* ---------- Smooth Scroll ---------- */
  const smoothScrollTo = (target, offset = 0) => {
    const element = document.querySelector(target);
    if (!element) return;
    const top = element.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top, behavior: 'smooth' });
  };

  /* ---------- Form Validation ---------- */
  const validateEmail = (email) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const validatePassword = (password) => {
    // Returns strength: 0 = empty, 1 = weak, 2 = fair, 3 = good, 4 = strong
    if (!password) return { strength: 0, label: '' };

    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score++;

    const levels = [
      { strength: 0, label: '' },
      { strength: 1, label: 'Weak', class: 'weak' },
      { strength: 2, label: 'Fair', class: 'fair' },
      { strength: 3, label: 'Good', class: 'good' },
      { strength: 4, label: 'Strong', class: 'strong' }
    ];

    const level = Math.min(score, 4);
    return levels[level];
  };

  const validateRequired = (value) => {
    return value !== null && value !== undefined && value.toString().trim() !== '';
  };

  const validateMinLength = (value, min) => {
    return value.length >= min;
  };

  const validateMaxLength = (value, max) => {
    return value.length <= max;
  };

  const validateNumber = (value) => {
    return !isNaN(value) && value !== '';
  };

  const validatePositiveNumber = (value) => {
    return validateNumber(value) && parseFloat(value) > 0;
  };

  /* ---------- DOM Helpers ---------- */
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

  const createElement = (tag, { className, id, innerHTML, textContent, attributes, children } = {}) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (id) el.id = id;
    if (innerHTML) el.innerHTML = innerHTML;
    if (textContent) el.textContent = textContent;
    if (attributes) {
      Object.entries(attributes).forEach(([key, value]) => el.setAttribute(key, value));
    }
    if (children) {
      children.forEach(child => el.appendChild(child));
    }
    return el;
  };

  /* ---------- Color Utilities ---------- */
  const getCategoryColor = (category) => {
    const colors = {
      food: { bg: '#FEF3C7', color: '#92400E', icon: '🍕' },
      shopping: { bg: '#FCE7F3', color: '#9D174D', icon: '🛍️' },
      transport: { bg: '#DBEAFE', color: '#1E40AF', icon: '🚗' },
      fuel: { bg: '#FEE2E2', color: '#991B1B', icon: '⛽' },
      travel: { bg: '#E0E7FF', color: '#3730A3', icon: '✈️' },
      medical: { bg: '#D1FAE5', color: '#065F46', icon: '🏥' },
      entertainment: { bg: '#EDE9FE', color: '#5B21B6', icon: '🎬' },
      education: { bg: '#CFFAFE', color: '#155E75', icon: '📚' },
      bills: { bg: '#FFE4E6', color: '#9F1239', icon: '📄' },
      insurance: { bg: '#F0FDF4', color: '#166534', icon: '🛡️' },
      investment: { bg: '#EFF6FF', color: '#1E40AF', icon: '📈' },
      emi: { bg: '#FFF7ED', color: '#9A3412', icon: '💳' },
      rent: { bg: '#F5F3FF', color: '#6D28D9', icon: '🏠' },
      others: { bg: '#F1F5F9', color: '#475569', icon: '📦' },
      // Income categories
      salary: { bg: '#D1FAE5', color: '#065F46', icon: '💰' },
      freelancing: { bg: '#DBEAFE', color: '#1E40AF', icon: '💻' },
      business: { bg: '#FEF3C7', color: '#92400E', icon: '🏢' },
      investments: { bg: '#EDE9FE', color: '#5B21B6', icon: '📊' },
      bonus: { bg: '#FCE7F3', color: '#9D174D', icon: '🎁' },
      rental: { bg: '#F5F3FF', color: '#6D28D9', icon: '🏠' },
      other: { bg: '#F1F5F9', color: '#475569', icon: '📦' }
    };
    return colors[category?.toLowerCase()] || colors.others;
  };

  /* ---------- Chart Color Palette ---------- */
  const chartColors = [
    '#2563EB', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6',
    '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1',
    '#14B8A6', '#D946EF', '#0EA5E9', '#22C55E'
  ];

  /* ---------- Date Range Helpers ---------- */
  const getDateRange = (period) => {
    const now = new Date();
    const start = new Date();

    switch (period) {
      case 'today':
        start.setHours(0, 0, 0, 0);
        break;
      case 'week':
        start.setDate(now.getDate() - 7);
        break;
      case 'month':
        start.setMonth(now.getMonth() - 1);
        break;
      case 'quarter':
        start.setMonth(now.getMonth() - 3);
        break;
      case 'year':
        start.setFullYear(now.getFullYear() - 1);
        break;
      case 'thisMonth':
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
        break;
      case 'lastMonth':
        start.setMonth(now.getMonth() - 1, 1);
        start.setHours(0, 0, 0, 0);
        now.setDate(0); // Last day of previous month
        break;
      default:
        start.setMonth(now.getMonth() - 1);
    }

    return { start, end: now };
  };

  /* ---------- Percentage Calculation ---------- */
  const calcPercentage = (value, total) => {
    if (total === 0) return 0;
    return Math.round((value / total) * 100);
  };

  const calcChange = (current, previous) => {
    if (previous === 0) return current > 0 ? 100 : 0;
    return Math.round(((current - previous) / previous) * 100);
  };

  /* ---------- Array Utilities ---------- */
  const groupBy = (array, key) => {
    return array.reduce((groups, item) => {
      const value = typeof key === 'function' ? key(item) : item[key];
      (groups[value] = groups[value] || []).push(item);
      return groups;
    }, {});
  };

  const sortBy = (array, key, order = 'asc') => {
    return [...array].sort((a, b) => {
      const valA = typeof key === 'function' ? key(a) : a[key];
      const valB = typeof key === 'function' ? key(b) : b[key];

      if (typeof valA === 'string') {
        return order === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return order === 'asc' ? valA - valB : valB - valA;
    });
  };

  const sumBy = (array, key) => {
    return array.reduce((sum, item) => {
      const value = typeof key === 'function' ? key(item) : item[key];
      return sum + (parseFloat(value) || 0);
    }, 0);
  };

  /* ---------- CSV Export ---------- */
  const exportToCSV = (data, filename = 'export.csv') => {
    if (!data.length) return;

    const headers = Object.keys(data[0]);
    const csvContent = [
      headers.join(','),
      ...data.map(row =>
        headers.map(h => {
          const val = row[h]?.toString() || '';
          return val.includes(',') ? `"${val}"` : val;
        }).join(',')
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, filename);
  };

  /* ---------- Download Helper ---------- */
  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  /* ---------- Deep Clone ---------- */
  const deepClone = (obj) => {
    return JSON.parse(JSON.stringify(obj));
  };

  /* ---------- Confetti Effect ---------- */
  const showConfetti = (duration = 3000) => {
    const container = document.createElement('div');
    container.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden;';
    document.body.appendChild(container);

    const colors = ['#2563EB', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

    for (let i = 0; i < 80; i++) {
      const confetti = document.createElement('div');
      const color = colors[Math.floor(Math.random() * colors.length)];
      confetti.style.cssText = `
        position:absolute;
        width:${Math.random() * 10 + 5}px;
        height:${Math.random() * 10 + 5}px;
        background:${color};
        left:${Math.random() * 100}%;
        top:-20px;
        border-radius:${Math.random() > 0.5 ? '50%' : '2px'};
        animation:confetti-fall ${Math.random() * 2 + 2}s linear ${Math.random() * 0.5}s forwards;
      `;
      container.appendChild(confetti);
    }

    setTimeout(() => container.remove(), duration);
  };

  /* ---------- Public API ---------- */
  return {
    formatCurrency,
    formatNumber,
    formatCompact,
    formatDate,
    formatTime,
    formatRelativeTime,
    getMonthName,
    getMonthShort,
    getDaysInMonth,
    capitalize,
    truncate,
    slugify,
    generateId,
    debounce,
    throttle,
    initScrollAnimations,
    animateCounter,
    smoothScrollTo,
    validateEmail,
    validatePassword,
    validateRequired,
    validateMinLength,
    validateMaxLength,
    validateNumber,
    validatePositiveNumber,
    $,
    $$,
    createElement,
    getCategoryColor,
    chartColors,
    getDateRange,
    calcPercentage,
    calcChange,
    groupBy,
    sortBy,
    sumBy,
    exportToCSV,
    downloadBlob,
    deepClone,
    showConfetti
  };
})();
