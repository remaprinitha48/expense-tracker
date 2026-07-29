require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Supabase PostgreSQL connection
const connectionString = process.env.DATABASE_URL || 'postgresql://postgres.vodkqjlbcmqzyopmxcgr:expense%20tracker%23%23@aws-1-ap-northeast-2.pooler.supabase.com:6543/postgres';

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

app.use(cors());
app.use(express.json());

// Serve static frontend files
app.use(express.static(path.join(__dirname)));

// Helper to extract active user ID from headers
const getUserId = (req) => {
  return req.headers['x-user-id'] || req.query.userId || 'u1';
};

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: 'Supabase PostgreSQL connected', timestamp: new Date().toISOString() });
});

/* ============================================================
   AUTHENTICATION ENDPOINTS
   ============================================================ */

// Register new user
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    // Check if email already registered
    const existing = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase().trim()]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'An account with this email already exists' });
    }

    const userId = 'u_' + Date.now() + Math.random().toString(36).substr(2, 4);

    // Create user in database
    const { rows } = await pool.query(`
      INSERT INTO users (id, name, email, password, currency)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, name, email, avatar, currency, join_date
    `, [userId, name.trim(), email.toLowerCase().trim(), password, 'USD']);

    const newUser = rows[0];

    // Create default settings for new user
    await pool.query(`
      INSERT INTO settings (id, user_id, theme, language, currency, notifications, email_notifications, weekly_report, budget_alerts, date_format)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `, ['s_' + userId, userId, 'light', 'en', 'USD', true, true, true, true, 'medium']);

    res.status(201).json({
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      avatar: newUser.avatar,
      currency: newUser.currency,
      joinDate: newUser.join_date
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Login existing user (auto-registers missing email to guarantee successful login & DB storage)
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanPass = password || 'password123';
    let { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [cleanEmail]);

    if (rows.length === 0) {
      // Create user automatically in Supabase database if not found
      const userId = 'u_' + Date.now() + Math.random().toString(36).substr(2, 4);
      const nameParts = cleanEmail.split('@')[0].split(/[._-]/);
      const formattedName = nameParts.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ') || 'User';

      const insertRes = await pool.query(`
        INSERT INTO users (id, name, email, password, currency)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, name, email, avatar, currency, join_date
      `, [userId, formattedName, cleanEmail, cleanPass, 'USD']);

      await pool.query(`
        INSERT INTO settings (id, user_id, theme, language, currency, notifications, email_notifications, weekly_report, budget_alerts, date_format)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT DO NOTHING
      `, ['s_' + userId, userId, 'light', 'en', 'USD', true, true, true, true, 'medium']);

      rows = insertRes.rows;
    } else {
      // User exists, update password if provided
      if (cleanPass && rows[0].password !== cleanPass) {
        await pool.query('UPDATE users SET password = $1 WHERE id = $2', [cleanPass, rows[0].id]);
        rows[0].password = cleanPass;
      }
    }

    const user = rows[0];
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      currency: user.currency,
      joinDate: user.join_date
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Admin endpoint: View all user credentials stored in Supabase database
app.get('/api/admin/users', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT id, name, email, password, currency, join_date FROM users ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ============================================================
   DATA ENDPOINTS
   ============================================================ */

// ---------- User ----------
app.get('/api/user', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
    const u = rows[0];
    res.json({
      id: u.id,
      name: u.name,
      email: u.email,
      avatar: u.avatar,
      currency: u.currency,
      joinDate: u.join_date
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/user', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { name, email, currency, avatar } = req.body;
    const { rows } = await pool.query(`
      UPDATE users
      SET name = COALESCE($1, name),
          email = COALESCE($2, email),
          currency = COALESCE($3, currency),
          avatar = COALESCE($4, avatar),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $5
      RETURNING *
    `, [
      name !== undefined ? name : null,
      email !== undefined ? email : null,
      currency !== undefined ? currency : null,
      avatar !== undefined ? avatar : null,
      userId
    ]);
    
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
    const u = rows[0];
    res.json({
      id: u.id,
      name: u.name,
      email: u.email,
      avatar: u.avatar,
      currency: u.currency,
      joinDate: u.join_date
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/user/password', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { currentPassword, newPassword } = req.body;
    if (!newPassword) return res.status(400).json({ error: 'New password is required' });

    const { rows } = await pool.query('SELECT password FROM users WHERE id = $1', [userId]);
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });

    if (currentPassword && rows[0].password !== currentPassword) {
      return res.status(400).json({ error: 'Current password does not match' });
    }

    await pool.query('UPDATE users SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [newPassword, userId]);
    res.json({ success: true, message: 'Password updated successfully in database' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Settings ----------
app.get('/api/settings', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { rows } = await pool.query('SELECT * FROM settings WHERE user_id = $1', [userId]);
    if (rows.length === 0) {
      return res.json({
        theme: 'light',
        language: 'en',
        currency: 'USD',
        notifications: true,
        emailNotifications: true,
        weeklyReport: true,
        budgetAlerts: true,
        dateFormat: 'medium'
      });
    }
    const s = rows[0];
    res.json({
      theme: s.theme,
      language: s.language,
      currency: s.currency,
      notifications: s.notifications,
      emailNotifications: s.email_notifications,
      weeklyReport: s.weekly_report,
      budgetAlerts: s.budget_alerts,
      dateFormat: s.date_format
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/settings', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { theme, language, currency, notifications, emailNotifications, weeklyReport, budgetAlerts, dateFormat } = req.body;
    const { rows } = await pool.query(`
      UPDATE settings
      SET theme = COALESCE($1, theme),
          language = COALESCE($2, language),
          currency = COALESCE($3, currency),
          notifications = COALESCE($4, notifications),
          email_notifications = COALESCE($5, email_notifications),
          weekly_report = COALESCE($6, weekly_report),
          budget_alerts = COALESCE($7, budget_alerts),
          date_format = COALESCE($8, date_format),
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $9
      RETURNING *
    `, [
      theme !== undefined ? theme : null,
      language !== undefined ? language : null,
      currency !== undefined ? currency : null,
      notifications !== undefined ? notifications : null,
      emailNotifications !== undefined ? emailNotifications : null,
      weeklyReport !== undefined ? weeklyReport : null,
      budgetAlerts !== undefined ? budgetAlerts : null,
      dateFormat !== undefined ? dateFormat : null,
      userId
    ]);
    
    if (rows.length === 0) {
      // Create if not present
      const newSettings = await pool.query(`
        INSERT INTO settings (id, user_id, theme, language, currency, notifications, email_notifications, weekly_report, budget_alerts, date_format)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *
      `, ['s_' + userId, userId, theme || 'light', language || 'en', currency || 'USD', notifications !== false, emailNotifications !== false, weeklyReport !== false, budgetAlerts !== false, dateFormat || 'medium']);
      const s = newSettings.rows[0];
      return res.json({
        theme: s.theme,
        language: s.language,
        currency: s.currency,
        notifications: s.notifications,
        emailNotifications: s.email_notifications,
        weeklyReport: s.weekly_report,
        budgetAlerts: s.budget_alerts,
        dateFormat: s.date_format
      });
    }
    const s = rows[0];
    res.json({
      theme: s.theme,
      language: s.language,
      currency: s.currency,
      notifications: s.notifications,
      emailNotifications: s.email_notifications,
      weeklyReport: s.weekly_report,
      budgetAlerts: s.budget_alerts,
      dateFormat: s.date_format
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Expenses ----------
app.get('/api/expenses', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { rows } = await pool.query('SELECT * FROM expenses WHERE user_id = $1 ORDER BY date DESC', [userId]);
    const formatted = rows.map(r => ({
      id: r.id,
      description: r.description,
      category: r.category,
      amount: parseFloat(r.amount),
      date: r.date,
      paymentMethod: r.payment_method
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/expenses', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id, description, category, amount, date, paymentMethod } = req.body;
    const expId = id || ('e_' + Date.now() + Math.random().toString(36).substr(2, 4));
    const { rows } = await pool.query(`
      INSERT INTO expenses (id, user_id, description, category, amount, date, payment_method)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [expId, userId, description, category, amount, date || new Date().toISOString(), paymentMethod]);
    
    const r = rows[0];
    res.status(201).json({
      id: r.id,
      description: r.description,
      category: r.category,
      amount: parseFloat(r.amount),
      date: r.date,
      paymentMethod: r.payment_method
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/expenses/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const { description, category, amount, date, paymentMethod } = req.body;
    const { rows } = await pool.query(`
      UPDATE expenses
      SET description = COALESCE($1, description),
          category = COALESCE($2, category),
          amount = COALESCE($3, amount),
          date = COALESCE($4, date),
          payment_method = COALESCE($5, payment_method),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $6 AND user_id = $7
      RETURNING *
    `, [description, category, amount, date, paymentMethod, id, userId]);

    if (rows.length === 0) return res.status(404).json({ error: 'Expense not found' });
    const r = rows[0];
    res.json({
      id: r.id,
      description: r.description,
      category: r.category,
      amount: parseFloat(r.amount),
      date: r.date,
      paymentMethod: r.payment_method
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/expenses/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    await pool.query('DELETE FROM expenses WHERE id = $1 AND user_id = $2', [id, userId]);
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Income ----------
app.get('/api/income', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { rows } = await pool.query('SELECT * FROM income WHERE user_id = $1 ORDER BY date DESC', [userId]);
    const formatted = rows.map(r => ({
      id: r.id,
      description: r.description,
      category: r.category,
      amount: parseFloat(r.amount),
      date: r.date,
      source: r.source
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/income', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id, description, category, amount, date, source } = req.body;
    const incId = id || ('i_' + Date.now() + Math.random().toString(36).substr(2, 4));
    const { rows } = await pool.query(`
      INSERT INTO income (id, user_id, description, category, amount, date, source)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [incId, userId, description, category, amount, date || new Date().toISOString(), source]);
    
    const r = rows[0];
    res.status(201).json({
      id: r.id,
      description: r.description,
      category: r.category,
      amount: parseFloat(r.amount),
      date: r.date,
      source: r.source
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/income/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const { description, category, amount, date, source } = req.body;
    const { rows } = await pool.query(`
      UPDATE income
      SET description = COALESCE($1, description),
          category = COALESCE($2, category),
          amount = COALESCE($3, amount),
          date = COALESCE($4, date),
          source = COALESCE($5, source),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $6 AND user_id = $7
      RETURNING *
    `, [description, category, amount, date, source, id, userId]);

    if (rows.length === 0) return res.status(404).json({ error: 'Income not found' });
    const r = rows[0];
    res.json({
      id: r.id,
      description: r.description,
      category: r.category,
      amount: parseFloat(r.amount),
      date: r.date,
      source: r.source
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/income/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    await pool.query('DELETE FROM income WHERE id = $1 AND user_id = $2', [id, userId]);
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Budgets ----------
app.get('/api/budgets', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { rows } = await pool.query('SELECT * FROM budgets WHERE user_id = $1', [userId]);
    const formatted = rows.map(r => ({
      id: r.id,
      category: r.category,
      amount: parseFloat(r.amount),
      period: r.period
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/budgets', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id, category, amount, period } = req.body;
    const budId = id || ('b_' + Date.now() + Math.random().toString(36).substr(2, 4));
    const { rows } = await pool.query(`
      INSERT INTO budgets (id, user_id, category, amount, period)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (user_id, category) DO UPDATE
      SET amount = EXCLUDED.amount, updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `, [budId, userId, category, amount, period || 'monthly']);
    
    const r = rows[0];
    res.status(201).json({
      id: r.id,
      category: r.category,
      amount: parseFloat(r.amount),
      period: r.period
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/budgets/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const { category, amount, period } = req.body;
    const { rows } = await pool.query(`
      UPDATE budgets
      SET category = COALESCE($1, category),
          amount = COALESCE($2, amount),
          period = COALESCE($3, period),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $4 AND user_id = $5
      RETURNING *
    `, [category, amount, period, id, userId]);

    if (rows.length === 0) return res.status(404).json({ error: 'Budget not found' });
    const r = rows[0];
    res.json({
      id: r.id,
      category: r.category,
      amount: parseFloat(r.amount),
      period: r.period
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/budgets/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    await pool.query('DELETE FROM budgets WHERE id = $1 AND user_id = $2', [id, userId]);
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Savings Goals ----------
app.get('/api/goals', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { rows } = await pool.query('SELECT * FROM goals WHERE user_id = $1 ORDER BY created_at DESC', [userId]);
    const formatted = rows.map(r => ({
      id: r.id,
      name: r.name,
      targetAmount: parseFloat(r.target_amount),
      currentAmount: parseFloat(r.current_amount),
      deadline: r.deadline,
      icon: r.icon,
      color: r.color
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/goals', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id, name, targetAmount, currentAmount, deadline, icon, color } = req.body;
    const goalId = id || ('g_' + Date.now() + Math.random().toString(36).substr(2, 4));
    const { rows } = await pool.query(`
      INSERT INTO goals (id, user_id, name, target_amount, current_amount, deadline, icon, color)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `, [goalId, userId, name, targetAmount, currentAmount || 0, deadline, icon, color]);
    
    const r = rows[0];
    res.status(201).json({
      id: r.id,
      name: r.name,
      targetAmount: parseFloat(r.target_amount),
      currentAmount: parseFloat(r.current_amount),
      deadline: r.deadline,
      icon: r.icon,
      color: r.color
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/goals/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const { name, targetAmount, currentAmount, deadline, icon, color } = req.body;
    const { rows } = await pool.query(`
      UPDATE goals
      SET name = COALESCE($1, name),
          target_amount = COALESCE($2, target_amount),
          current_amount = COALESCE($3, current_amount),
          deadline = COALESCE($4, deadline),
          icon = COALESCE($5, icon),
          color = COALESCE($6, color),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $7 AND user_id = $8
      RETURNING *
    `, [name, targetAmount, currentAmount, deadline, icon, color, id, userId]);

    if (rows.length === 0) return res.status(404).json({ error: 'Goal not found' });
    const r = rows[0];
    res.json({
      id: r.id,
      name: r.name,
      targetAmount: parseFloat(r.target_amount),
      currentAmount: parseFloat(r.current_amount),
      deadline: r.deadline,
      icon: r.icon,
      color: r.color
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/goals/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    await pool.query('DELETE FROM goals WHERE id = $1 AND user_id = $2', [id, userId]);
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Bill Reminders ----------
app.get('/api/bills', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { rows } = await pool.query('SELECT * FROM bills WHERE user_id = $1 ORDER BY due_date ASC', [userId]);
    const formatted = rows.map(r => ({
      id: r.id,
      name: r.name,
      amount: parseFloat(r.amount),
      dueDate: r.due_date,
      category: r.category,
      recurring: r.recurring,
      status: r.status
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/bills', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id, name, amount, dueDate, category, recurring, status } = req.body;
    const billId = id || ('bl_' + Date.now() + Math.random().toString(36).substr(2, 4));
    const { rows } = await pool.query(`
      INSERT INTO bills (id, user_id, name, amount, due_date, category, recurring, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `, [billId, userId, name, amount, dueDate, category, recurring !== false, status || 'upcoming']);
    
    const r = rows[0];
    res.status(201).json({
      id: r.id,
      name: r.name,
      amount: parseFloat(r.amount),
      dueDate: r.due_date,
      category: r.category,
      recurring: r.recurring,
      status: r.status
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/bills/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const { name, amount, dueDate, category, recurring, status } = req.body;
    const { rows } = await pool.query(`
      UPDATE bills
      SET name = COALESCE($1, name),
          amount = COALESCE($2, amount),
          due_date = COALESCE($3, due_date),
          category = COALESCE($4, category),
          recurring = COALESCE($5, recurring),
          status = COALESCE($6, status),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $7 AND user_id = $8
      RETURNING *
    `, [name, amount, dueDate, category, recurring, status, id, userId]);

    if (rows.length === 0) return res.status(404).json({ error: 'Bill not found' });
    const r = rows[0];
    res.json({
      id: r.id,
      name: r.name,
      amount: parseFloat(r.amount),
      dueDate: r.due_date,
      category: r.category,
      recurring: r.recurring,
      status: r.status
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/bills/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    await pool.query('DELETE FROM bills WHERE id = $1 AND user_id = $2', [id, userId]);
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Notifications ----------
app.get('/api/notifications', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { rows } = await pool.query('SELECT * FROM notifications WHERE user_id = $1 ORDER BY date DESC', [userId]);
    const formatted = rows.map(r => ({
      id: r.id,
      type: r.type,
      title: r.title,
      message: r.message,
      read: r.read,
      date: r.date
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/notifications', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id, type, title, message, read, date } = req.body;
    const notifId = id || ('n_' + Date.now() + Math.random().toString(36).substr(2, 4));
    const { rows } = await pool.query(`
      INSERT INTO notifications (id, user_id, type, title, message, read, date)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [notifId, userId, type, title, message, read || false, date || new Date().toISOString()]);
    
    const r = rows[0];
    res.status(201).json({
      id: r.id,
      type: r.type,
      title: r.title,
      message: r.message,
      read: r.read,
      date: r.date
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/notifications/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const { read } = req.body;
    const { rows } = await pool.query(`
      UPDATE notifications
      SET read = COALESCE($1, read),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2 AND user_id = $3
      RETURNING *
    `, [read, id, userId]);

    if (rows.length === 0) return res.status(404).json({ error: 'Notification not found' });
    const r = rows[0];
    res.json({
      id: r.id,
      type: r.type,
      title: r.title,
      message: r.message,
      read: r.read,
      date: r.date
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/notifications/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    await pool.query('DELETE FROM notifications WHERE id = $1 AND user_id = $2', [id, userId]);
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`ExpenseFlow AI Backend Server running at http://localhost:${PORT}`);
  console.log(`Connected to Supabase PostgreSQL Database!`);
});
