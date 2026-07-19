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

// Standard user ID for single-tenant / current user session
const DEFAULT_USER_ID = 'u1';

/* ============================================================
   API ENDPOINTS
   ============================================================ */

// ---------- User ----------
app.get('/api/user', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [DEFAULT_USER_ID]);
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
    `, [name, email, currency, avatar, DEFAULT_USER_ID]);
    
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

// ---------- Settings ----------
app.get('/api/settings', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM settings WHERE user_id = $1', [DEFAULT_USER_ID]);
    if (rows.length === 0) return res.status(404).json({ error: 'Settings not found' });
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
    `, [theme, language, currency, notifications, emailNotifications, weeklyReport, budgetAlerts, dateFormat, DEFAULT_USER_ID]);
    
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
    const { rows } = await pool.query('SELECT * FROM expenses WHERE user_id = $1 ORDER BY date DESC', [DEFAULT_USER_ID]);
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
    const { id, description, category, amount, date, paymentMethod } = req.body;
    const expId = id || ('e_' + Date.now() + Math.random().toString(36).substr(2, 4));
    const { rows } = await pool.query(`
      INSERT INTO expenses (id, user_id, description, category, amount, date, payment_method)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [expId, DEFAULT_USER_ID, description, category, amount, date || new Date().toISOString(), paymentMethod]);
    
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
    `, [description, category, amount, date, paymentMethod, id, DEFAULT_USER_ID]);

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
    const { id } = req.params;
    await pool.query('DELETE FROM expenses WHERE id = $1 AND user_id = $2', [id, DEFAULT_USER_ID]);
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Income ----------
app.get('/api/income', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM income WHERE user_id = $1 ORDER BY date DESC', [DEFAULT_USER_ID]);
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
    const { id, description, category, amount, date, source } = req.body;
    const incId = id || ('i_' + Date.now() + Math.random().toString(36).substr(2, 4));
    const { rows } = await pool.query(`
      INSERT INTO income (id, user_id, description, category, amount, date, source)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [incId, DEFAULT_USER_ID, description, category, amount, date || new Date().toISOString(), source]);
    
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
    `, [description, category, amount, date, source, id, DEFAULT_USER_ID]);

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
    const { id } = req.params;
    await pool.query('DELETE FROM income WHERE id = $1 AND user_id = $2', [id, DEFAULT_USER_ID]);
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Budgets ----------
app.get('/api/budgets', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM budgets WHERE user_id = $1', [DEFAULT_USER_ID]);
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
    const { id, category, amount, period } = req.body;
    const budId = id || ('b_' + Date.now() + Math.random().toString(36).substr(2, 4));
    const { rows } = await pool.query(`
      INSERT INTO budgets (id, user_id, category, amount, period)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (user_id, category) DO UPDATE
      SET amount = EXCLUDED.amount, updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `, [budId, DEFAULT_USER_ID, category, amount, period || 'monthly']);
    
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
    `, [category, amount, period, id, DEFAULT_USER_ID]);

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
    const { id } = req.params;
    await pool.query('DELETE FROM budgets WHERE id = $1 AND user_id = $2', [id, DEFAULT_USER_ID]);
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Savings Goals ----------
app.get('/api/goals', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM goals WHERE user_id = $1 ORDER BY created_at DESC', [DEFAULT_USER_ID]);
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
    const { id, name, targetAmount, currentAmount, deadline, icon, color } = req.body;
    const goalId = id || ('g_' + Date.now() + Math.random().toString(36).substr(2, 4));
    const { rows } = await pool.query(`
      INSERT INTO goals (id, user_id, name, target_amount, current_amount, deadline, icon, color)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `, [goalId, DEFAULT_USER_ID, name, targetAmount, currentAmount || 0, deadline, icon, color]);
    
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
    `, [name, targetAmount, currentAmount, deadline, icon, color, id, DEFAULT_USER_ID]);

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
    const { id } = req.params;
    await pool.query('DELETE FROM goals WHERE id = $1 AND user_id = $2', [id, DEFAULT_USER_ID]);
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Bill Reminders ----------
app.get('/api/bills', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM bills WHERE user_id = $1 ORDER BY due_date ASC', [DEFAULT_USER_ID]);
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
    const { id, name, amount, dueDate, category, recurring, status } = req.body;
    const billId = id || ('bl_' + Date.now() + Math.random().toString(36).substr(2, 4));
    const { rows } = await pool.query(`
      INSERT INTO bills (id, user_id, name, amount, due_date, category, recurring, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `, [billId, DEFAULT_USER_ID, name, amount, dueDate, category, recurring !== false, status || 'upcoming']);
    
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
    `, [name, amount, dueDate, category, recurring, status, id, DEFAULT_USER_ID]);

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
    const { id } = req.params;
    await pool.query('DELETE FROM bills WHERE id = $1 AND user_id = $2', [id, DEFAULT_USER_ID]);
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Notifications ----------
app.get('/api/notifications', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM notifications WHERE user_id = $1 ORDER BY date DESC', [DEFAULT_USER_ID]);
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
    const { id, type, title, message, read, date } = req.body;
    const notifId = id || ('n_' + Date.now() + Math.random().toString(36).substr(2, 4));
    const { rows } = await pool.query(`
      INSERT INTO notifications (id, user_id, type, title, message, read, date)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [notifId, DEFAULT_USER_ID, type, title, message, read || false, date || new Date().toISOString()]);
    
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
    const { id } = req.params;
    const { read } = req.body;
    const { rows } = await pool.query(`
      UPDATE notifications
      SET read = COALESCE($1, read),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2 AND user_id = $3
      RETURNING *
    `, [read, id, DEFAULT_USER_ID]);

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
    const { id } = req.params;
    await pool.query('DELETE FROM notifications WHERE id = $1 AND user_id = $2', [id, DEFAULT_USER_ID]);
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
