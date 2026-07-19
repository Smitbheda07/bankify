const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/authMiddleware');

// Helper to generate unique 10-digit account number starting with 3091
const generateAccountNumber = async () => {
  let isUnique = false;
  let accountNumber = '';
  
  while (!isUnique) {
    const randomDigits = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits
    accountNumber = `3091${randomDigits}`;
    
    const res = await db.query('SELECT id FROM users WHERE account_number = $1', [accountNumber]);
    if (res.rows.length === 0) {
      isUnique = true;
    }
  }
  return accountNumber;
};

exports.register = async (req, res) => {
  const { full_name, email, password, phone, account_type } = req.body;

  // Simple validation
  if (!full_name || !email || !password) {
    return res.status(400).json({ success: false, message: 'Full name, email, and password are required.' });
  }

  try {
    // Check if email already registered
    const emailCheck = await db.query('SELECT id FROM users WHERE email = $1 UNION SELECT id FROM admins WHERE email = $1', [email]);
    if (emailCheck.rows.length > 0) {
      return res.status(400).json({ success: false, message: 'Email address is already in use.' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Generate account number
    const accountNumber = await generateAccountNumber();

    // Insert user
    const insertResult = await db.query(
      `INSERT INTO users (full_name, email, password, phone, account_number, account_type, balance, status) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, full_name, email, account_number, account_type, balance, status`,
      [full_name, email, hashedPassword, phone || null, accountNumber, account_type || 'Savings', 10000.00, 'Active']
    );

    const user = insertResult.rows[0];

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, email: user.email, role: 'User', account_number: user.account_number },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({ success: false, message: 'Server error during registration.' });
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required.' });
  }

  try {
    // Check in users table
    const userRes = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userRes.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const user = userRes.rows[0];

    // Check account status
    if (user.status !== 'Active') {
      return res.status(403).json({ 
        success: false, 
        message: 'Your account has been deactivated. Please contact administrator.' 
      });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, email: user.email, role: 'User', account_number: user.account_number },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Remove password hash from response
    delete user.password;

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ success: false, message: 'Server error during login.' });
  }
};

exports.logout = async (req, res) => {
  // Stateless JWT logout is handled on frontend, but we return success.
  return res.status(200).json({ success: true, message: 'Logout successful.' });
};
