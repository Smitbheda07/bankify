const db = require('../config/db');

exports.transferFunds = async (req, res) => {
  const { receiver_account, amount, note } = req.body;

  // Basic Validation
  if (!receiver_account || !amount) {
    return res.status(400).json({ success: false, message: 'Receiver account number and amount are required.' });
  }

  const transferAmount = parseFloat(amount);
  if (isNaN(transferAmount) || transferAmount <= 0) {
    return res.status(400).json({ success: false, message: 'Transfer amount must be greater than zero.' });
  }

  const client = await db.pool.connect();

  try {
    // Start Transaction
    await client.query('BEGIN');

    // 1. Fetch and Lock Sender details
    const senderRes = await client.query(
      'SELECT balance, status, account_number FROM users WHERE id = $1 FOR UPDATE',
      [req.user.id]
    );

    if (senderRes.rows.length === 0) {
      throw new Error('Sender account not found.');
    }

    const sender = senderRes.rows[0];
    if (sender.status !== 'Active') {
      throw new Error('Your account is inactive. Transaction blocked.');
    }

    const senderAccountNumber = sender.account_number;

    // 2. Prevent Transfer to Self
    if (senderAccountNumber === receiver_account) {
      throw new Error('Cannot transfer funds to your own account.');
    }

    // 3. Check Sender Balance
    if (parseFloat(sender.balance) < transferAmount) {
      throw new Error('Insufficient account balance.');
    }

    // 4. Fetch and Lock Receiver details
    const receiverRes = await client.query(
      'SELECT id, balance, status FROM users WHERE account_number = $1 FOR UPDATE',
      [receiver_account]
    );

    if (receiverRes.rows.length === 0) {
      throw new Error('Receiver account number does not exist.');
    }

    const receiver = receiverRes.rows[0];
    if (receiver.status !== 'Active') {
      throw new Error('Receiver account is currently inactive.');
    }

    // 5. Deduct Sender Balance
    await client.query(
      'UPDATE users SET balance = balance - $1 WHERE id = $2',
      [transferAmount, req.user.id]
    );

    // 6. Add Receiver Balance
    await client.query(
      'UPDATE users SET balance = balance + $1 WHERE account_number = $2',
      [transferAmount, receiver_account]
    );

    // 7. Log Transaction record
    const insertTxResult = await client.query(
      `INSERT INTO transactions (sender_account, receiver_account, amount, note, status) 
       VALUES ($1, $2, $3, $4, $5) RETURNING id, created_at`,
      [senderAccountNumber, receiver_account, transferAmount, note || null, 'Completed']
    );

    const transactionId = insertTxResult.rows[0].id;
    const createdAt = insertTxResult.rows[0].created_at;

    // Commit Transaction
    await client.query('COMMIT');

    return res.status(200).json({
      success: true,
      message: 'Fund transfer completed successfully.',
      data: {
        transaction_id: transactionId,
        sender_account: senderAccountNumber,
        receiver_account: receiver_account,
        amount: transferAmount,
        note: note || '',
        status: 'Completed',
        created_at: createdAt
      }
    });

  } catch (error) {
    // Rollback on any failure
    await client.query('ROLLBACK');
    console.error('Transfer transaction error:', error.message);
    return res.status(400).json({ success: false, message: error.message || 'Transaction failed.' });
  } finally {
    // Release client back to pool
    client.release();
  }
};
