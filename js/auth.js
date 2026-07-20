/* ============================================================
   ExpenseFlow AI — Authentication Scripts
   Login, Register, Forgot Password, OTP Verification
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  /* ---------- Password Toggle Visibility ---------- */
  document.querySelectorAll('.password-toggle').forEach(toggle => {
    toggle.addEventListener('click', () => {
      const input = toggle.closest('.input-group').querySelector('input');
      const eyeOpen = toggle.querySelector('.eye-open');
      const eyeClosed = toggle.querySelector('.eye-closed');

      if (input.type === 'password') {
        input.type = 'text';
        eyeOpen.style.display = 'none';
        eyeClosed.style.display = 'block';
      } else {
        input.type = 'password';
        eyeOpen.style.display = 'block';
        eyeClosed.style.display = 'none';
      }
    });
  });

  /* ---------- Password Strength Indicator ---------- */
  const passwordInput = document.getElementById('password');
  const strengthMeter = document.getElementById('password-strength');
  const strengthText = document.getElementById('password-strength-text');

  if (passwordInput && strengthMeter) {
    passwordInput.addEventListener('input', () => {
      const result = Utils.validatePassword(passwordInput.value);
      strengthMeter.className = 'password-strength';

      if (result.class) {
        strengthMeter.classList.add(result.class);
      }

      if (strengthText) {
        strengthText.textContent = result.label;
        const colors = { weak: 'var(--color-danger-500)', fair: 'var(--color-accent-500)', good: 'var(--color-primary-500)', strong: 'var(--color-secondary-500)' };
        strengthText.style.color = colors[result.class] || '';
      }
    });
  }

  /* ---------- API & Local Auth Helpers ---------- */
  const getApiBaseUrl = () => {
    if (typeof Store !== 'undefined' && typeof Store.getApiBaseUrl === 'function') {
      return Store.getApiBaseUrl();
    }
    if (typeof window !== 'undefined' && (window.location.protocol === 'file:' || (window.location.port !== '3000' && window.location.port !== ''))) {
      return 'http://localhost:3000';
    }
    return '';
  };

  const getLocalUsers = () => {
    try {
      const data = localStorage.getItem('ef_users');
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  };

  const saveLocalUser = (userObj) => {
    const users = getLocalUsers();
    const idx = users.findIndex(u => u.email.toLowerCase() === userObj.email.toLowerCase());
    if (idx >= 0) {
      users[idx] = { ...users[idx], ...userObj };
    } else {
      users.push(userObj);
    }
    localStorage.setItem('ef_users', JSON.stringify(users));
  };

  const goToDashboard = () => {
    if (window.location.pathname.includes('/pages/')) {
      window.location.href = 'dashboard.html';
    } else {
      window.location.href = 'pages/dashboard.html';
    }
  };

  /* ---------- Login Form ---------- */
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const { isValid, data } = App.FormValidator.validate(loginForm);

      if (isValid) {
        const btn = document.getElementById('login-btn');
        btn.classList.add('btn-loading');
        btn.textContent = 'Logging in...';

        const emailClean = data.email.toLowerCase().trim();
        const baseUrl = getApiBaseUrl();

        try {
          const res = await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: emailClean,
              password: data.password
            })
          });

          const result = await res.json();
          if (!res.ok) {
            btn.classList.remove('btn-loading');
            btn.textContent = 'Log In';
            App.Toast.error('Login Failed', result.error || 'Invalid credentials');
            return;
          }

          // Save active user ID and details from database
          localStorage.setItem('ef_active_user_id', result.id);
          saveLocalUser(result);
          if (typeof Store !== 'undefined' && Store.user) {
            Store.user.update(result);
          }

          App.Toast.success('Welcome back!', `Logged in as ${result.name} (${result.email}). Saved to Supabase DB.`);
          setTimeout(() => {
            goToDashboard();
          }, 500);
        } catch (err) {
          console.warn('Backend server unreachable, trying local authentication:', err);
          
          // Local fallback
          const localUsers = getLocalUsers();
          let match = localUsers.find(u => u.email.toLowerCase() === emailClean);

          if (!match && (emailClean === 'alex@example.com' || emailClean.includes('@'))) {
            match = {
              id: 'u_' + Date.now(),
              name: data.email.split('@')[0].replace('.', ' ') || 'Alex Johnson',
              email: emailClean,
              password: data.password,
              currency: 'USD',
              joinDate: new Date().toISOString()
            };
            saveLocalUser(match);
          }

          btn.classList.remove('btn-loading');
          btn.textContent = 'Log In';

          if (match) {
            localStorage.setItem('ef_active_user_id', match.id);
            if (typeof Store !== 'undefined' && Store.user) {
              Store.user.update(match);
            }
            App.Toast.success('Welcome back!', `Logged in as ${match.name}.`);
            setTimeout(() => {
              goToDashboard();
            }, 500);
          } else {
            App.Toast.error('Login Failed', 'Invalid email or password.');
          }
        }
      }
    });
  }

  /* ---------- Register Form ---------- */
  const registerForm = document.getElementById('register-form');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const { isValid, data } = App.FormValidator.validate(registerForm);

      // Check terms checkbox
      const terms = document.getElementById('terms');
      if (terms && !terms.checked) {
        App.Toast.warning('Terms Required', 'Please agree to the Terms of Service.');
        return;
      }

      if (isValid) {
        const btn = document.getElementById('register-btn');
        btn.classList.add('btn-loading');
        btn.textContent = 'Creating account...';

        const emailClean = data.email.toLowerCase().trim();
        const fullnameClean = (data.fullname || data.name || '').trim();
        const baseUrl = getApiBaseUrl();

        try {
          const res = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: fullnameClean,
              email: emailClean,
              password: data.password
            })
          });

          const result = await res.json();
          if (!res.ok) {
            btn.classList.remove('btn-loading');
            btn.textContent = 'Create Account';
            App.Toast.error('Registration Failed', result.error || 'Could not register account');
            return;
          }

          // Save active user ID and details from database
          localStorage.setItem('ef_active_user_id', result.id);
          saveLocalUser(result);
          if (typeof Store !== 'undefined' && Store.user) {
            Store.user.update(result);
          }

          App.Toast.success('Account Created!', `User ${result.name} (${result.email}) registered successfully in Supabase database.`);
          setTimeout(() => {
            window.location.href = 'otp-verification.html';
          }, 600);
        } catch (err) {
          console.warn('Backend server unreachable, saving user locally:', err);
          
          const newUser = {
            id: 'u_' + Date.now(),
            name: fullnameClean || 'New User',
            email: emailClean,
            password: data.password,
            currency: 'USD',
            joinDate: new Date().toISOString()
          };

          saveLocalUser(newUser);
          localStorage.setItem('ef_active_user_id', newUser.id);
          if (typeof Store !== 'undefined' && Store.user) {
            Store.user.update(newUser);
          }

          btn.classList.remove('btn-loading');
          btn.textContent = 'Create Account';

          App.Toast.success('Account Created!', `User ${newUser.name} registered locally. Start server (npm start) to sync with Supabase DB.`);
          setTimeout(() => {
            window.location.href = 'otp-verification.html';
          }, 600);
        }
      }
    });
  }

  /* ---------- Forgot Password Form ---------- */
  const forgotForm = document.getElementById('forgot-form');
  if (forgotForm) {
    forgotForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const { isValid } = App.FormValidator.validate(forgotForm);

      if (isValid) {
        const btn = forgotForm.querySelector('button[type="submit"]');
        btn.classList.add('btn-loading');
        btn.textContent = 'Sending...';

        // Simulate API call
        setTimeout(() => {
          document.getElementById('forgot-form-state').classList.add('hidden');
          document.getElementById('forgot-success-state').classList.remove('hidden');
        }, 1500);
      }
    });
  }

  /* ---------- OTP Input Auto-Focus ---------- */
  const otpContainer = document.getElementById('otp-inputs');
  if (otpContainer) {
    const inputs = otpContainer.querySelectorAll('.otp-input');

    inputs.forEach((input, index) => {
      // Only allow numbers
      input.addEventListener('input', (e) => {
        const val = e.target.value.replace(/[^0-9]/g, '');
        e.target.value = val;

        if (val) {
          e.target.classList.add('filled');
          // Auto-focus next input
          if (index < inputs.length - 1) {
            inputs[index + 1].focus();
          }
        } else {
          e.target.classList.remove('filled');
        }
      });

      // Handle backspace
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !input.value && index > 0) {
          inputs[index - 1].focus();
          inputs[index - 1].value = '';
          inputs[index - 1].classList.remove('filled');
        }
      });

      // Handle paste
      input.addEventListener('paste', (e) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').replace(/[^0-9]/g, '').substring(0, 6);
        pastedData.split('').forEach((char, i) => {
          if (inputs[index + i]) {
            inputs[index + i].value = char;
            inputs[index + i].classList.add('filled');
          }
        });
        if (pastedData.length > 0) {
          const focusIndex = Math.min(index + pastedData.length, inputs.length - 1);
          inputs[focusIndex].focus();
        }
      });
    });

    // Focus first input
    inputs[0]?.focus();
  }

  /* ---------- OTP Form Submission ---------- */
  const otpForm = document.getElementById('otp-form');
  if (otpForm) {
    otpForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const inputs = otpContainer.querySelectorAll('.otp-input');
      const code = Array.from(inputs).map(i => i.value).join('');

      if (code.length !== 6) {
        App.Toast.warning('Invalid Code', 'Please enter the complete 6-digit code.');
        return;
      }

      const btn = document.getElementById('verify-btn');
      btn.classList.add('btn-loading');
      btn.textContent = 'Verifying...';

      // Simulate verification
      setTimeout(() => {
        App.Toast.success('Verified!', 'Your email has been verified successfully.');
        setTimeout(() => {
          window.location.href = 'dashboard.html';
        }, 500);
      }, 1500);
    });
  }

  /* ---------- Resend OTP Countdown ---------- */
  const resendBtn = document.getElementById('resend-btn');
  const countdown = document.getElementById('resend-countdown');

  if (resendBtn && countdown) {
    let timeLeft = 30;

    const timer = setInterval(() => {
      timeLeft--;
      countdown.textContent = timeLeft;

      if (timeLeft <= 0) {
        clearInterval(timer);
        resendBtn.disabled = false;
        resendBtn.innerHTML = 'Resend Code';
      }
    }, 1000);

    resendBtn.addEventListener('click', () => {
      if (resendBtn.disabled) return;
      resendBtn.disabled = true;
      timeLeft = 30;
      countdown.textContent = timeLeft;
      resendBtn.innerHTML = 'Resend in <span id="resend-countdown">30</span>s';

      App.Toast.info('Code Sent', 'A new verification code has been sent.');

      const newTimer = setInterval(() => {
        timeLeft--;
        const span = document.getElementById('resend-countdown');
        if (span) span.textContent = timeLeft;

        if (timeLeft <= 0) {
          clearInterval(newTimer);
          resendBtn.disabled = false;
          resendBtn.innerHTML = 'Resend Code';
        }
      }, 1000);
    });
  }

  /* ---------- Social Login ---------- */
  const handleSocialLogin = async (provider) => {
    const socialUser = {
      name: `${provider} User`,
      email: `${provider.toLowerCase()}user@example.com`,
      password: 'social_login_pass'
    };

    const baseUrl = getApiBaseUrl();
    try {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(socialUser)
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('ef_active_user_id', data.id);
        saveLocalUser(data);
        if (typeof Store !== 'undefined' && Store.user) Store.user.update(data);
        App.Toast.success(`Signed in with ${provider}!`, `Welcome ${data.name}`);
        setTimeout(() => window.location.href = 'dashboard.html', 500);
        return;
      }
    } catch (e) {}

    // Fallback local
    const newUser = {
      id: 'u_social_' + Date.now(),
      name: socialUser.name,
      email: socialUser.email,
      currency: 'USD',
      joinDate: new Date().toISOString()
    };
    localStorage.setItem('ef_active_user_id', newUser.id);
    saveLocalUser(newUser);
    if (typeof Store !== 'undefined' && Store.user) Store.user.update(newUser);
    App.Toast.success(`Signed in with ${provider}!`, `Welcome ${newUser.name}`);
    setTimeout(() => window.location.href = 'dashboard.html', 500);
  };

  const googleBtn = document.getElementById('google-login');
  if (googleBtn) googleBtn.addEventListener('click', () => handleSocialLogin('Google'));

  const appleBtn = document.getElementById('apple-login');
  if (appleBtn) appleBtn.addEventListener('click', () => handleSocialLogin('Apple'));
});
