// Controller logic for Customer Transaction Ledger page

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

  // 3. Logout Handler
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.API.logout();
    });
  }

  // 4. Fetch Account Details (to identify sender vs receiver)
  let userAccountNumber = '';
  const accountRes = await window.API.request('/account');
  if (accountRes.success) {
    userAccountNumber = accountRes.account.account_number;
  }

  // 5. Load and Render Transactions
  const searchInput = document.getElementById('search-input');
  const searchBtn = document.getElementById('search-btn');
  const clearBtn = document.getElementById('clear-btn');
  const tbody = document.getElementById('transactions-tbody');

  const loadTransactions = async (query = '') => {
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--md-sys-color-outline); padding: 2rem;"><i class="fas fa-spinner fa-spin"></i> Retrieving transactions ledger...</td></tr>`;
    }

    const endpoint = query ? `/transactions?search=${encodeURIComponent(query)}` : '/transactions';
    const res = await window.API.request(endpoint);

    if (res.success) {
      renderLedger(res.transactions, userAccountNumber);
    } else {
      window.API.showToast(res.message || 'Error loading transaction log.', 'error');
    }
  };

  // Initial Load
  await loadTransactions();

  // 6. Bind Search Actions
  if (searchBtn && searchInput) {
    searchBtn.addEventListener('click', () => {
      loadTransactions(searchInput.value.trim());
    });

    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        loadTransactions(searchInput.value.trim());
      }
    });
  }

  if (clearBtn && searchInput) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      loadTransactions();
    });
  }

  // 7. Transaction Receipt Modal Bindings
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
  });
});

// Render transactions grid
function renderLedger(transactions, userAcc) {
  const tbody = document.getElementById('transactions-tbody');
  if (!tbody) return;

  if (transactions.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--md-sys-color-outline); padding: 2rem;">No matching transaction records found.</td></tr>`;
    return;
  }

  tbody.innerHTML = '';
  transactions.forEach(tx => {
    const isDebit = tx.sender_account === userAcc;
    const amountSign = isDebit ? '-' : '+';
    const amountClass = isDebit ? 'text-debit' : 'text-credit';
    const formattedAmount = `${amountSign}₹${parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

    let partnerDetails = '';
    if (isDebit) {
      partnerDetails = `To: ${tx.receiver_name || tx.receiver_account}`;
    } else {
      partnerDetails = `From: ${tx.sender_name || tx.sender_account}`;
    }

    const tr = document.createElement('tr');
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td>
        <div style="font-weight: 500;">${new Date(tx.created_at).toLocaleDateString()}</div>
        <div style="font-size: 0.75rem; color: var(--md-sys-color-outline);">${new Date(tx.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
      </td>
      <td><span style="font-family: monospace; font-weight: bold; color: var(--md-sys-color-primary);">#TX-${tx.id.toString().padStart(6, '0')}</span></td>
      <td>
        <div style="font-weight: 500;">${partnerDetails}</div>
        <div style="font-size: 0.8rem; color: var(--md-sys-color-outline); max-width: 250px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${tx.note || 'No description'}</div>
      </td>
      <td class="${amountClass}">${formattedAmount}</td>
      <td><span class="badge badge-success">${tx.status}</span></td>
    `;

    // Row Click shows receipt
    tr.addEventListener('click', () => {
      showTransactionDetailsModal(tx, userAcc);
    });

    tbody.appendChild(tr);
  });
}

// Receipt Modal display logic (shared with dashboard)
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
