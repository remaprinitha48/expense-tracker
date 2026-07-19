require('dotenv').config();
const { Client } = require('pg');

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres.vodkqjlbcmqzyopmxcgr:expense%20tracker%23%23@aws-1-ap-northeast-2.pooler.supabase.com:6543/postgres';

async function setup() {
  console.log('Connecting to Supabase PostgreSQL database...');
  const client = new Client({ connectionString });
  
  try {
    await client.connect();
    console.log('Connected successfully!');

    // 1. Drop existing tables if they exist
    console.log('Dropping existing tables if any...');
    await client.query(`
      DROP TABLE IF EXISTS notifications CASCADE;
      DROP TABLE IF EXISTS bills CASCADE;
      DROP TABLE IF EXISTS goals CASCADE;
      DROP TABLE IF EXISTS budgets CASCADE;
      DROP TABLE IF EXISTS income CASCADE;
      DROP TABLE IF EXISTS expenses CASCADE;
      DROP TABLE IF EXISTS settings CASCADE;
      DROP TABLE IF EXISTS users CASCADE;
    `);

    // 2. Create tables
    console.log('Creating tables...');
    
    // Users table
    await client.query(`
      CREATE TABLE users (
        id VARCHAR(50) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        avatar VARCHAR(255),
        currency VARCHAR(10) DEFAULT 'USD',
        join_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Settings table
    await client.query(`
      CREATE TABLE settings (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
        theme VARCHAR(20) DEFAULT 'light',
        language VARCHAR(10) DEFAULT 'en',
        currency VARCHAR(10) DEFAULT 'USD',
        notifications BOOLEAN DEFAULT TRUE,
        email_notifications BOOLEAN DEFAULT TRUE,
        weekly_report BOOLEAN DEFAULT TRUE,
        budget_alerts BOOLEAN DEFAULT TRUE,
        date_format VARCHAR(20) DEFAULT 'medium',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Expenses table
    await client.query(`
      CREATE TABLE expenses (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
        description VARCHAR(255) NOT NULL,
        category VARCHAR(50) NOT NULL,
        amount DECIMAL(12, 2) NOT NULL,
        date TIMESTAMP WITH TIME ZONE NOT NULL,
        payment_method VARCHAR(50),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Income table
    await client.query(`
      CREATE TABLE income (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
        description VARCHAR(255) NOT NULL,
        category VARCHAR(50) NOT NULL,
        amount DECIMAL(12, 2) NOT NULL,
        date TIMESTAMP WITH TIME ZONE NOT NULL,
        source VARCHAR(100),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Budgets table
    await client.query(`
      CREATE TABLE budgets (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
        category VARCHAR(50) NOT NULL,
        amount DECIMAL(12, 2) NOT NULL,
        period VARCHAR(20) DEFAULT 'monthly',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT unique_user_category UNIQUE (user_id, category)
      );
    `);

    // Savings Goals table
    await client.query(`
      CREATE TABLE goals (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(100) NOT NULL,
        target_amount DECIMAL(12, 2) NOT NULL,
        current_amount DECIMAL(12, 2) DEFAULT 0.00,
        deadline TIMESTAMP WITH TIME ZONE,
        icon VARCHAR(50),
        color VARCHAR(20),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Bill Reminders table
    await client.query(`
      CREATE TABLE bills (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(100) NOT NULL,
        amount DECIMAL(12, 2) NOT NULL,
        due_date TIMESTAMP WITH TIME ZONE NOT NULL,
        category VARCHAR(50) NOT NULL,
        recurring BOOLEAN DEFAULT TRUE,
        status VARCHAR(20) DEFAULT 'upcoming',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Notifications table
    await client.query(`
      CREATE TABLE notifications (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
        type VARCHAR(20) NOT NULL,
        title VARCHAR(100) NOT NULL,
        message TEXT NOT NULL,
        read BOOLEAN DEFAULT FALSE,
        date TIMESTAMP WITH TIME ZONE NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log('Tables created successfully!');

    // 3. Insert Seed Data
    console.log('Inserting seed user...');
    const userId = 'u1';
    await client.query(`
      INSERT INTO users (id, name, email, password, avatar, currency, join_date)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [userId, 'Alex Johnson', 'alex@example.com', 'password123', null, 'USD', new Date('2025-01-15').toISOString()]);

    console.log('Inserting seed settings...');
    await client.query(`
      INSERT INTO settings (id, user_id, theme, language, currency, notifications, email_notifications, weekly_report, budget_alerts, date_format)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `, ['s1', userId, 'light', 'en', 'USD', true, true, true, true, 'medium']);

    // Date relative builders
    const daysAgo = (days) => {
      const d = new Date();
      d.setDate(d.getDate() - days);
      return d.toISOString();
    };

    console.log('Inserting seed expenses...');
    const expenseData = [
      { id: 'e1', description: 'Grocery shopping at Whole Foods', category: 'food', amount: 85.50, date: daysAgo(1), paymentMethod: 'Credit Card' },
      { id: 'e2', description: 'Uber ride to office', category: 'transport', amount: 24.00, date: daysAgo(1), paymentMethod: 'UPI' },
      { id: 'e3', description: 'Netflix subscription', category: 'entertainment', amount: 15.99, date: daysAgo(2), paymentMethod: 'Credit Card' },
      { id: 'e4', description: 'Electricity bill', category: 'bills', amount: 120.00, date: daysAgo(3), paymentMethod: 'Bank Transfer' },
      { id: 'e5', description: 'Coffee at Starbucks', category: 'food', amount: 6.50, date: daysAgo(3), paymentMethod: 'Debit Card' },
      { id: 'e6', description: 'Amazon purchase - headphones', category: 'shopping', amount: 79.99, date: daysAgo(5), paymentMethod: 'Credit Card' },
      { id: 'e7', description: 'Gas station fill up', category: 'fuel', amount: 55.00, date: daysAgo(6), paymentMethod: 'Debit Card' },
      { id: 'e8', description: 'Monthly rent', category: 'rent', amount: 1500.00, date: daysAgo(7), paymentMethod: 'Bank Transfer' },
      { id: 'e9', description: 'Dentist appointment', category: 'medical', amount: 150.00, date: daysAgo(8), paymentMethod: 'Credit Card' },
      { id: 'e10', description: 'Online course - JavaScript', category: 'education', amount: 49.99, date: daysAgo(10), paymentMethod: 'Credit Card' },
      { id: 'e11', description: 'Car insurance premium', category: 'insurance', amount: 200.00, date: daysAgo(12), paymentMethod: 'Bank Transfer' },
      { id: 'e12', description: 'Dinner with friends', category: 'food', amount: 65.00, date: daysAgo(14), paymentMethod: 'Debit Card' },
      { id: 'e13', description: 'Home loan EMI', category: 'emi', amount: 850.00, date: daysAgo(15), paymentMethod: 'Bank Transfer' },
      { id: 'e14', description: 'Weekend trip to lake', category: 'travel', amount: 320.00, date: daysAgo(18), paymentMethod: 'Credit Card' },
      { id: 'e15', description: 'Mutual fund SIP', category: 'investment', amount: 500.00, date: daysAgo(20), paymentMethod: 'Bank Transfer' },
      { id: 'e16', description: 'Gym membership', category: 'others', amount: 45.00, date: daysAgo(22), paymentMethod: 'Credit Card' },
      { id: 'e17', description: 'Internet bill', category: 'bills', amount: 65.00, date: daysAgo(25), paymentMethod: 'UPI' },
      { id: 'e18', description: 'Movie tickets', category: 'entertainment', amount: 32.00, date: daysAgo(28), paymentMethod: 'UPI' },
      { id: 'e19', description: 'Grocery run', category: 'food', amount: 95.00, date: daysAgo(30), paymentMethod: 'Debit Card' },
      { id: 'e20', description: 'Clothing purchase', category: 'shopping', amount: 120.00, date: daysAgo(32), paymentMethod: 'Credit Card' },
      { id: 'e21', description: 'Uber rides', category: 'transport', amount: 38.00, date: daysAgo(35), paymentMethod: 'UPI' },
      { id: 'e22', description: 'Phone repair', category: 'others', amount: 85.00, date: daysAgo(37), paymentMethod: 'Cash' },
      { id: 'e23', description: 'Lunch - work', category: 'food', amount: 18.50, date: daysAgo(38), paymentMethod: 'UPI' },
      { id: 'e24', description: 'Pharmacy', category: 'medical', amount: 45.00, date: daysAgo(40), paymentMethod: 'Cash' },
      { id: 'e25', description: 'Electricity bill', category: 'bills', amount: 115.00, date: daysAgo(33), paymentMethod: 'Bank Transfer' },
      { id: 'e26', description: 'Monthly rent', category: 'rent', amount: 1500.00, date: daysAgo(37), paymentMethod: 'Bank Transfer' },
      { id: 'e27', description: 'Spotify subscription', category: 'entertainment', amount: 9.99, date: daysAgo(32), paymentMethod: 'Credit Card' },
      { id: 'e28', description: 'Gas station', category: 'fuel', amount: 48.00, date: daysAgo(42), paymentMethod: 'Debit Card' },
      { id: 'e29', description: 'Home loan EMI', category: 'emi', amount: 850.00, date: daysAgo(45), paymentMethod: 'Bank Transfer' },
      { id: 'e30', description: 'Grocery shopping', category: 'food', amount: 78.00, date: daysAgo(60), paymentMethod: 'Debit Card' },
      { id: 'e31', description: 'Monthly rent', category: 'rent', amount: 1500.00, date: daysAgo(67), paymentMethod: 'Bank Transfer' },
      { id: 'e32', description: 'Dinner date', category: 'food', amount: 95.00, date: daysAgo(62), paymentMethod: 'Credit Card' },
      { id: 'e33', description: 'Flight tickets', category: 'travel', amount: 450.00, date: daysAgo(55), paymentMethod: 'Credit Card' },
      { id: 'e34', description: 'Shopping mall', category: 'shopping', amount: 165.00, date: daysAgo(58), paymentMethod: 'Credit Card' }
    ];

    for (const exp of expenseData) {
      await client.query(`
        INSERT INTO expenses (id, user_id, description, category, amount, date, payment_method)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [exp.id, userId, exp.description, exp.category, exp.amount, exp.date, exp.paymentMethod]);
    }

    console.log('Inserting seed income...');
    const incomeData = [
      { id: 'i1', description: 'Monthly salary - TechCorp', category: 'salary', amount: 6500.00, date: daysAgo(1), source: 'TechCorp Inc.' },
      { id: 'i2', description: 'Freelance web project', category: 'freelancing', amount: 1200.00, date: daysAgo(8), source: 'Client - StartupXYZ' },
      { id: 'i3', description: 'Stock dividend', category: 'investments', amount: 85.00, date: daysAgo(12), source: 'Vanguard' },
      { id: 'i4', description: 'Performance bonus', category: 'bonus', amount: 2000.00, date: daysAgo(15), source: 'TechCorp Inc.' },
      { id: 'i5', description: 'Monthly salary', category: 'salary', amount: 6500.00, date: daysAgo(31), source: 'TechCorp Inc.' },
      { id: 'i6', description: 'Freelance design project', category: 'freelancing', amount: 800.00, date: daysAgo(35), source: 'Client - DesignCo' },
      { id: 'i7', description: 'Rental income', category: 'rental', amount: 900.00, date: daysAgo(30), source: 'Property #2' },
      { id: 'i8', description: 'Monthly salary', category: 'salary', amount: 6500.00, date: daysAgo(61), source: 'TechCorp Inc.' },
      { id: 'i9', description: 'Rental income', category: 'rental', amount: 900.00, date: daysAgo(60), source: 'Property #2' },
      { id: 'i10', description: 'Freelance consulting', category: 'freelancing', amount: 600.00, date: daysAgo(65), source: 'Client - ConsultPro' }
    ];

    for (const inc of incomeData) {
      await client.query(`
        INSERT INTO income (id, user_id, description, category, amount, date, source)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [inc.id, userId, inc.description, inc.category, inc.amount, inc.date, inc.source]);
    }

    console.log('Inserting seed budgets...');
    const budgetData = [
      { id: 'b1', category: 'food', amount: 500 },
      { id: 'b2', category: 'transport', amount: 200 },
      { id: 'b3', category: 'shopping', amount: 300 },
      { id: 'b4', category: 'entertainment', amount: 100 },
      { id: 'b5', category: 'bills', amount: 400 },
      { id: 'b6', category: 'fuel', amount: 150 },
      { id: 'b7', category: 'medical', amount: 200 },
      { id: 'b8', category: 'education', amount: 100 },
      { id: 'b9', category: 'rent', amount: 1500 },
      { id: 'b10', category: 'emi', amount: 850 },
      { id: 'b11', category: 'insurance', amount: 200 },
      { id: 'b12', category: 'investment', amount: 500 }
    ];

    for (const bud of budgetData) {
      await client.query(`
        INSERT INTO budgets (id, user_id, category, amount)
        VALUES ($1, $2, $3, $4)
      `, [bud.id, userId, bud.category, bud.amount]);
    }

    console.log('Inserting seed savings goals...');
    const thisYear = new Date().getFullYear();
    const goalData = [
      { id: 'g1', name: 'Emergency Fund', targetAmount: 15000, currentAmount: 8500, deadline: `${thisYear + 1}-06-30`, icon: '🛡️', color: '#2563EB' },
      { id: 'g2', name: 'Vacation to Europe', targetAmount: 5000, currentAmount: 2300, deadline: `${thisYear + 1}-03-15`, icon: '✈️', color: '#10B981' },
      { id: 'g3', name: 'New Laptop', targetAmount: 2500, currentAmount: 1800, deadline: `${thisYear}-12-25`, icon: '💻', color: '#F59E0B' },
      { id: 'g4', name: 'Car Down Payment', targetAmount: 10000, currentAmount: 3500, deadline: `${thisYear + 1}-09-01`, icon: '🚗', color: '#8B5CF6' }
    ];

    for (const g of goalData) {
      await client.query(`
        INSERT INTO goals (id, user_id, name, target_amount, current_amount, deadline, icon, color)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [g.id, userId, g.name, g.targetAmount, g.currentAmount, g.deadline, g.icon, g.color]);
    }

    console.log('Inserting seed bill reminders...');
    const thisMonth = new Date().getMonth();
    const billData = [
      { id: 'bl1', name: 'Electricity Bill', amount: 120, dueDate: `${thisYear}-${String(thisMonth + 1).padStart(2, '0')}-25`, category: 'electricity', recurring: true, status: 'upcoming' },
      { id: 'bl2', name: 'Internet Bill', amount: 65, dueDate: `${thisYear}-${String(thisMonth + 1).padStart(2, '0')}-20`, category: 'internet', recurring: true, status: 'upcoming' },
      { id: 'bl3', name: 'Monthly Rent', amount: 1500, dueDate: `${thisYear}-${String(thisMonth + 1).padStart(2, '0')}-01`, category: 'rent', recurring: true, status: 'paid' },
      { id: 'bl4', name: 'Home Loan EMI', amount: 850, dueDate: `${thisYear}-${String(thisMonth + 1).padStart(2, '0')}-05`, category: 'emi', recurring: true, status: 'paid' },
      { id: 'bl5', name: 'Car Insurance', amount: 200, dueDate: `${thisYear}-${String(thisMonth + 1).padStart(2, '0')}-15`, category: 'insurance', recurring: true, status: 'paid' },
      { id: 'bl6', name: 'Credit Card Bill', amount: 450, dueDate: `${thisYear}-${String(thisMonth + 1).padStart(2, '0')}-28`, category: 'creditcard', recurring: true, status: 'upcoming' },
      { id: 'bl7', name: 'Gym Subscription', amount: 45, dueDate: `${thisYear}-${String(thisMonth + 1).padStart(2, '0')}-10`, category: 'subscription', recurring: true, status: 'paid' },
      { id: 'bl8', name: 'Netflix', amount: 15.99, dueDate: `${thisYear}-${String(thisMonth + 1).padStart(2, '0')}-18`, category: 'subscription', recurring: true, status: 'upcoming' }
    ];

    for (const b of billData) {
      await client.query(`
        INSERT INTO bills (id, user_id, name, amount, due_date, category, recurring, status)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [b.id, userId, b.name, b.amount, b.dueDate, b.category, b.recurring, b.status]);
    }

    console.log('Inserting seed notifications...');
    const notifData = [
      { id: 'n1', type: 'warning', title: 'Budget Alert', message: "You've spent 80% of your Food budget this month.", read: false, date: daysAgo(0) },
      { id: 'n2', type: 'info', title: 'Bill Reminder', message: 'Electricity bill of $120 is due in 5 days.', read: false, date: daysAgo(0) },
      { id: 'n3', type: 'success', title: 'Savings Goal', message: "You're 72% towards your New Laptop goal!", read: false, date: daysAgo(1) },
      { id: 'n4', type: 'info', title: 'Income Received', message: 'Salary of $6,500 has been recorded.', read: true, date: daysAgo(1) },
      { id: 'n5', type: 'warning', title: 'Large Expense', message: 'A large expense of $1,500 (Rent) was recorded.', read: true, date: daysAgo(7) }
    ];

    for (const n of notifData) {
      await client.query(`
        INSERT INTO notifications (id, user_id, type, title, message, read, date)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [n.id, userId, n.type, n.title, n.message, n.read, n.date]);
    }

    console.log('Supabase Database successfully configured and seeded!');
  } catch (err) {
    console.error('Database setup failed:', err);
  } finally {
    await client.end();
  }
}

setup();
