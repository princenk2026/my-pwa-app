/* ==========================================================================
   LOGISTICS CUSTOMER MANAGER - APPLICATION CORE ENGINE
   ========================================================================== */

const App = {
  activeTab: 'tab-dashboard',
  charts: {},

  init() {
    this.setupTheme();
    
    // Auth Session Gatekeeper Check
    const session = StorageManager.getCurrentSession();
    if (!session) {
      this.showLoginScreen();
      return;
    }

    this.hideLoginScreen();
    this.setupNavigation();
    this.setupModalClosers();
    this.setupGlobalSearch();
    
    // Display header session metadata
    const nameEl = document.querySelector('.user-name');
    const roleEl = document.querySelector('.user-role');
    if (nameEl) nameEl.innerText = session.fullName;
    if (roleEl) roleEl.innerText = session.role;
    
    // Apply granular user permission visibility guards
    this.applyUIGuards();

    // Initialize Dashboard
    DashboardModule.init();

    // Setup other modules
    if (window.QuotesModule) QuotesModule.init();
    if (window.CustomersModule) CustomersModule.renderList();
    if (window.FollowupsModule) FollowupsModule.render();

    // Setup active notifications alert count
    this.updateNotificationBadgeCount();
  },

  // Switch tabs
  switchTab(tabId) {
    // Permission guard in tab switching
    const session = StorageManager.getCurrentSession();
    if (tabId === 'tab-users' && (!session || !session.permissions.includes('admin_access'))) {
      this.toast('Access Denied', 'Administrative privileges required to access User Directory.', 'danger');
      return;
    }

    const pages = document.querySelectorAll('.page-container');
    pages.forEach(p => p.classList.add('page-hidden'));

    const activePage = document.getElementById(tabId);
    if (activePage) {
      activePage.classList.remove('page-hidden');
    }

    // Update navigation styles
    const navItems = document.querySelectorAll('.nav-menu .nav-item');
    navItems.forEach(item => {
      item.classList.remove('active');
      const link = item.querySelector('a');
      if (link && link.getAttribute('onclick')?.includes(tabId)) {
        item.classList.add('active');
      }
    });

    this.activeTab = tabId;

    // Trigger tab specific refreshes
    if (tabId === 'tab-dashboard') {
      DashboardModule.init();
    } else if (tabId === 'tab-customers') {
      CustomersModule.renderList();
    } else if (tabId === 'tab-followups') {
      FollowupsModule.render();
    } else if (tabId === 'tab-users') {
      if (window.UsersModule) UsersModule.renderList();
    } else if (tabId === 'tab-quotes') {
      QuotesModule.renderList();
      // Setup customer dropdowns in quotes estimator
      const select = document.getElementById('calc-cust-select');
      if (select) {
        const customers = StorageManager.getCustomers();
        select.innerHTML = '<option value="" disabled selected>Select Cargo Owner</option>';
        customers.forEach(c => {
          select.innerHTML += `<option value="${c.id}">${c.companyName}</option>`;
        });
      }
    }
  },

  setupNavigation() {
    // Already navigated via onclick handlers in inline HTML for extreme reliability.
  },

  // Modal Dialog Control Panel
  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('active');
    }
  },

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('active');
    }
  },

  setupModalClosers() {
    // Click outside overlay to close modal
    const overlays = document.querySelectorAll('.modal-overlay');
    overlays.forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          overlay.classList.remove('active');
        }
      });
    });
  },

  // Theme Management
  setupTheme() {
    const settings = StorageManager.getSettings();
    document.documentElement.setAttribute('data-theme', settings.theme);
    this.updateThemeToggleUI(settings.theme);
  },

  toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    StorageManager.saveSettings({ theme: next });
    this.updateThemeToggleUI(next);
    
    // Regenerate charts to match color themes
    if (this.activeTab === 'tab-dashboard') {
      DashboardModule.renderCharts();
    }
    
    this.toast('Theme Switched', `Interface set to ${next} mode.`, 'info');
  },

  updateThemeToggleUI(theme) {
    const icon = document.getElementById('theme-toggle-icon');
    const text = document.getElementById('theme-toggle-text');
    if (!icon || !text) return;

    if (theme === 'dark') {
      icon.className = 'fas fa-sun';
      text.innerText = 'Light Mode';
    } else {
      icon.className = 'fas fa-moon';
      text.innerText = 'Dark Mode';
    }
  },

  // Global Toast Notification System
  toast(title, msg, type = 'success') {
    const container = document.getElementById('toast-wrapper');
    if (!container) return;

    const id = 'toast-' + Date.now();
    
    let icon = 'fa-check-circle';
    if (type === 'danger') icon = 'fa-exclamation-circle';
    else if (type === 'warning') icon = 'fa-exclamation-triangle';
    else if (type === 'info') icon = 'fa-info-circle';

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.id = id;
    toast.innerHTML = `
      <div class="toast-icon"><i class="fas ${icon}"></i></div>
      <div class="toast-body">
        <div class="toast-title">${title}</div>
        <div class="toast-msg">${msg}</div>
      </div>
      <button class="toast-close" onclick="this.parentElement.remove()"><i class="fas fa-times"></i></button>
    `;

    container.appendChild(toast);

    // Auto-remove after 4 seconds
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        el.style.animation = 'slideInRight var(--transition-fast) reverse forwards';
        setTimeout(() => el.remove(), 200);
      }
    }, 4000);
  },

  // Global Header Search box - filters list in active tab
  setupGlobalSearch() {
    const search = document.getElementById('global-search-input');
    if (!search) return;

    search.addEventListener('input', (e) => {
      const val = e.target.value.trim().toLowerCase();
      if (this.activeTab === 'tab-customers') {
        const custSearch = document.getElementById('cust-search');
        if (custSearch) {
          custSearch.value = val;
          CustomersModule.renderList();
        }
      } else if (this.activeTab === 'tab-quotes') {
        // Quick local filter
        QuotesModule.renderList();
      } else if (this.activeTab === 'tab-followups') {
        // Focus search on schedule notes
        FollowupsModule.renderList();
      }
    });
  },

  updateNotificationBadgeCount() {
    const badge = document.getElementById('alert-badge');
    if (!badge) return;

    const followups = StorageManager.getFollowups();
    const todayStr = new Date().toISOString().split('T')[0];
    
    // Overdue or due today
    const count = followups.filter(f => f.status === 'Pending' && f.date <= todayStr).length;
    
    if (count > 0) {
      badge.style.display = 'flex';
      badge.innerText = count;
    } else {
      badge.style.display = 'none';
    }
  },

  // Clear local storage and preload clean seed data (demo)
  factoryReset() {
    if (confirm('Warning: This will wipe out all customizations and reset back to the default logistics seed database. Proceed?')) {
      StorageManager.resetDatabase();
      // Reset active session and reload
      StorageManager.setSession(null);
      location.reload();
    }
  },

  // --- AUTH AND ACCESS CONTROL HANDLERS ---
  showLoginScreen() {
    const aside = document.querySelector('aside.sidebar');
    const wrapper = document.querySelector('.main-wrapper');
    if (aside) aside.style.display = 'none';
    if (wrapper) wrapper.style.display = 'none';

    // Show full-page login gate
    let overlay = document.getElementById('login-screen-overlay');
    if (overlay) overlay.style.display = 'flex';
  },

  hideLoginScreen() {
    const aside = document.querySelector('aside.sidebar');
    const wrapper = document.querySelector('.main-wrapper');
    if (aside) aside.style.display = 'flex';
    if (wrapper) wrapper.style.display = 'flex';

    // Hide full-page login gate
    let overlay = document.getElementById('login-screen-overlay');
    if (overlay) overlay.style.display = 'none';
  },

  login() {
    const userEl = document.getElementById('login-username');
    const passEl = document.getElementById('login-password');
    if (!userEl || !passEl) return;

    const username = userEl.value.trim();
    const password = passEl.value.trim();

    if (!username || !password) {
      this.toast('Input Error', 'Please complete both fields.', 'warning');
      return;
    }

    const result = StorageManager.validateCredentials(username, password);
    if (result.success) {
      StorageManager.setSession(result.user);
      
      // Clear inputs
      userEl.value = '';
      passEl.value = '';

      this.init();
      this.switchTab('tab-dashboard');
      this.toast('Welcome Back', `Logged in as ${result.user.fullName}`, 'success');
    } else {
      this.toast('Login Failure', result.message, 'danger');
    }
  },

  logout() {
    StorageManager.setSession(null);
    location.reload();
  },

  applyUIGuards() {
    const user = StorageManager.getCurrentSession();
    if (!user) return;

    // 1. Sidebar administrative tab visibility guard
    const navUsers = document.getElementById('nav-users');
    if (navUsers) {
      navUsers.style.display = user.permissions.includes('admin_access') ? 'block' : 'none';
    }

    // 2. Clients write permission guards
    const hasClientsWrite = user.permissions.includes('clients_write');
    const clientBtns = ['btn-dash-new-cust', 'btn-cust-new', 'btn-cust-import', 'btn-cust-save-action'];
    clientBtns.forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.style.display = hasClientsWrite ? 'inline-flex' : 'none';
    });

    // 3. Quotes write permission guards
    const hasQuotesWrite = user.permissions.includes('quotes_write');
    const quoteBtns = ['btn-calc-save', 'btn-prof-calc'];
    quoteBtns.forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.style.display = hasQuotesWrite ? 'inline-flex' : 'none';
    });

    // 4. Follow-ups write permission guards
    const hasFollowupsWrite = user.permissions.includes('followups_write');
    const followBtns = ['btn-dash-new-follow', 'btn-follow-new', 'btn-prof-follow', 'btn-follow-save-action'];
    followBtns.forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.style.display = hasFollowupsWrite ? 'inline-flex' : 'none';
    });
    
    // Hide file selector trigger input entirely if no client write permission
    const fileSelector = document.getElementById('cust-import-file');
    if (fileSelector) {
      fileSelector.style.pointerEvents = hasClientsWrite ? 'auto' : 'none';
    }
  }
};

/* ==========================================================================
   DASHBOARD MODULE
   ========================================================================== */
const DashboardModule = {
  init() {
    this.renderKPIs();
    this.renderTradeLanesHeatList();
    this.renderCharts();
    App.updateNotificationBadgeCount();
  },

  renderKPIs() {
    const customers = StorageManager.getCustomers();
    const followups = StorageManager.getFollowups();
    const quotes = StorageManager.getQuotes();

    // 1. Total Customers
    document.getElementById('kpi-total-cust').innerText = customers.length;

    // 2. Urgent scheduled followups (overdue + today)
    const todayStr = new Date().toISOString().split('T')[0];
    const urgentCount = followups.filter(f => f.status === 'Pending' && f.date <= todayStr).length;
    document.getElementById('kpi-urgent-tasks').innerText = urgentCount;

    // 3. Active Quotation inquiries
    const activeQuotes = quotes.filter(q => q.status === 'Sent' || q.status === 'Pending').length;
    document.getElementById('kpi-active-quotes').innerText = activeQuotes;

    // 4. Monthly cargo volume summary (Aggregated from customers)
    let totalOceanTeus = 0;
    let totalAirTons = 0;

    customers.forEach(c => {
      const vol = c.estMonthlyVolume || '';
      if (c.preferredMode.includes('Ocean FCL')) {
        const matches = vol.match(/\d+/);
        if (matches) totalOceanTeus += parseInt(matches[0]);
      } else if (c.preferredMode === 'Air') {
        const matches = vol.match(/[\d.]+/);
        if (matches) totalAirTons += parseFloat(matches[0]);
      }
    });

    document.getElementById('kpi-cargo-volume').innerText = `${totalOceanTeus} TEU / ${Math.round(totalAirTons)}t`;
  },

  renderTradeLanesHeatList() {
    const list = document.getElementById('dash-trade-lanes-list');
    if (!list) return;

    const customers = StorageManager.getCustomers();
    const lanesMap = {};

    customers.forEach(c => {
      if (c.tradeLanes) {
        c.tradeLanes.forEach(lane => {
          lanesMap[lane] = (lanesMap[lane] || 0) + 1;
        });
      }
    });

    // Sort trade lanes by frequency
    const sortedLanes = Object.entries(lanesMap).sort((a, b) => b[1] - a[1]);

    list.innerHTML = '';
    if (sortedLanes.length === 0) {
      list.innerHTML = `<p style="color: var(--text-muted); padding: 10px; font-size: 0.85rem">No lanes defined.</p>`;
      return;
    }

    sortedLanes.slice(0, 4).forEach(([lane, frequency]) => {
      const parts = lane.split('→');
      const origin = parts[0]?.trim() || 'Origin';
      const dest = parts[1]?.trim() || 'Dest';

      const div = document.createElement('div');
      div.className = 'trade-lane-item';
      div.innerHTML = `
        <div class="lane-route">
          <span class="lane-port">${origin}</span>
          <i class="fas fa-ship lane-arrow"></i>
          <span class="lane-port">${dest}</span>
        </div>
        <div class="lane-volume">
          <span class="volume-number">${frequency} Client${frequency > 1 ? 's' : ''}</span>
          <span class="volume-label">Preferred Trade Lane</span>
        </div>
      `;
      list.appendChild(div);
    });
  },

  // Dynamic Chart rendering utilizing CDN Chart.js
  renderCharts() {
    const customers = StorageManager.getCustomers();
    const quotes = StorageManager.getQuotes();

    const isDark = (document.documentElement.getAttribute('data-theme') || 'dark') === 'dark';
    const textColor = isDark ? '#94a3b8' : '#475569';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(99,102,241,0.06)';

    // --- CHART 1: Preferred Mode of Transport (Doughnut Chart) ---
    const modes = { 'Ocean FCL': 0, 'Ocean LCL': 0, 'Air': 0, 'Road': 0, 'Rail': 0 };
    customers.forEach(c => {
      if (modes[c.preferredMode] !== undefined) {
        modes[c.preferredMode]++;
      }
    });

    const ctxMode = document.getElementById('chart-modes')?.getContext('2d');
    if (ctxMode) {
      if (App.charts.modesChart) App.charts.modesChart.destroy();
      
      App.charts.modesChart = new Chart(ctxMode, {
        type: 'doughnut',
        data: {
          labels: Object.keys(modes),
          datasets: [{
            data: Object.values(modes),
            backgroundColor: ['#3b82f6', '#0ea5e9', '#a855f7', '#14b8a6', '#f97316'],
            borderWidth: 1,
            borderColor: isDark ? '#161c31' : '#fff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'right',
              labels: {
                color: textColor,
                font: { family: 'Inter', size: 11 }
              }
            }
          },
          cutout: '70%'
        }
      });
    }

    // --- CHART 2: Freight Inquiry & Sales Pipeline Trend (Bar Chart) ---
    const last5Days = [];
    const quotesCount = [];
    const salesVolume = [];

    for (let i = 4; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      
      // Label formatting
      last5Days.push(d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'}));
      
      // Calculate inquiries count on that day
      const dayQuotes = quotes.filter(q => q.createdDate === dateStr);
      quotesCount.push(dayQuotes.length);
      
      // Calculate sales value aggregate on that day
      const daySales = dayQuotes.reduce((acc, q) => acc + q.totalQuotePrice, 0);
      salesVolume.push(daySales);
    }

    const ctxTrend = document.getElementById('chart-inquiries')?.getContext('2d');
    if (ctxTrend) {
      if (App.charts.trendChart) App.charts.trendChart.destroy();

      App.charts.trendChart = new Chart(ctxTrend, {
        type: 'bar',
        data: {
          labels: last5Days,
          datasets: [
            {
              label: 'Inquiries Count',
              data: quotesCount,
              backgroundColor: 'rgba(99, 102, 241, 0.85)',
              borderColor: '#6366f1',
              borderWidth: 1,
              borderRadius: 4,
              yAxisID: 'y'
            },
            {
              label: 'Freight Value ($)',
              data: salesVolume,
              type: 'line',
              borderColor: '#0ea5e9',
              backgroundColor: 'rgba(14, 165, 233, 0.15)',
              borderWidth: 2,
              fill: true,
              tension: 0.3,
              yAxisID: 'y1'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              labels: { color: textColor }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: textColor }
            },
            y: {
              type: 'linear',
              display: true,
              position: 'left',
              grid: { color: gridColor },
              ticks: { color: textColor, stepSize: 1 }
            },
            y1: {
              type: 'linear',
              display: true,
              position: 'right',
              grid: { drawOnChartArea: false },
              ticks: {
                color: textColor,
                callback: (value) => '$' + value.toLocaleString()
              }
            }
          }
        }
      });
    }
  }
};

// Start application when DOM Content is fully loaded
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

// Bind modules to window for visibility
window.App = App;
window.DashboardModule = DashboardModule;
