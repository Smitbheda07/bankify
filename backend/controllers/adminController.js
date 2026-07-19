const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/authMiddleware');

exports.login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required.' });
  }

  try {
    const adminRes = await db.query('SELECT * FROM admins WHERE email = $1', [email]);
    if (adminRes.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid admin credentials.' });
    }

    const admin = adminRes.rows[0];

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid admin credentials.' });
    }

    const token = jwt.sign(
      { id: admin.id, email: admin.email, role: 'Admin', username: admin.username },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    delete admin.password;

    return res.status(200).json({
      success: true,
      message: 'Admin login successful.',
      token,
      admin
    });
  } catch (error) {
    console.error('Admin login error:', error);
    return res.status(500).json({ success: false, message: 'Server error during admin login.' });
  }
};

exports.getUsers = async (req, res) => {
  const { search } = req.query;

  try {
    let sql = 'SELECT id, full_name, email, phone, address, account_number, account_type, balance, status, created_at FROM users';
    const params = [];

    if (search && search.trim() !== '') {
      params.push(`%${search.trim()}%`);
      sql += ' WHERE full_name ILIKE $1 OR email ILIKE $1 OR account_number ILIKE $1 OR phone ILIKE $1';
    }

    sql += ' ORDER BY created_at DESC';

    const usersRes = await db.query(sql, params);

    return res.status(200).json({
      success: true,
      users: usersRes.rows
    });
  } catch (error) {
    console.error('Get users error:', error);
    return res.status(500).json({ success: false, message: 'Server error retrieving users.' });
  }
};

exports.updateUser = async (req, res) => {
  const { id } = req.params;
  const { full_name, phone, address, status, account_type } = req.body;

  try {
    const userCheck = await db.query('SELECT id FROM users WHERE id = $1', [id]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const updateRes = await db.query(
      `UPDATE users 
       SET full_name = COALESCE($1, full_name), 
           phone = COALESCE($2, phone), 
           address = COALESCE($3, address), 
           status = COALESCE($4, status),
           account_type = COALESCE($5, account_type)
       WHERE id = $6 
       RETURNING id, full_name, email, phone, address, account_number, account_type, balance, status`,
      [full_name, phone, address, status, account_type, id]
    );

    return res.status(200).json({
      success: true,
      message: 'User details updated successfully.',
      user: updateRes.rows[0]
    });
  } catch (error) {
    console.error('Update user error:', error);
    return res.status(500).json({ success: false, message: 'Server error updating user.' });
  }
};

exports.deleteUser = async (req, res) => {
  const { id } = req.params;

  try {
    const userCheck = await db.query('SELECT id, account_number FROM users WHERE id = $1', [id]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const accountNumber = userCheck.rows[0].account_number;

    // Delete user (transactions table referencing it ON DELETE SET NULL handles it, but since we didn't specify
    // FOREIGN KEY constraints explicitly in dbInit SQL code as REFERENCES on users table (it was plain varchar(20)), 
    // we should make sure they are updated manually to NULL, or delete them, or leave them. Let's update transactions to NULL
    // so we don't break history)
    await db.query('UPDATE transactions SET sender_account = NULL WHERE sender_account = $1', [accountNumber]);
    await db.query('UPDATE transactions SET receiver_account = NULL WHERE receiver_account = $1', [accountNumber]);

    await db.query('DELETE FROM users WHERE id = $1', [id]);

    return res.status(200).json({
      success: true,
      message: 'User deleted successfully.'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    return res.status(500).json({ success: false, message: 'Server error deleting user.' });
  }
};

exports.getTransactions = async (req, res) => {
  const { search } = req.query;

  try {
    let sql = `
      SELECT t.id, t.sender_account, t.receiver_account, t.amount, t.note, t.status, t.created_at,
             u_sender.full_name as sender_name, 
             u_receiver.full_name as receiver_name
      FROM transactions t
      LEFT JOIN users u_sender ON t.sender_account = u_sender.account_number
      LEFT JOIN users u_receiver ON t.receiver_account = u_receiver.account_number
    `;
    const params = [];

    if (search && search.trim() !== '') {
      params.push(`%${search.trim()}%`);
      sql += ` WHERE t.note ILIKE $1 OR 
                    t.sender_account ILIKE $1 OR 
                    t.receiver_account ILIKE $1 OR
                    u_sender.full_name ILIKE $1 OR
                    u_receiver.full_name ILIKE $1`;
    }

    sql += ' ORDER BY t.created_at DESC';

    const transactionsRes = await db.query(sql, params);

    return res.status(200).json({
      success: true,
      transactions: transactionsRes.rows
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    return res.status(500).json({ success: false, message: 'Server error retrieving transactions.' });
  }
};

exports.getDashboardStats = async (req, res) => {
  try {
    // Total users
    const usersCountRes = await db.query('SELECT COUNT(*) as count FROM users');
    const totalUsers = parseInt(usersCountRes.rows[0].count);

    // Total transactions
    const txCountRes = await db.query('SELECT COUNT(*) as count FROM transactions');
    const totalTransactions = parseInt(txCountRes.rows[0].count);

    // Total money transferred
    const txSumRes = await db.query("SELECT SUM(amount) as sum FROM transactions WHERE status = 'Completed'");
    const totalTransferred = parseFloat(txSumRes.rows[0].sum || 0);

    // Transaction volume by date (for Chart.js graph)
    const historyRes = await db.query(`
      SELECT DATE(created_at) as date, COUNT(*) as count, SUM(amount) as volume 
      FROM transactions 
      WHERE status = 'Completed' 
      GROUP BY DATE(created_at) 
      ORDER BY DATE(created_at) ASC 
      LIMIT 15
    `);

    return res.status(200).json({
      success: true,
      stats: {
        total_users: totalUsers,
        total_transactions: totalTransactions,
        total_transferred: totalTransferred,
        volume_history: historyRes.rows
      }
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    return res.status(500).json({ success: false, message: 'Server error retrieving dashboard statistics.' });
  }
};
