/* ==========================================================================
   PRINCE'S CRM - USER ADMINISTRATION MODULE
   ========================================================================== */

const UsersModule = {
  renderList() {
    const listContainer = document.getElementById('users-table-body');
    if (!listContainer) return;

    const users = StorageManager.getUsers();
    listContainer.innerHTML = '';

    users.forEach(u => {
      // Setup role badges
      let roleBadge = 'badge-inactive';
      if (u.role === 'Admin') roleBadge = 'badge-danger';
      else if (u.role === 'Sales Coordinator') roleBadge = 'badge-lead';
      else if (u.role === 'Agent') roleBadge = 'badge-warning';

      // Setup status badges
      const statusBadge = u.status === 'Active' ? 'badge-active' : 'badge-inactive';

      // Format permissions list into human readable tags
      const formattedPermissions = u.permissions.map(p => {
        let name = p;
        if (p === 'clients_read') name = 'View Clients';
        else if (p === 'clients_write') name = 'Add/Edit Clients';
        else if (p === 'quotes_read') name = 'View Quotes';
        else if (p === 'quotes_write') name = 'Create Quotes';
        else if (p === 'followups_read') name = 'View Tasks';
        else if (p === 'followups_write') name = 'Schedule Tasks';
        else if (p === 'admin_access') name = 'Admin Portal';
        
        return `<span style="font-size: 0.7rem; padding: 2px 6px; background: rgba(255,255,255,0.04); border: 1px solid var(--panel-border); border-radius: 4px; color: var(--text-secondary); margin: 2px; display: inline-block;">${name}</span>`;
      }).join(' ');

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <div style="font-weight: 600; color: var(--text-primary);">
            ${u.fullName}
          </div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">
            @${u.username}
          </div>
        </td>
        <td><span class="badge ${roleBadge}">${u.role}</span></td>
        <td><span class="badge ${statusBadge}">${u.status}</span></td>
        <td style="max-width: 300px; white-space: normal;">${formattedPermissions}</td>
        <td>
          <div class="table-actions">
            <button class="btn-icon" onclick="UsersModule.openEditModal('${u.username}')" title="Edit Credentials">
              <i class="fas fa-edit"></i>
            </button>
            ${u.username.toLowerCase() !== 'admin' ? `
              <button class="btn-icon" style="color: var(--warning)" onclick="UsersModule.toggleStatus('${u.username}')" title="Suspend/Activate User">
                <i class="fas ${u.status === 'Active' ? 'fa-user-slash' : 'fa-user-check'}"></i>
              </button>
              <button class="btn-icon" style="color: var(--danger)" onclick="UsersModule.deleteUser('${u.username}')" title="Delete User">
                <i class="fas fa-trash-alt"></i>
              </button>
            ` : ''}
          </div>
        </td>
      `;
      listContainer.appendChild(tr);
    });
  },

  openCreateModal() {
    document.getElementById('user-modal-title').innerText = 'Register System User';
    document.getElementById('user-form').reset();
    document.getElementById('user-username').readOnly = false;
    
    // Clear all permission checkboxes
    document.querySelectorAll('.perm-checkbox').forEach(cb => cb.checked = false);
    
    App.openModal('user-modal');
  },

  openEditModal(username) {
    const users = StorageManager.getUsers();
    const user = users.find(u => u.username.toLowerCase() === username.toLowerCase());
    if (!user) return;

    document.getElementById('user-modal-title').innerText = 'Edit User Credentials';
    document.getElementById('user-username').value = user.username;
    document.getElementById('user-username').readOnly = true; // Lock username
    document.getElementById('user-fullname').value = user.fullName;
    document.getElementById('user-password').value = user.password;
    document.getElementById('user-role').value = user.role;
    document.getElementById('user-status').value = user.status;

    // Check matching permissions checkboxes
    document.querySelectorAll('.perm-checkbox').forEach(cb => {
      cb.checked = user.permissions.includes(cb.value);
    });

    App.openModal('user-modal');
  },

  // Auto-fill checkboxes based on role selection shortcut
  applyRoleDefaults() {
    const role = document.getElementById('user-role').value;
    const readCbs = document.querySelectorAll('.perm-checkbox[value*="read"]');
    const writeCbs = document.querySelectorAll('.perm-checkbox[value*="write"]');
    const adminCb = document.querySelector('.perm-checkbox[value="admin_access"]');

    if (role === 'Admin') {
      document.querySelectorAll('.perm-checkbox').forEach(cb => cb.checked = true);
    } else if (role === 'Sales Coordinator') {
      readCbs.forEach(cb => cb.checked = true);
      writeCbs.forEach(cb => cb.checked = true);
      if (adminCb) adminCb.checked = false;
    } else if (role === 'Agent') {
      readCbs.forEach(cb => cb.checked = true);
      writeCbs.forEach(cb => cb.checked = false);
      if (adminCb) adminCb.checked = false;
    }
  },

  saveUser() {
    const username = document.getElementById('user-username').value.trim().toLowerCase();
    const fullName = document.getElementById('user-fullname').value.trim();
    const password = document.getElementById('user-password').value.trim();
    const role = document.getElementById('user-role').value;
    const status = document.getElementById('user-status').value;

    if (!username || !fullName || !password) {
      App.toast('Form Validation Error', 'Please complete Username, Full Name, and Password.', 'warning');
      return;
    }

    // Collect checked permissions checkboxes
    const permissions = [];
    document.querySelectorAll('.perm-checkbox:checked').forEach(cb => {
      permissions.push(cb.value);
    });

    const userRecord = {
      username,
      fullName,
      password,
      role,
      status,
      permissions
    };

    StorageManager.saveUser(userRecord);
    App.closeModal('user-modal');
    this.renderList();
    App.toast('User Saved', `Account credentials for @${username} successfully configured.`, 'success');

    // If editing currently logged-in user, refresh session details
    const activeSession = StorageManager.getCurrentSession();
    if (activeSession && activeSession.username.toLowerCase() === username) {
      StorageManager.setSession(userRecord);
      // Auto logout if the active admin suspended themselves or revoked their own access!
      if (status !== 'Active' || !permissions.includes('admin_access')) {
        App.toast('Access Revoked', 'Permissions updated. Re-authentication required.', 'warning');
        setTimeout(() => App.logout(), 1500);
      } else {
        // Sync header details
        document.querySelector('.user-name').innerText = fullName;
        document.querySelector('.user-role').innerText = role;
      }
    }
  },

  deleteUser(username) {
    if (username.toLowerCase() === 'admin') {
      App.toast('Access Denied', 'The default Root Admin cannot be deleted.', 'danger');
      return;
    }

    if (confirm(`Are you absolutely sure you want to delete the user account @${username}? This action is irreversible.`)) {
      const deleted = StorageManager.deleteUser(username);
      if (deleted) {
        this.renderList();
        App.toast('User Deleted', `Account @${username} was removed from database.`, 'danger');
      }
    }
  },

  toggleStatus(username) {
    if (username.toLowerCase() === 'admin') {
      App.toast('Access Denied', 'The default Root Admin cannot be suspended.', 'danger');
      return;
    }

    const users = StorageManager.getUsers();
    const user = users.find(u => u.username.toLowerCase() === username.toLowerCase());
    if (user) {
      user.status = user.status === 'Active' ? 'Suspended' : 'Active';
      StorageManager.saveUser(user);
      this.renderList();
      App.toast(
        user.status === 'Active' ? 'User Re-activated' : 'User Suspended', 
        `Account @${username} is now ${user.status}.`, 
        user.status === 'Active' ? 'success' : 'warning'
      );
    }
  }
};

window.UsersModule = UsersModule;
