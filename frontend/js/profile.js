// Controller logic for Profile Settings page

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

  // 4. Fetch User Details & Render
  const loadProfile = async () => {
    const res = await window.API.request('/user/profile');
    if (res.success) {
      const user = res.user;

      // Update Form Inputs
      document.getElementById('fullname').value = user.full_name || '';
      document.getElementById('phone').value = user.phone || '';
      document.getElementById('address').value = user.address || '';

      // Update Card Visuals
      document.getElementById('display-fullname').innerText = user.full_name;
      document.getElementById('display-email').innerText = user.email;
      document.getElementById('display-accnum').innerText = user.account_number.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
      
      const formattedDate = new Date(user.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
      document.getElementById('display-joined').innerText = formattedDate;

      // Update Avatar Initials
      const initials = user.full_name
        .split(' ')
        .map(n => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
      document.getElementById('avatar-initials').innerText = initials || 'U';

      // Update window.API state cache
      window.API.setUser(user);
    } else {
      window.API.showToast(res.message || 'Error loading profile details.', 'error');
    }
  };

  await loadProfile();

  // 5. Submit Changes Handler
  const form = document.getElementById('profile-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const fullname = document.getElementById('fullname').value.trim();
      const phone = document.getElementById('phone').value.trim();
      const address = document.getElementById('address').value.trim();
      const password = document.getElementById('password').value;

      if (!fullname) {
        window.API.showToast('Full name is required.', 'warning');
        return;
      }

      // API Payload
      const body = {
        full_name: fullname,
        phone,
        address
      };

      if (password && password.trim() !== '') {
        if (password.length < 6) {
          window.API.showToast('New password must be at least 6 characters.', 'warning');
          return;
        }
        body.password = password;
      }

      const res = await window.API.request('/user/profile', {
        method: 'PUT',
        body: body
      });

      if (res.success) {
        window.API.showToast('Profile updated successfully!', 'success');
        
        // Reload details (Avatar initials, name chips, etc.)
        await loadProfile();
        
        // Clear password input
        document.getElementById('password').value = '';
      } else {
        window.API.showToast(res.message || 'Error saving details.', 'error');
      }
    });
  }
});
