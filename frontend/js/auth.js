// Authentication handler logic for customer registration and login

document.addEventListener('DOMContentLoaded', () => {
  // 1. Redirect if already authenticated
  const currentToken = window.API.getToken();
  const user = window.API.getUser();
  
  if (currentToken && user && !window.location.pathname.includes('/admin/')) {
    // If user is already logged in, redirect them to dashboard
    window.location.href = '/dashboard.html';
    return;
  }

  // 2. Handle Login Form Submit
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;

      if (!email || !password) {
        window.API.showToast('Please fill in all fields.', 'warning');
        return;
      }

      const res = await window.API.request('/auth/login', {
        method: 'POST',
        body: { email, password }
      });

      if (res.success) {
        window.API.setToken(res.token);
        window.API.setUser(res.user);
        window.API.showToast('Login successful! Welcome back.', 'success');
        
        // Wait a brief moment for toast, then redirect
        setTimeout(() => {
          window.location.href = '/dashboard.html';
        }, 1200);
      } else {
        window.API.showToast(res.message || 'Login failed. Please check credentials.', 'error');
      }
    });
  }

  // 3. Handle Registration Form Submit
  const registerForm = document.getElementById('register-form');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const full_name = document.getElementById('full_name').value.trim();
      const email = document.getElementById('email').value.trim();
      const phone = document.getElementById('phone').value.trim();
      const account_type = document.getElementById('account_type').value;
      const password = document.getElementById('password').value;

      if (!full_name || !email || !phone || !password) {
        window.API.showToast('Please fill in all required fields.', 'warning');
        return;
      }

      if (password.length < 6) {
        window.API.showToast('Password must be at least 6 characters long.', 'warning');
        return;
      }

      const res = await window.API.request('/auth/register', {
        method: 'POST',
        body: {
          full_name,
          email,
          phone,
          account_type,
          password
        }
      });

      if (res.success) {
        window.API.setToken(res.token);
        window.API.setUser(res.user);
        window.API.showToast('Demo account generated successfully!', 'success');
        
        setTimeout(() => {
          window.location.href = '/dashboard.html';
        }, 1500);
      } else {
        window.API.showToast(res.message || 'Registration failed.', 'error');
      }
    });
  }
});
