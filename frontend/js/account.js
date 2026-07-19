// Controller logic for My Account Details page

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

  // 4. Fetch and display full account info
  const res = await window.API.request('/account');
  if (res.success) {
    const acc = res.account;

    // Formatting Helpers
    const formattedBalance = `₹${acc.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
    const formattedAccNum = acc.account_number.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
    const formattedDate = new Date(acc.opening_date).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    // Populate DOM Elements
    document.getElementById('acc-num-display').innerText = formattedAccNum;
    document.getElementById('acc-holder-display').innerText = acc.account_holder;
    document.getElementById('acc-balance-display').innerText = formattedBalance;

    // Info Grid
    document.getElementById('val-fullname').innerText = acc.account_holder;
    document.getElementById('val-accnum').innerText = acc.account_number;
    document.getElementById('val-type').innerText = `${acc.account_type} Account`;
    document.getElementById('val-opendate').innerText = formattedDate;

    // Generate Account QR Code
    const qrContainer = document.getElementById('account-qr-code');
    if (qrContainer) {
      qrContainer.innerHTML = ''; // Clear previous QR Code if any
      const qrData = JSON.stringify({
        account_number: acc.account_number,
        name: acc.account_holder
      });
      new QRCode(qrContainer, {
        text: qrData,
        width: 180,
        height: 180,
        colorDark: "#1C1B1F",
        colorLight: "#FFFFFF",
        correctLevel: QRCode.CorrectLevel.H
      });
      document.getElementById('account-qr-label').innerText = `${acc.account_holder} (${formattedAccNum})`;
    }
  } else {
    window.API.showToast(res.message || 'Error fetching account summary.', 'error');
  }
});
