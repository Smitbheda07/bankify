const db = require('../config/db');
const bcrypt = require('bcryptjs');

exports.getProfile = async (req, res) => {
  try {
    const userRes = await db.query(
      'SELECT id, full_name, email, phone, address, account_number, account_type, balance, status, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User profile not found.' });
    }

    return res.status(200).json({
      success: true,
      user: userRes.rows[0]
    });
  } catch (error) {
    console.error('Get profile error:', error);
    return res.status(500).json({ success: false, message: 'Server error retrieving profile.' });
  }
};

exports.updateProfile = async (req, res) => {
  const { full_name, phone, address, password } = req.body;

  if (!full_name) {
    return res.status(400).json({ success: false, message: 'Full name is required.' });
  }

  try {
    let updateQuery = 'UPDATE users SET full_name = $1, phone = $2, address = $3';
    const queryParams = [full_name, phone || null, address || null];

    if (password && password.trim() !== '') {
      const hashedPassword = await bcrypt.hash(password, 10);
      queryParams.push(hashedPassword);
      updateQuery += `, password = $${queryParams.length}`;
    }

    queryParams.push(req.user.id);
    updateQuery += ` WHERE id = $${queryParams.length} RETURNING id, full_name, email, phone, address, account_number, account_type, balance, status`;

    const result = await db.query(updateQuery, queryParams);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: result.rows[0]
    });
  } catch (error) {
    console.error('Update profile error:', error);
    return res.status(500).json({ success: false, message: 'Server error updating profile.' });
  }
};
