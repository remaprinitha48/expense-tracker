/* ============================================================
   ExpenseFlow AI — Core Application Module
   Theme switching, toasts, modals, navigation, and global init.
   ============================================================ */

const App = (() => {
  'use strict';

  /* ============================================================
     1. Theme System
     ============================================================ */
  const Theme = {
    init() {
      const saved = localStorage.getItem('ef_theme') || 'light';
      this.set(saved);
      this.bindToggle();
    },

    set(theme) {
      document.documentElement.setAttribute('data-theme', theme);
      localStorage.setItem('ef_theme', theme);

      // Update toggle icons across all pages
      document.querySelectorAll('.theme-toggle').forEach(btn => {
        const sunIcon = btn.querySelector('.icon-sun');
        const moonIcon = btn.querySelector('.icon-moon');
        if (sunIcon && moonIcon) {
          sunIcon.style.display = theme === 'dark' ? 'block' : 'none';
          moonIcon.style.display = theme === 'dark' ? 'none' : 'block';
        }
      });
    },

    toggle() {
      const current = document.documentElement.getAttribute('data-theme');
      this.set(current === 'dark' ? 'light' : 'dark');
    },

    get() {
      return document.documentElement.getAttribute('data-theme') || 'light';
    },

    bindToggle() {
      document.querySelectorAll('.theme-toggle').forEach(btn => {
        btn.addEventListener('click', () => this.toggle());
      });
    }
  };

  /* ============================================================
     2. Toast Notification System
     ============================================================ */
  const Toast = {
    container: null,

    init() {
      if (!document.querySelector('.toast-container')) {
        this.container = document.createElement('div');
        this.container.className = 'toast-container';
        this.container.setAttribute('aria-live', 'polite');
        this.container.setAttribute('role', 'alert');
        document.body.appendChild(this.container);
      } else {
        this.container = document.querySelector('.toast-container');
      }
    },

    show(type, title, message, duration = 4000) {
      if (!this.container) this.init();

      const icons = {
        success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
        error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
        warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
        info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
      };

      const toast = document.createElement('div');
      toast.className = `toast ${type}`;
      toast.innerHTML = `
        <span class="toast-icon">${icons[type]}</span>
        <div class="toast-content">
          <div class="toast-title">${title}</div>
          ${message ? `<div class="toast-message">${message}</div>` : ''}
        </div>
        <button class="toast-close" aria-label="Close notification">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
        <div class="toast-progress" style="animation-duration: ${duration}ms"></div>
      `;

      // Close button
      toast.querySelector('.toast-close').addEventListener('click', () => this.dismiss(toast));

      this.container.appendChild(toast);

      // Auto dismiss
      const timeout = setTimeout(() => this.dismiss(toast), duration);
      toast._timeout = timeout;

      return toast;
    },

    dismiss(toast) {
      if (toast._timeout) clearTimeout(toast._timeout);
      toast.classList.add('removing');
      setTimeout(() => toast.remove(), 300);
    },

    success(title, message) { return this.show('success', title, message); },
    error(title, message) { return this.show('error', title, message); },
    warning(title, message) { return this.show('warning', title, message); },
    info(title, message) { return this.show('info', title, message); }
  };

  /* ============================================================
     3. Modal System
     ============================================================ */
  const Modal = {
    open(id) {
      const overlay = document.getElementById(id);
      if (!overlay) return;
      overlay.classList.add('active');
      document.body.style.overflow = 'hidden';

      // Close on overlay click
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) this.close(id);
      });

      // Close on Escape key
      const escHandler = (e) => {
        if (e.key === 'Escape') {
          this.close(id);
          document.removeEventListener('keydown', escHandler);
        }
      };
      document.addEventListener('keydown', escHandler);

      // Close button
      overlay.querySelectorAll('.modal-close, [data-dismiss="modal"]').forEach(btn => {
        btn.addEventListener('click', () => this.close(id));
      });
    },

    close(id) {
      const overlay = document.getElementById(id);
      if (!overlay) return;
      overlay.classList.remove('active');
      document.body.style.overflow = '';
    },

    confirm({ title, message, confirmText = 'Delete', cancelText = 'Cancel', type = 'danger' }) {
      return new Promise((resolve) => {
        const overlayId = 'confirm-dialog-' + Date.now();
        const overlay = document.createElement('div');
        overlay.id = overlayId;
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
          <div class="modal" style="max-width: 420px;">
            <div class="confirm-dialog">
              <div class="confirm-icon ${type}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                  <line x1="12" y1="9" x2="12" y2="13"/>
                  <line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
              </div>
              <h3>${title}</h3>
              <p>${message}</p>
              <div class="confirm-actions">
                <button class="btn btn-outline" data-action="cancel">${cancelText}</button>
                <button class="btn btn-${type}" data-action="confirm">${confirmText}</button>
              </div>
            </div>
          </div>
        `;

        document.body.appendChild(overlay);
        requestAnimationFrame(() => overlay.classList.add('active'));
        document.body.style.overflow = 'hidden';

        overlay.querySelector('[data-action="confirm"]').addEventListener('click', () => {
          overlay.classList.remove('active');
          document.body.style.overflow = '';
          setTimeout(() => overlay.remove(), 300);
          resolve(true);
        });

        overlay.querySelector('[data-action="cancel"]').addEventListener('click', () => {
          overlay.classList.remove('active');
          document.body.style.overflow = '';
          setTimeout(() => overlay.remove(), 300);
          resolve(false);
        });

        overlay.addEventListener('click', (e) => {
          if (e.target === overlay) {
            overlay.classList.remove('active');
            document.body.style.overflow = '';
            setTimeout(() => overlay.remove(), 300);
            resolve(false);
          }
        });
      });
    }
  };

  /* ============================================================
     4. Navigation (Sidebar + Mobile)
     ============================================================ */
  const Navigation = {
    init() {
      this.bindSidebar();
      this.bindMobileMenu();
      this.bindDropdowns();
      this.highlightCurrentPage();
      this.updateSidebarUser();
    },

    updateSidebarUser() {
      const user = typeof Store !== 'undefined' && Store.user ? Store.user.get() : null;
      if (!user) return;

      document.querySelectorAll('.sidebar-user-name').forEach(el => {
        el.textContent = user.name || 'User';
      });
      document.querySelectorAll('.sidebar-user-email').forEach(el => {
        el.textContent = user.email || '';
      });
      document.querySelectorAll('.sidebar-user-avatar').forEach(el => {
        el.textContent = (user.name || 'U').charAt(0).toUpperCase();
      });
    },

    bindSidebar() {
      const toggle = document.querySelector('.sidebar-toggle');
      const sidebar = document.querySelector('.sidebar');
      const mainContent = document.querySelector('.main-content');

      if (!toggle || !sidebar) return;

      toggle.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
        if (mainContent) mainContent.classList.toggle('sidebar-collapsed');
        localStorage.setItem('ef_sidebar_collapsed', sidebar.classList.contains('collapsed'));
      });

      // Restore state
      if (localStorage.getItem('ef_sidebar_collapsed') === 'true') {
        sidebar.classList.add('collapsed');
        if (mainContent) mainContent.classList.add('sidebar-collapsed');
      }
    },

    bindMobileMenu() {
      const mobileToggle = document.querySelector('.mobile-menu-toggle');
      const sidebar = document.querySelector('.sidebar');
      const overlay = document.querySelector('.sidebar-overlay');

      if (!mobileToggle || !sidebar) return;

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
    },

    bindDropdowns() {
      document.querySelectorAll('.dropdown').forEach(dropdown => {
        const trigger = dropdown.querySelector('.dropdown-trigger');
        const menu = dropdown.querySelector('.dropdown-menu');

        if (!trigger || !menu) return;

        trigger.addEventListener('click', (e) => {
          e.stopPropagation();
          // Close other dropdowns
          document.querySelectorAll('.dropdown-menu.active').forEach(m => {
            if (m !== menu) m.classList.remove('active');
          });
          menu.classList.toggle('active');
        });
      });

      // Close dropdowns on outside click
      document.addEventListener('click', () => {
        document.querySelectorAll('.dropdown-menu.active').forEach(m => {
          m.classList.remove('active');
        });
      });
    },

    highlightCurrentPage() {
      const currentPath = window.location.pathname;
      const filename = currentPath.split('/').pop() || 'index.html';

      document.querySelectorAll('.sidebar-nav a, .nav-link').forEach(link => {
        const href = link.getAttribute('href');
        if (!href) return;
        const linkFile = href.split('/').pop();
        if (linkFile === filename) {
          link.classList.add('active');
        }
      });
    }
  };

  /* ============================================================
     5. Form Validation Engine
     ============================================================ */
  const FormValidator = {
    validate(form) {
      let isValid = true;
      const data = {};

      form.querySelectorAll('[data-validate]').forEach(input => {
        const rules = input.dataset.validate.split('|');
        const value = input.value.trim();
        const name = input.name || input.id;
        let fieldValid = true;
        let errorMessage = '';

        for (const rule of rules) {
          const [ruleName, ruleParam] = rule.split(':');

          switch (ruleName) {
            case 'required':
              if (!Utils.validateRequired(value)) {
                errorMessage = `${this.getFieldLabel(input)} is required`;
                fieldValid = false;
              }
              break;
            case 'email':
              if (value && !Utils.validateEmail(value)) {
                errorMessage = 'Please enter a valid email';
                fieldValid = false;
              }
              break;
            case 'min':
              if (value && !Utils.validateMinLength(value, parseInt(ruleParam))) {
                errorMessage = `Must be at least ${ruleParam} characters`;
                fieldValid = false;
              }
              break;
            case 'max':
              if (value && !Utils.validateMaxLength(value, parseInt(ruleParam))) {
                errorMessage = `Must be no more than ${ruleParam} characters`;
                fieldValid = false;
              }
              break;
            case 'number':
              if (value && !Utils.validateNumber(value)) {
                errorMessage = 'Must be a valid number';
                fieldValid = false;
              }
              break;
            case 'positive':
              if (value && !Utils.validatePositiveNumber(value)) {
                errorMessage = 'Must be a positive number';
                fieldValid = false;
              }
              break;
            case 'match':
              const matchInput = form.querySelector(`[name="${ruleParam}"]`);
              if (matchInput && value !== matchInput.value) {
                errorMessage = 'Passwords do not match';
                fieldValid = false;
              }
              break;
          }

          if (!fieldValid) break;
        }

        this.setFieldState(input, fieldValid, errorMessage);
        if (!fieldValid) isValid = false;
        else data[name] = value;
      });

      return { isValid, data };
    },

    getFieldLabel(input) {
      const label = input.closest('.form-group')?.querySelector('.form-label');
      return label ? label.textContent.replace('*', '').trim() : 'This field';
    },

    setFieldState(input, isValid, errorMessage) {
      const group = input.closest('.form-group');
      const existingError = group?.querySelector('.form-error');

      input.classList.remove('error', 'success');

      if (existingError) existingError.remove();

      if (!isValid) {
        input.classList.add('error');
        if (group) {
          const errorEl = document.createElement('span');
          errorEl.className = 'form-error';
          errorEl.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg> ${errorMessage}`;
          group.appendChild(errorEl);
        }

        if (!input._hasErrorListener) {
          input._hasErrorListener = true;
          input.addEventListener('input', () => {
            input.classList.remove('error');
            const err = group?.querySelector('.form-error');
            if (err) err.remove();
          }, { once: true });
        }
      } else if (input.value.trim()) {
        input.classList.add('success');
      }
    },

    clearErrors(form) {
      form.querySelectorAll('.form-error').forEach(e => e.remove());
      form.querySelectorAll('.error').forEach(i => i.classList.remove('error'));
      form.querySelectorAll('.success').forEach(i => i.classList.remove('success'));
    }
  };

  /* ============================================================
     6. Page Transition (Smooth fade between pages)
     ============================================================ */
  const PageTransition = {
    init() {
      document.body.classList.add('page-loaded');
    }
  };

  /* ============================================================
     7. Search System
     ============================================================ */
  const Search = {
    init(inputSelector, callback) {
      const input = document.querySelector(inputSelector);
      if (!input) return;

      input.addEventListener('input', Utils.debounce((e) => {
        callback(e.target.value.trim());
      }, 300));
    }
  };

  /* ============================================================
     8. Global Initialization
     ============================================================ */
  const init = async () => {
    // Initialize data store
    await Store.init();

    // Initialize theme
    Theme.init();

    // Initialize toast system
    Toast.init();

    // Initialize navigation
    Navigation.init();

    // Initialize scroll animations
    Utils.initScrollAnimations();

    // Page transition
    PageTransition.init();

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      // Ctrl/Cmd + K for search
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        const searchInput = document.querySelector('.search-bar input');
        if (searchInput) searchInput.focus();
      }
    });
  };

  /* ---------- Public API ---------- */
  return {
    init,
    Theme,
    Toast,
    Modal,
    Navigation,
    FormValidator,
    Search,
    PageTransition
  };
})();

// Auto-initialize when DOM is ready
document.addEventListener('DOMContentLoaded', App.init);
