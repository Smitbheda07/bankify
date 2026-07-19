const db = require('../config/db');

// Fetch unread payment notifications for the active user
exports.getUnreadNotifications = async (req, res) => {
  const account_number = req.user.account_number;

  try {
    const query = `
      SELECT t.*, u.full_name AS sender_name 
      FROM transactions t 
      LEFT JOIN users u ON t.sender_account = u.account_number 
      WHERE t.receiver_account = $1 AND t.receiver_notified = FALSE
      ORDER BY t.created_at ASC
    `;
    const result = await db.query(query, [account_number]);

    return res.status(200).json({
      success: true,
      notifications: result.rows
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return res.status(500).json({ success: false, message: 'Server error fetching notifications.' });
  }
};

// Acknowledge a list of notifications to mark them as seen (only deliver once)
exports.acknowledgeNotifications = async (req, res) => {
  const account_number = req.user.account_number;
  const { transactionIds } = req.body;

  if (!transactionIds || !Array.isArray(transactionIds) || transactionIds.length === 0) {
    return res.status(400).json({ success: false, message: 'Invalid transaction IDs list.' });
  }

  try {
    const query = `
      UPDATE transactions 
      SET receiver_notified = TRUE 
      WHERE id = ANY($1) AND receiver_account = $2
    `;
    await db.query(query, [transactionIds, account_number]);

    return res.status(200).json({
      success: true,
      message: 'Notifications acknowledged successfully.'
    });
  } catch (error) {
    console.error('Error acknowledging notifications:', error);
    return res.status(500).json({ success: false, message: 'Server error acknowledging notifications.' });
  }
};
