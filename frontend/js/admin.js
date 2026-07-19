// Unified Administrator Panel Controller Logic for BankSphere

document.addEventListener('DOMContentLoaded', async () => {
  const path = window.location.pathname;
  const token = window.API.getToken();
  const user = window.API.getUser();

  // 1. Session Protection for Admin Portal
  const isAdminLoginPage = path.includes('/admin/login.html');
  
  if (!isAdminLoginPage) {
    if (!token || !user || user.role !== 'Admin') {
      // Redirect to admin login if unauthorized
      window.location.href = '/admin/login.html';
      return;
    }
    
    // Update admin indicator chip name
    const adminChip = document.getElementById('admin-chip-name');
    if (adminChip) adminChip.innerText = user.username || 'Admin';
  } else {
    // If already logged in as admin, bypass login page
    if (token && user && user.role === 'Admin') {
      window.location.href = '/admin/dashboard.html';
      return;
    }
  }

  // 2. Mobile Menu Navigation Toggle
  const sidebar = document.getElementById('sidebar');
  const mobileToggle = document.getElementById('mobile-toggle');
  if (mobileToggle) {
    mobileToggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
    });
  }

  // 3. Exit Console/Logout Handler
  const logoutBtn = document.getElementById('admin-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.API.logout();
    });
  }

  // 4. ROUTE ROUTER SWITCH (Execute scripts depending on current view)

  // ==========================================
  // VIEW: Admin Login Portal
  // ==========================================
  const loginForm = document.getElementById('admin-login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const email = document.getElementById('admin-email').value.trim();
      const password = document.getElementById('admin-password').value;

      if (!email || !password) {
        window.API.showToast('Please enter administrator email and password.', 'warning');
        return;
      }

      const res = await window.API.request('/admin/login', {
        method: 'POST',
        body: { email, password }
      });

      if (res.success) {
        window.API.setToken(res.token);
        
        // Inject Admin details
        const adminUser = res.admin;
        adminUser.role = 'Admin';
        window.API.setUser(adminUser);

        window.API.showToast('Admin console unlocked.', 'success');
        setTimeout(() => {
          window.location.href = '/admin/dashboard.html';
        }, 1200);
      } else {
        window.API.showToast(res.message || 'Access denied. Invalid administrator credentials.', 'error');
      }
    });
  }

  // ==========================================
  // VIEW: Admin Analytics Dashboard
  // ==========================================
  if (path.includes('/admin/dashboard.html')) {
    const statsRes = await window.API.request('/admin/stats');
    if (statsRes.success) {
      const stats = statsRes.stats;
      
      // Inject aggregate numbers
      document.getElementById('stat-users').innerText = stats.total_users;
      document.getElementById('stat-txs').innerText = stats.total_transactions;
      document.getElementById('stat-volume').innerText = `₹${stats.total_transferred.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

      // Draw administrative volume graphs
      renderAdminVolumeChart(stats.volume_history);
    }
  }

  // ==========================================
  // VIEW: Customer Accounts Management (Users)
  // ==========================================
  if (path.includes('/admin/users.html')) {
    const searchInput = document.getElementById('user-search-input');
    const searchBtn = document.getElementById('user-search-btn');
    const clearBtn = document.getElementById('user-clear-btn');
    const tbody = document.getElementById('admin-users-tbody');

    const loadCustomers = async (searchQuery = '') => {
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--md-sys-color-outline); padding: 2rem;"><i class="fas fa-spinner fa-spin"></i> Filtering customer list...</td></tr>`;
      }
      
      const endpoint = searchQuery ? `/admin/users?search=${encodeURIComponent(searchQuery)}` : '/admin/users';
      const res = await window.API.request(endpoint);
      
      if (res.success) {
        renderCustomerRows(res.users);
      } else {
        window.API.showToast(res.message || 'Error loading customers.', 'error');
      }
    };

    // Load list on start
    await loadCustomers();

    // Bind Search events
    if (searchBtn && searchInput) {
      searchBtn.addEventListener('click', () => {
        loadCustomers(searchInput.value.trim());
      });
      searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') loadCustomers(searchInput.value.trim());
      });
    }

    if (clearBtn && searchInput) {
      clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        loadCustomers();
      });
    }

    // Modal Edit Form binds
    const editModal = document.getElementById('edit-user-modal');
    const editModalClose = document.getElementById('edit-modal-close');
    const editForm = document.getElementById('edit-user-form');

    if (editModalClose) {
      editModalClose.addEventListener('click', () => {
        editModal.style.display = 'none';
      });
    }

    if (editForm) {
      editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const id = document.getElementById('edit-userid').value;
        const full_name = document.getElementById('edit-fullname').value.trim();
        const phone = document.getElementById('edit-phone').value.trim();
        const address = document.getElementById('edit-address').value.trim();
        const account_type = document.getElementById('edit-type').value;
        const status = document.getElementById('edit-status').value;

        const response = await window.API.request(`/admin/users/${id}`, {
          method: 'PUT',
          body: { full_name, phone, address, status, account_type }
        });

        if (response.success) {
          window.API.showToast('Customer account updated.', 'success');
          editModal.style.display = 'none';
          await loadCustomers(searchInput.value.trim());
        } else {
          window.API.showToast(response.message || 'Failed to edit customer.', 'error');
        }
      });
    }

    // Render table details helper
    function renderCustomerRows(users) {
      if (!tbody) return;
      if (users.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--md-sys-color-outline); padding: 2rem;">No matching registered customers found.</td></tr>`;
        return;
      }

      tbody.innerHTML = '';
      users.forEach(u => {
        const isDeactivated = u.status !== 'Active';
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <div style="font-weight: 500; font-size: 1.05rem;">${u.full_name}</div>
            <div style="font-size: 0.8rem; color: var(--md-sys-color-outline);">${u.email}</div>
          </td>
          <td>
            <div style="font-family: monospace; font-weight: bold;">${u.account_number}</div>
            <div style="font-size: 0.8rem; color: var(--md-sys-color-outline);">${u.account_type}</div>
          </td>
          <td style="font-weight: 500; color: var(--md-sys-color-primary);">₹${parseFloat(u.balance).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td><span class="badge ${isDeactivated ? 'badge-danger' : 'badge-success'}">${u.status}</span></td>
          <td style="text-align: right;">
            <div class="control-actions" style="justify-content: flex-end;">
              <!-- Toggle activation status button -->
              <button class="btn-icon ${isDeactivated ? 'btn-icon-success' : 'btn-icon-danger'}" title="${isDeactivated ? 'Activate' : 'Deactivate'}" data-action="toggle-status" data-id="${u.id}" data-status="${u.status}">
                <i class="fas ${isDeactivated ? 'fa-user-check' : 'fa-user-slash'}"></i>
              </button>
              
              <!-- Edit details button -->
              <button class="btn-icon btn-icon-edit" title="Edit Profile" data-action="edit" data-id="${u.id}">
                <i class="fas fa-edit"></i>
              </button>

              <!-- Delete user button -->
              <button class="btn-icon btn-icon-danger" title="Delete User" data-action="delete" data-id="${u.id}" data-name="${u.full_name}">
                <i class="fas fa-trash-alt"></i>
              </button>
            </div>
          </td>
        `;

        // Bind custom row actions
        tr.addEventListener('click', async (e) => {
          const btn = e.target.closest('button');
          if (!btn) return;

          const action = btn.dataset.action;
          const id = btn.dataset.id;

          if (action === 'toggle-status') {
            const currentStatus = btn.dataset.status;
            const nextStatus = currentStatus === 'Active' ? 'Deactivated' : 'Active';
            
            const putRes = await window.API.request(`/admin/users/${id}`, {
              method: 'PUT',
              body: { status: nextStatus }
            });
            if (putRes.success) {
              window.API.showToast('Account status updated.', 'success');
              await loadCustomers(searchInput.value.trim());
            } else {
              window.API.showToast('Failed to change status.', 'error');
            }
          }

          if (action === 'edit') {
            // Populate Modal inputs with customer details
            document.getElementById('edit-userid').value = u.id;
            document.getElementById('edit-fullname').value = u.full_name || '';
            document.getElementById('edit-phone').value = u.phone || '';
            document.getElementById('edit-address').value = u.address || '';
            document.getElementById('edit-type').value = u.account_type || 'Savings';
            document.getElementById('edit-status').value = u.status || 'Active';
            
            editModal.style.display = 'flex';
          }

          if (action === 'delete') {
            const customerName = btn.dataset.name;
            const confirmDelete = confirm(`WARNING: Are you absolutely sure you want to permanently delete user "${customerName}"?\nThis action cannot be undone.`);
            if (confirmDelete) {
              const deleteRes = await window.API.request(`/admin/users/${id}`, {
                method: 'DELETE'
              });
              if (deleteRes.success) {
                window.API.showToast('Customer account deleted.', 'success');
                await loadCustomers(searchInput.value.trim());
              } else {
                window.API.showToast(deleteRes.message || 'Failed to delete customer.', 'error');
              }
            }
          }
        });

        tbody.appendChild(tr);
      });
    }
  }

  // ==========================================
  // VIEW: Global System Transaction Ledger (Audits)
  // ==========================================
  if (path.includes('/admin/transactions.html')) {
    const txSearchInput = document.getElementById('tx-search-input');
    const txSearchBtn = document.getElementById('tx-search-btn');
    const txClearBtn = document.getElementById('tx-clear-btn');
    const txTbody = document.getElementById('admin-tx-tbody');

    const loadAuditLog = async (query = '') => {
      if (txTbody) {
        txTbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--md-sys-color-outline); padding: 2rem;"><i class="fas fa-spinner fa-spin"></i> Filtering audit log...</td></tr>`;
      }

      const endpoint = query ? `/admin/transactions?search=${encodeURIComponent(query)}` : '/admin/transactions';
      const res = await window.API.request(endpoint);

      if (res.success) {
        renderAuditRows(res.transactions);
      } else {
        window.API.showToast(res.message || 'Error loading transaction log.', 'error');
      }
    };

    // Load transactions list on start
    await loadAuditLog();

    // Bind Search events
    if (txSearchBtn && txSearchInput) {
      txSearchBtn.addEventListener('click', () => {
        loadAuditLog(txSearchInput.value.trim());
      });
      txSearchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') loadAuditLog(txSearchInput.value.trim());
      });
    }

    if (txClearBtn && txSearchInput) {
      txClearBtn.addEventListener('click', () => {
        txSearchInput.value = '';
        loadAuditLog();
      });
    }

    // Modal Receipt close bindings
    const txModal = document.getElementById('admin-tx-modal');
    const txModalClose = document.getElementById('tx-modal-close');
    if (txModalClose) {
      txModalClose.addEventListener('click', () => {
        txModal.style.display = 'none';
      });
    }

    window.addEventListener('click', (e) => {
      if (e.target === txModal) {
        txModal.style.display = 'none';
      }
    });

    // Populate rows
    function renderAuditRows(transactions) {
      if (!txTbody) return;
      if (transactions.length === 0) {
        txTbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--md-sys-color-outline); padding: 2rem;">No matching global transaction logs.</td></tr>`;
        return;
      }

      txTbody.innerHTML = '';
      transactions.forEach(t => {
        const tr = document.createElement('tr');
        tr.style.cursor = 'pointer';
        tr.innerHTML = `
          <td>
            <div style="font-weight: 500;">${new Date(t.created_at).toLocaleDateString()}</div>
            <div style="font-size: 0.75rem; color: var(--md-sys-color-outline);">${new Date(t.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          </td>
          <td><span style="font-family: monospace; font-weight: bold; color: var(--admin-sys-primary);">#TX-${t.id.toString().padStart(6, '0')}</span></td>
          <td>
            <div style="font-weight: 500;">${t.sender_name || 'N/A'}</div>
            <div style="font-size: 0.8rem; color: var(--md-sys-color-outline); font-family: monospace;">${t.sender_account || 'System'}</div>
          </td>
          <td>
            <div style="font-weight: 500;">${t.receiver_name || 'N/A'}</div>
            <div style="font-size: 0.8rem; color: var(--md-sys-color-outline); font-family: monospace;">${t.receiver_account || 'System'}</div>
          </td>
          <td style="font-weight: bold; color: var(--admin-sys-primary);">₹${parseFloat(t.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td><span class="badge badge-success">${t.status}</span></td>
        `;

        tr.addEventListener('click', () => {
          showAdminTxModal(t);
        });

        txTbody.appendChild(tr);
      });
    }

    function showAdminTxModal(tx) {
      const modal = document.getElementById('admin-tx-modal');
      const details = document.getElementById('admin-tx-details');
      if (!modal || !details) return;

      details.innerHTML = `
        <div style="text-align: center; margin-bottom: 1.5rem;">
          <i class="fas fa-file-invoice-dollar" style="font-size: 2.5rem; color: var(--admin-sys-primary); margin-bottom: 0.5rem;"></i>
          <h2 style="font-size: 1.75rem; font-weight: 700; margin: 0; color: var(--admin-sys-primary);">₹${parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}</h2>
          <p style="font-size: 0.85rem; color: var(--md-sys-color-outline);">Global transaction ledger audit</p>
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
          <span class="modal-field-label">Sender Name</span>
          <span class="modal-field-value">${tx.sender_name || 'N/A'}</span>
        </div>
        <div class="modal-field">
          <span class="modal-field-label">Sender Account</span>
          <span class="modal-field-value" style="font-family: monospace;">${tx.sender_account || 'System'}</span>
        </div>
        <div class="modal-field">
          <span class="modal-field-label">Receiver Name</span>
          <span class="modal-field-value">${tx.receiver_name || 'N/A'}</span>
        </div>
        <div class="modal-field">
          <span class="modal-field-label">Receiver Account</span>
          <span class="modal-field-value" style="font-family: monospace;">${tx.receiver_account || 'System'}</span>
        </div>
        <div class="modal-field">
          <span class="modal-field-label">Status</span>
          <span class="modal-field-value badge badge-success">${tx.status}</span>
        </div>
        <div class="modal-field">
          <span class="modal-field-label">Transfer Description</span>
          <span class="modal-field-value">${tx.note || 'No notes provided'}</span>
        </div>
      `;

      modal.style.display = 'flex';
    }
  }
});

// Render the administration volume history chart
function renderAdminVolumeChart(history) {
  const ctx = document.getElementById('admin-volume-chart');
  if (!ctx) return;

  let labels = [];
  let counts = [];
  let volumes = [];

  if (history && history.length > 0) {
    history.forEach(item => {
      // Date formatting e.g. "July 19"
      const dateStr = new Date(item.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      labels.push(dateStr);
      counts.push(parseInt(item.count));
      volumes.push(parseFloat(item.volume));
    });
  } else {
    // Mock placeholders if database is empty
    labels = ['July 15', 'July 16', 'July 17', 'July 18', 'July 19'];
    volumes = [5000, 12000, 8000, 15000, 22000];
  }

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Total Capital Moved (₹)',
          data: volumes,
          backgroundColor: 'rgba(125, 82, 96, 0.65)',
          borderColor: '#7D5260',
          borderWidth: 2,
          borderRadius: 8,
          yAxisID: 'y'
        }
      ]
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
          type: 'linear',
          position: 'left',
          grid: {
            color: 'rgba(28, 27, 31, 0.05)'
          },
          ticks: {
            font: { family: 'Roboto' }
          }
        },
        x: {
          grid: { display: false },
          ticks: { font: { family: 'Roboto' } }
        }
      }
    }
  });
}
