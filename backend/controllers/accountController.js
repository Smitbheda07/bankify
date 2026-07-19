const db = require('../config/db');

exports.getAccountDetails = async (req, res) => {
  try {
    const userRes = await db.query(
      'SELECT full_name, account_number, account_type, balance, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Account details not found.' });
    }

    const user = userRes.rows[0];

    // Build the account details object, injecting mock bank info like IFSC and Branch
    const accountDetails = {
      account_holder: user.full_name,
      account_number: user.account_number,
      account_type: user.account_type,
      balance: parseFloat(user.balance),
      ifsc_code: 'BKFY0000101', // bankify Main Branch IFSC
      branch_name: 'Main Branch, Mumbai',
      opening_date: user.created_at
    };

    return res.status(200).json({
      success: true,
      account: accountDetails
    });
  } catch (error) {
    console.error('Get account details error:', error);
    return res.status(500).json({ success: false, message: 'Server error retrieving account details.' });
  }
};
