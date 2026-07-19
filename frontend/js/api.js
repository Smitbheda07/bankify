// Centralized API configuration and helper utilities for bankify

const API_BASE_URL = '/api';

// Create a globally accessible API object
window.API = {
  // Check if token exists in localStorage
  getToken: () => {
    return localStorage.getItem('bankify_token');
  },
  
  // Save token
  setToken: (token) => {
    localStorage.setItem('bankify_token', token);
  },

  // Save user info
  setUser: (user) => {
    localStorage.setItem('bankify_user', JSON.stringify(user));
  },

  // Get user info
  getUser: () => {
    try {
      return JSON.parse(localStorage.getItem('bankify_user'));
    } catch {
      return null;
    }
  },

  // Log out (clear state and redirect)
  logout: () => {
    const isAdminMode = window.location.pathname.includes('/admin/');
    localStorage.removeItem('bankify_token');
    localStorage.removeItem('bankify_user');
    
    if (isAdminMode) {
      window.location.href = '/admin/login.html';
    } else {
      window.location.href = '/login.html';
    }
  },

  // Toast Notification System
  showToast: (message, type = 'info') => {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = 'info-circle';
    if (type === 'success') icon = 'check-circle';
    if (type === 'error') icon = 'exclamation-circle';
    if (type === 'warning') icon = 'exclamation-triangle';

    toast.innerHTML = `
      <i class="fas fa-${icon}"></i>
      <span>${message}</span>
    `;

    container.appendChild(toast);

    // Fade out and remove
    setTimeout(() => {
      toast.classList.add('fade-out');
      toast.addEventListener('animationend', () => {
        toast.remove();
      });
    }, 3500);
  },

  // Loader Controls
  showLoader: () => {
    let loader = document.getElementById('loader-overlay');
    if (!loader) {
      loader = document.createElement('div');
      loader.id = 'loader-overlay';
      loader.className = 'loader-overlay';
      loader.innerHTML = `
        <div class="spinner"></div>
        <p style="margin-top: 10px; font-weight: 500; color: #6750A4;">Processing request...</p>
      `;
      document.body.appendChild(loader);
    }
    loader.style.display = 'flex';
  },

  hideLoader: () => {
    const loader = document.getElementById('loader-overlay');
    if (loader) {
      loader.style.display = 'none';
    }
  },

  // Standard API Request Wrapper using Fetch
  request: async (endpoint, options = {}) => {
    window.API.showLoader();

    const url = `${API_BASE_URL}${endpoint}`;
    
    // Set headers
    const headers = options.headers || {};
    
    // Set JSON payload headers if applicable
    if (options.body && !(options.body instanceof FormData) && typeof options.body === 'object') {
      options.body = JSON.stringify(options.body);
      headers['Content-Type'] = 'application/json';
    }

    // Attach JWT if available
    const token = window.API.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    options.headers = headers;

    try {
      const response = await fetch(url, options);
      const data = await response.json();

      window.API.hideLoader();

      if (!response.ok) {
        // Intercept session expiration
        if (response.status === 401) {
          window.API.showToast('Session expired. Please log in again.', 'error');
          setTimeout(() => {
            window.API.logout();
          }, 1500);
          return { success: false, status: 401, message: data.message || 'Unauthorized' };
        }
        return { success: false, status: response.status, message: data.message || 'Request failed' };
      }

      return data;
    } catch (error) {
      window.API.hideLoader();
      console.error('Fetch error:', error);
      window.API.showToast('Unable to connect to the banking network.', 'error');
      return { success: false, message: 'Connection error. Please try again.' };
    }
  }
};

// Auto-run when DOM is fully loaded to setup premium UI interactions
document.addEventListener('DOMContentLoaded', () => {
  // Load FontAwesome icons dynamic injection if not present
  if (!document.querySelector('link[href*="font-awesome"]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css';
    document.head.appendChild(link);
  }

  // Mobile Sidebar close button dynamic injection
  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    if (!document.getElementById('sidebar-close')) {
      const closeBtn = document.createElement('button');
      closeBtn.id = 'sidebar-close';
      closeBtn.className = 'sidebar-close-btn';
      closeBtn.innerHTML = '<i class="fas fa-times"></i>';
      sidebar.appendChild(closeBtn);
      
      closeBtn.addEventListener('click', () => {
        sidebar.classList.remove('open');
      });
    }
  }

  // Material Design Ripple Effect on click
  document.body.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn');
    if (!btn) return;

    // Create ripple element
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    
    // Calculate size and coordinates
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    ripple.style.width = ripple.style.height = `${size}px`;
    
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    
    // Remove old ripples
    const oldRipple = btn.querySelector('.ripple');
    if (oldRipple) oldRipple.remove();

    btn.appendChild(ripple);
    
    // Cleanup
    ripple.addEventListener('animationend', () => {
      ripple.remove();
    });
  });
});
