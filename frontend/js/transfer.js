// Controller logic for Transfer Money page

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

  // 4. Fetch current balance
  let userAccountNumber = '';
  let availableBalance = 0;

  const loadSenderBalance = async () => {
    const res = await window.API.request('/account');
    if (res.success) {
      const acc = res.account;
      availableBalance = acc.balance;
      userAccountNumber = acc.account_number;

      // Populate layout fields
      document.getElementById('sender-balance-indicator').innerText = `₹${availableBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
      document.getElementById('sender-account-indicator').innerText = `Account: ${acc.account_number.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3')}`;
    }
  };

  await loadSenderBalance();

  // 5. Form Submission & Transaction Processing
  const transferForm = document.getElementById('transfer-form');
  if (transferForm) {
    transferForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const receiver_account = document.getElementById('receiver_account').value.trim();
      const amountStr = document.getElementById('amount').value.trim();
      const note = document.getElementById('note').value.trim();

      if (!receiver_account || !amountStr) {
        window.API.showToast('Please fill in recipient and amount fields.', 'warning');
        return;
      }

      const amount = parseFloat(amountStr);
      if (isNaN(amount) || amount <= 0) {
        window.API.showToast('Transfer amount must be positive.', 'warning');
        return;
      }

      // Client-side guard rails
      if (receiver_account === userAccountNumber) {
        window.API.showToast('Cannot transfer funds to your own account number.', 'warning');
        return;
      }

      if (amount > availableBalance) {
        window.API.showToast('Insufficient funds to process transaction.', 'error');
        return;
      }

      // Call API
      const response = await window.API.request('/transfer', {
        method: 'POST',
        body: { receiver_account, amount, note }
      });

      if (response.success) {
        window.API.showToast('Transfer completed successfully!', 'success');
        
        // Refresh balance display
        await loadSenderBalance();
        
        // Clear input form
        transferForm.reset();
      } else {
        window.API.showToast(response.message || 'Transaction failed.', 'error');
      }
    });
  }

  // 6. Camera QR Code Scanner Logic
  let html5QrCode = null;
  const qrScanBtn = document.getElementById('scan-qr-btn');
  const scannerModal = document.getElementById('scanner-modal');
  const scannerClose = document.getElementById('scanner-modal-close');

  const stopScanner = async () => {
    if (html5QrCode && html5QrCode.isScanning) {
      try {
        await html5QrCode.stop();
      } catch (err) {
        console.error('Stop scanner error:', err);
      }
    }
    if (scannerModal) {
      scannerModal.style.display = 'none';
    }
    html5QrCode = null;
  };

  if (qrScanBtn && scannerModal) {
    qrScanBtn.addEventListener('click', () => {
      scannerModal.style.display = 'flex';
      
      html5QrCode = new Html5Qrcode("reader");
      
      const successCallback = (decodedText) => {
        let recipientAccount = decodedText;
        try {
          const data = JSON.parse(decodedText);
          if (data.account_number) {
            recipientAccount = data.account_number;
          }
        } catch (e) {
          // Assume raw text account number if not JSON
        }
        
        document.getElementById('receiver_account').value = recipientAccount;
        window.API.showToast('Account details scanned successfully!', 'success');
        stopScanner();
      };
      
      const config = { fps: 10, qrbox: { width: 220, height: 220 } };
      
      html5QrCode.start(
        { facingMode: "environment" },
        config,
        successCallback
      ).catch(err => {
        console.error('Camera startup error:', err);
        window.API.showToast('Camera access blocked. Check permissions or SSL connection.', 'error');
        scannerModal.style.display = 'none';
      });
    });
  }

  if (scannerClose) {
    scannerClose.addEventListener('click', stopScanner);
  }

  // Close scanner on backdrop click
  window.addEventListener('click', (e) => {
    if (e.target === scannerModal) {
      stopScanner();
    }
  });
});
