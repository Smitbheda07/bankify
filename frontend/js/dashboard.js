// Customer dashboard controller logic

document.addEventListener('DOMContentLoaded', async () => {
  // 1. Session Protection
  const token = window.API.getToken();
  if (!token) {
    window.location.href = '/login.html';
    return;
  }

  // 2. Mobile Menu Toggle
  const sidebar = document.getElementById('sidebar');
  const mobileToggle = document.getElementById('mobile-toggle');
  if (mobileToggle) {
    mobileToggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
    });
  }

  // Close sidebar on outer click on mobile
  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 992 && sidebar.classList.contains('open')) {
      if (!sidebar.contains(e.target) && !mobileToggle.contains(e.target)) {
        sidebar.classList.remove('open');
      }
    }
  });

  // 3. Logout Handler
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.API.logout();
    });
  }

  // 4. Set Current Date Display
  const dateEl = document.getElementById('current-date');
  if (dateEl) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    dateEl.innerText = new Date().toLocaleDateString('en-US', options);
  }

  // 5. Fetch Dashboard Account Information
  let currentBalance = 10000.00;
  let userAccountNumber = '';
  
  const accountRes = await window.API.request('/account');
  if (accountRes.success) {
    const account = accountRes.account;
    currentBalance = account.balance;
    userAccountNumber = account.account_number;

    // Inject data into layout
    document.getElementById('greeting-name').innerText = `Welcome, ${account.account_holder}`;
    document.getElementById('chip-name').innerText = account.account_holder;
    document.getElementById('balance-val').innerText = `₹${currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
    document.getElementById('acc-num-val').innerText = formatAccountNumber(account.account_number);
    document.getElementById('acc-type-val').innerText = `${account.account_type} Account`;
    
    // Status badge styling
    const statusEl = document.getElementById('acc-status-badge');
    const userStored = window.API.getUser();
    if (userStored) {
      if (userStored.status === 'Active') {
        statusEl.innerText = 'Active';
        statusEl.className = 'badge badge-success';
      } else {
        statusEl.innerText = userStored.status;
        statusEl.className = 'badge badge-danger';
      }
    }
    // Show QR modal click handler
    const showQrBtn = document.getElementById('show-qr-btn');
    const qrModal = document.getElementById('qr-modal');
    const qrModalClose = document.getElementById('qr-modal-close');
    const qrContainer = document.getElementById('qrcode-container');
    
    if (showQrBtn && qrModal && qrContainer) {
      showQrBtn.addEventListener('click', () => {
        qrContainer.innerHTML = ''; // Clear previous QR Code
        
        const qrData = JSON.stringify({
          account_number: userAccountNumber,
          name: account.account_holder
        });
        
        new QRCode(qrContainer, {
          text: qrData,
          width: 180,
          height: 180,
          colorDark: "#1C1B1F",
          colorLight: "#FFFFFF",
          correctLevel: QRCode.CorrectLevel.H
        });
        
        document.getElementById('qr-username-display').innerText = account.account_holder;
        document.getElementById('qr-acc-display').innerText = formatAccountNumber(userAccountNumber);
        qrModal.style.display = 'flex';
      });
    }

    if (qrModalClose) {
      qrModalClose.addEventListener('click', () => {
        qrModal.style.display = 'none';
      });
    }

    // Generate inline QR Code on dashboard stats card
    const qrInline = document.getElementById('dashboard-qr-inline');
    if (qrInline) {
      qrInline.innerHTML = '';
      const qrData = JSON.stringify({
        account_number: userAccountNumber,
        name: account.account_holder
      });
      new QRCode(qrInline, {
        text: qrData,
        width: 80,
        height: 80,
        colorDark: "#1C1B1F",
        colorLight: "#FFFFFF",
        correctLevel: QRCode.CorrectLevel.M
      });
    }
  }

  // Helper: Format account number as space grouped
  function formatAccountNumber(num) {
    if (!num) return '';
    return num.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
  }

  // 6. Fetch Recent Transactions
  const txRes = await window.API.request('/transactions?limit=5');
  const txList = txRes.success ? txRes.transactions : [];
  populateTransactionsTable(txList, userAccountNumber);

  // Trigger alert notifications for transactions completed in the last 3 minutes
  if (txList.length > 0) {
    const latestTx = txList[0];
    const txTime = new Date(latestTx.created_at).getTime();
    const nowTime = new Date().getTime();
    const diffSeconds = (nowTime - txTime) / 1000;
    
    if (diffSeconds < 180) {
      const isDebit = latestTx.sender_account === userAccountNumber;
      const formattedAmt = `₹${parseFloat(latestTx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
      
      if (isDebit) {
        window.API.showToast(`🔔 Account Debited: ${formattedAmt} sent to ${latestTx.receiver_name || latestTx.receiver_account}`, 'warning');
      } else {
        window.API.showToast(`🔔 Account Credited: ${formattedAmt} received from ${latestTx.sender_name || latestTx.sender_account}`, 'success');
      }
    }
  }

  // 7. Render Balance Graph
  renderCashFlowChart(txList, currentBalance, userAccountNumber);

  // 8. Transaction Details Popup Event Listeners
  const modal = document.getElementById('tx-modal');
  const modalClose = document.getElementById('modal-close');
  if (modalClose) {
    modalClose.addEventListener('click', () => {
      modal.style.display = 'none';
    });
  }

  window.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.style.display = 'none';
    }
    const qrModal = document.getElementById('qr-modal');
    if (qrModal && e.target === qrModal) {
      qrModal.style.display = 'none';
    }
  });

  // 9. One-Time Payment Received Popup Notifications
  let notificationQueue = [];
  let isDisplayingNotification = false;

  async function checkReceivedPayments() {
    if (isDisplayingNotification) return;

    const res = await window.API.request('/notifications/unread');
    if (res.success && res.notifications.length > 0) {
      notificationQueue = res.notifications;
      showNextNotification();
    }
  }

  function showNextNotification() {
    if (notificationQueue.length === 0) {
      isDisplayingNotification = false;
      return;
    }
    
    isDisplayingNotification = true;
    const tx = notificationQueue[0];
    
    document.getElementById('alert-sender-details').innerText = `credited from ${tx.sender_name || 'Account ' + tx.sender_account}`;
    document.getElementById('alert-amount-val').innerText = `₹${parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
    document.getElementById('alert-note-val').innerText = tx.note ? `"${tx.note}"` : `"No note attached"`;
    
    const alertModal = document.getElementById('credit-alert-modal');
    if (alertModal) {
      alertModal.style.display = 'flex';
    }
    
    const ackBtn = document.getElementById('alert-ack-btn');
    if (ackBtn) {
      const handleAck = async () => {
        ackBtn.removeEventListener('click', handleAck);
        if (alertModal) {
          alertModal.style.display = 'none';
        }
        
        await window.API.request('/notifications/ack', {
          method: 'POST',
          body: { transactionIds: [tx.id] }
        });
        
        notificationQueue.shift();
        showNextNotification();
        
        if (notificationQueue.length === 0) {
          window.location.reload();
        }
      };
      
      ackBtn.addEventListener('click', handleAck);
    }
  }

  checkReceivedPayments();
  setInterval(checkReceivedPayments, 10000);
});

// Populate recent transactions UI table
function populateTransactionsTable(transactions, userAcc) {
  const tbody = document.getElementById('recent-tx-body');
  if (!tbody) return;

  if (transactions.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" style="text-align: center; color: var(--md-sys-color-outline);">No transactions found</td></tr>`;
    return;
  }

  tbody.innerHTML = '';
  transactions.forEach(tx => {
    const isDebit = tx.sender_account === userAcc;
    const amountSign = isDebit ? '-' : '+';
    const amountClass = isDebit ? 'text-debit' : 'text-credit';
    const formattedAmount = `${amountSign}₹${parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

    let description = '';
    if (isDebit) {
      description = `To: ${tx.receiver_name || tx.receiver_account}`;
    } else {
      description = `From: ${tx.sender_name || tx.sender_account}`;
    }

    const tr = document.createElement('tr');
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td>
        <div style="font-weight: 500;">${description}</div>
        <div style="font-size: 0.75rem; color: var(--md-sys-color-outline);">${new Date(tx.created_at).toLocaleDateString()}</div>
      </td>
      <td class="${amountClass}">${formattedAmount}</td>
      <td><span class="badge badge-success">${tx.status}</span></td>
    `;

    // Row Click triggers receipt modal
    tr.addEventListener('click', () => {
      showTransactionDetailsModal(tx, userAcc);
    });

    tbody.appendChild(tr);
  });
}

// Render the details receipt modal
function showTransactionDetailsModal(tx, userAcc) {
  const modal = document.getElementById('tx-modal');
  const detailsContainer = document.getElementById('modal-tx-details');
  if (!modal || !detailsContainer) return;

  const isDebit = tx.sender_account === userAcc;
  const direction = isDebit ? 'Debit / Outgoing' : 'Credit / Incoming';
  const amountSign = isDebit ? '-' : '+';
  const formattedAmount = `${amountSign}₹${parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  
  detailsContainer.innerHTML = `
    <div style="text-align: center; margin-bottom: 1.5rem;">
      <i class="fas ${isDebit ? 'fa-arrow-up-right-from-square text-debit' : 'fa-arrow-down-left-from-square text-credit'}" style="font-size: 2.5rem; margin-bottom: 0.5rem;"></i>
      <h2 style="font-size: 1.75rem; font-weight: 700; margin: 0;">${formattedAmount}</h2>
      <p style="font-size: 0.85rem; color: var(--md-sys-color-outline);">${direction}</p>
    </div>
    
    <div class="modal-field">
      <span class="modal-field-label">Transaction ID</span>
      <span class="modal-field-value">#TX-${tx.id.toString().padStart(6, '0')}</span>
    </div>
    <div class="modal-field">
      <span class="modal-field-label">Date & Time</span>
      <span class="modal-field-value">${new Date(tx.created_at).toLocaleString()}</span>
    </div>
    <div class="modal-field">
      <span class="modal-field-label">Sender Account</span>
      <span class="modal-field-value">${tx.sender_account} (${tx.sender_name || 'Self'})</span>
    </div>
    <div class="modal-field">
      <span class="modal-field-label">Receiver Account</span>
      <span class="modal-field-value">${tx.receiver_account} (${tx.receiver_name || 'System'})</span>
    </div>
    <div class="modal-field">
      <span class="modal-field-label">Status</span>
      <span class="modal-field-value badge badge-success">${tx.status}</span>
    </div>
    <div class="modal-field">
      <span class="modal-field-label">Transfer Note</span>
      <span class="modal-field-value">${tx.note || 'No description provided'}</span>
    </div>
  `;

  modal.style.display = 'flex';
}

// Generate balance chart curve based on past transactions
function renderCashFlowChart(transactions, currentBalance, userAcc) {
  const ctx = document.getElementById('balance-chart');
  if (!ctx) return;

  // Let's calculate historical balances walking backwards in time
  let historyBalances = [currentBalance];
  let labels = ['Today'];
  
  let balanceTracker = currentBalance;
  
  // Sort transactions by date ascending (oldest first) to build chronological graph
  const sortedTx = [...transactions].reverse();
  
  if (sortedTx.length > 0) {
    sortedTx.forEach((tx, idx) => {
      const isDebit = tx.sender_account === userAcc;
      const amount = parseFloat(tx.amount);
      
      if (isDebit) {
        balanceTracker -= amount; // balance went down after this debit
      } else {
        balanceTracker += amount; // balance went up after this credit
      }
      historyBalances.push(balanceTracker);
      labels.push(new Date(tx.created_at).toLocaleDateString(undefined, {month: 'short', day: 'numeric'}));
    });
  } else {
    // Generate dummy balance points for visual appeal if there are no transactions
    historyBalances = [currentBalance - 3000, currentBalance - 1500, currentBalance - 2500, currentBalance];
    labels = ['3 Days Ago', '2 Days Ago', 'Yesterday', 'Today'];
  }

  // Draw chart
  new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Account Balance (₹)',
        data: historyBalances,
        borderColor: '#6750A4',
        backgroundColor: 'rgba(103, 80, 164, 0.1)',
        borderWidth: 3,
        tension: 0.4,
        fill: true,
        pointBackgroundColor: '#6750A4',
        pointRadius: 4,
        pointHoverRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        }
      },
      scales: {
        y: {
          grid: {
            color: 'rgba(28, 27, 31, 0.05)'
          },
          ticks: {
            font: {
              family: 'Roboto'
            }
          }
        },
        x: {
          grid: {
            display: false
          },
          ticks: {
            font: {
              family: 'Roboto'
            }
          }
        }
      }
    }
  });
}
