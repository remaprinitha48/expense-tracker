/* ============================================================
   ExpenseFlow AI — Landing Page Scripts
   Scroll animations, counters, FAQ accordion, mobile menu, etc.
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  /* ---------- 1. Sticky Navbar on Scroll ---------- */
  const nav = document.getElementById('landing-nav');
  if (nav) {
    const handleScroll = Utils.throttle(() => {
      nav.classList.toggle('scrolled', window.scrollY > 50);
    }, 100);
    window.addEventListener('scroll', handleScroll);
  }

  /* ---------- 2. Mobile Menu Toggle ---------- */
  const mobileToggle = document.getElementById('mobile-nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');

  if (mobileToggle && mobileMenu) {
    mobileToggle.addEventListener('click', () => {
      const isOpen = mobileMenu.classList.toggle('active');
      mobileToggle.classList.toggle('active');
      mobileToggle.setAttribute('aria-expanded', isOpen);
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    // Close mobile menu on link click
    mobileMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        mobileMenu.classList.remove('active');
        mobileToggle.classList.remove('active');
        mobileToggle.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
      });
    });
  }

  /* ---------- 3. Smooth Scroll for Anchor Links ---------- */
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const target = anchor.getAttribute('href');
      if (target === '#') return;
      e.preventDefault();
      Utils.smoothScrollTo(target, 80);
    });
  });

  /* ---------- 4. Animated Stats Counters ---------- */
  const counterElements = document.querySelectorAll('[data-counter]');
  if (counterElements.length) {
    const counterObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target;
          const target = parseInt(el.dataset.counter);
          let suffix = '';
          let displayTarget = target;

          // Format large numbers
          if (target >= 1000000) {
            displayTarget = target / 1000000;
            suffix = 'M+';
          } else if (target >= 1000) {
            displayTarget = target / 1000;
            suffix = 'K+';
          } else {
            suffix = '%';
          }

          // Animate to a nice round number
          const animateValue = (el, start, end, duration) => {
            const startTime = performance.now();
            const easeOut = t => 1 - Math.pow(1 - t, 4);

            const animate = (currentTime) => {
              const elapsed = currentTime - startTime;
              const progress = Math.min(elapsed / duration, 1);
              const eased = easeOut(progress);
              const current = start + (end - start) * eased;

              if (suffix === 'M+') {
                el.textContent = '$' + current.toFixed(1) + suffix;
              } else if (suffix === 'K+') {
                el.textContent = current.toFixed(target >= 100000 ? 1 : 0) + suffix;
              } else {
                el.textContent = Math.round(current) + suffix;
              }

              if (progress < 1) {
                requestAnimationFrame(animate);
              }
            };

            requestAnimationFrame(animate);
          };

          animateValue(el, 0, displayTarget, 2500);
          counterObserver.unobserve(el);
        }
      });
    }, { threshold: 0.3 });

    counterElements.forEach(el => counterObserver.observe(el));
  }

  /* ---------- 5. FAQ Accordion ---------- */
  const accordion = document.getElementById('faq-accordion');
  if (accordion) {
    accordion.querySelectorAll('.accordion-trigger').forEach(trigger => {
      trigger.addEventListener('click', () => {
        const item = trigger.parentElement;
        const content = item.querySelector('.accordion-content');
        const isActive = item.classList.contains('active');

        // Close all items
        accordion.querySelectorAll('.accordion-item').forEach(i => {
          i.classList.remove('active');
          const c = i.querySelector('.accordion-content');
          c.style.maxHeight = '0';
          i.querySelector('.accordion-trigger').setAttribute('aria-expanded', 'false');
        });

        // Open clicked item if it was closed
        if (!isActive) {
          item.classList.add('active');
          content.style.maxHeight = content.scrollHeight + 'px';
          trigger.setAttribute('aria-expanded', 'true');
        }
      });
    });
  }

  /* ---------- 6. Hero Dashboard Preview Chart Bars ---------- */
  const previewChart = document.getElementById('preview-chart');
  if (previewChart) {
    const heights = [40, 65, 45, 80, 55, 70, 90, 50, 75, 60, 85, 45];
    heights.forEach((h, i) => {
      const bar = document.createElement('div');
      bar.className = 'preview-chart-bar';
      bar.style.height = '0';
      previewChart.appendChild(bar);

      // Animate bars in with stagger
      setTimeout(() => {
        bar.style.height = h + '%';
      }, 500 + i * 100);
    });
  }

  /* ---------- 7. Scroll Animations (enhanced) ---------- */
  Utils.initScrollAnimations();
});
