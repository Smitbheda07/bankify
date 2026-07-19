const db = require('../config/db');

exports.getTransactions = async (req, res) => {
  const { limit, search } = req.query;

  try {
    // 1. Get user's account number
    const userRes = await db.query('SELECT account_number FROM users WHERE id = $1', [req.user.id]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }
    const accountNumber = userRes.rows[0].account_number;

    // 2. Base Query joining with users to get names
    let sql = `
      SELECT t.id, t.sender_account, t.receiver_account, t.amount, t.note, t.status, t.created_at,
             u_sender.full_name as sender_name, 
             u_receiver.full_name as receiver_name
      FROM transactions t
      LEFT JOIN users u_sender ON t.sender_account = u_sender.account_number
      LEFT JOIN users u_receiver ON t.receiver_account = u_receiver.account_number
      WHERE (t.sender_account = $1 OR t.receiver_account = $1)
    `;
    const params = [accountNumber];

    // 3. Add search filter
    if (search && search.trim() !== '') {
      params.push(`%${search.trim()}%`);
      const searchIndex = params.length;
      sql += ` AND (
        t.note ILIKE $${searchIndex} OR 
        t.sender_account ILIKE $${searchIndex} OR 
        t.receiver_account ILIKE $${searchIndex} OR
        u_sender.full_name ILIKE $${searchIndex} OR
        u_receiver.full_name ILIKE $${searchIndex}
      )`;
    }

    // 4. Sorting
    sql += ` ORDER BY t.created_at DESC`;

    // 5. Query limit (e.g. for dashboard recent activity)
    if (limit && !isNaN(parseInt(limit))) {
      params.push(parseInt(limit));
      sql += ` LIMIT $${params.length}`;
    }

    const txResult = await db.query(sql, params);

    return res.status(200).json({
      success: true,
      account_number: accountNumber,
      transactions: txResult.rows
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    return res.status(500).json({ success: false, message: 'Server error retrieving transactions.' });
  }
};
