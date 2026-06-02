/* ==========================================================================
   LOGISTICS CUSTOMER MANAGER - FOLLOW-UPS & CRM ENGINE
   ========================================================================== */

const FollowupsModule = {
  currentDate: new Date(),
  activeFilter: 'all', // all, pending, completed

  render() {
    this.renderList();
    this.renderCalendar();
  },

  // Render scheduled follow-ups list with category indicators
  renderList() {
    const listContainer = document.getElementById('followups-list');
    if (!listContainer) return;

    const followups = StorageManager.getFollowups();
    listContainer.innerHTML = '';

    // Apply main filter
    let filtered = followups;
    if (this.activeFilter === 'pending') {
      filtered = followups.filter(f => f.status === 'Pending');
    } else if (this.activeFilter === 'completed') {
      filtered = followups.filter(f => f.status === 'Completed');
    }

    if (filtered.length === 0) {
      listContainer.innerHTML = `
        <div style="text-align: center; padding: 40px; color: var(--text-muted);">
          <i class="far fa-calendar-check" style="font-size: 2rem; margin-bottom: 12px; display: block; opacity: 0.5;"></i>
          No follow-ups logged for the active category.
        </div>
      `;
      return;
    }

    // Sort by date: Overdue & Today first, then future, then completed
    filtered.sort((a, b) => {
      if (a.status === 'Completed' && b.status === 'Pending') return 1;
      if (a.status === 'Pending' && b.status === 'Completed') return -1;
      return new Date(a.date) - new Date(b.date);
    });

    const todayStr = new Date().toISOString().split('T')[0];

    filtered.forEach(f => {
      const isPending = f.status === 'Pending';
      const isOverdue = isPending && f.date < todayStr;
      const isToday = isPending && f.date === todayStr;

      let urgencyClass = 'upcoming';
      let tagText = 'Upcoming';
      if (isOverdue) {
        urgencyClass = 'overdue';
        tagText = 'Overdue';
      } else if (isToday) {
        urgencyClass = 'due-today';
        tagText = 'Due Today';
      } else if (!isPending) {
        urgencyClass = 'completed';
        tagText = 'Completed';
      }

      // Icon selector
      let icon = 'fa-phone-alt';
      if (f.type === 'Email') icon = 'fa-envelope';
      else if (f.type === 'Meeting') icon = 'fa-users';
      else if (f.type === 'Freight Quote') icon = 'fa-calculator';

      const item = document.createElement('div');
      item.className = `task-item ${urgencyClass} ${f.status === 'Completed' ? 'completed' : ''}`;
      item.innerHTML = `
        <div class="task-checkbox-wrap">
          <div class="task-checkbox ${f.status === 'Completed' ? 'checked' : ''}" onclick="FollowupsModule.toggleStatus('${f.id}')">
            ${f.status === 'Completed' ? '<i class="fas fa-check" style="font-size: 0.65rem"></i>' : ''}
          </div>
        </div>
        <div class="task-body">
          <div class="task-title">${f.title}</div>
          <div style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 6px;">
            Client: <b style="color: var(--text-primary); cursor: pointer;" onclick="CustomersModule.viewProfile('${f.customerId}')">${f.customerName}</b>
          </div>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 8px;">${f.notes}</p>
          <div class="task-meta">
            <span class="task-meta-item ${isOverdue ? 'overdue' : isToday ? 'today' : ''}">
              <i class="far fa-calendar-alt"></i>
              ${f.date} (${tagText})
            </span>
            <span class="task-meta-item">
              <i class="fas ${icon}"></i>
              ${f.type}
            </span>
          </div>
        </div>
        <div class="task-actions">
          <button class="btn-icon" onclick="FollowupsModule.openEditModal('${f.id}')" title="Edit Schedule">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn-icon" style="color: var(--danger)" onclick="FollowupsModule.deleteFollowup('${f.id}')" title="Delete Schedule">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
      `;
      listContainer.appendChild(item);
    });
  },

  // Render highly visual and interactive month calendar
  renderCalendar() {
    const calendarGrid = document.getElementById('calendar-grid');
    const calendarMonthYear = document.getElementById('calendar-month-year');
    if (!calendarGrid || !calendarMonthYear) return;

    calendarGrid.innerHTML = '';

    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();

    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    calendarMonthYear.innerText = `${monthNames[month]} ${year}`;

    // Render Weekday Labels (Sun - Sat)
    const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    daysOfWeek.forEach(day => {
      const div = document.createElement('div');
      div.className = 'calendar-day-label';
      div.innerText = day;
      calendarGrid.appendChild(div);
    });

    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const prevLastDay = new Date(year, month, 0).getDate();

    const todayStr = new Date().toISOString().split('T')[0];
    const followups = StorageManager.getFollowups();

    // 1. Previous month overlapping cells
    for (let x = firstDayIndex; x > 0; x--) {
      const dayNum = prevLastDay - x + 1;
      const cell = document.createElement('div');
      cell.className = 'calendar-cell other-month';
      cell.innerHTML = `<span>${dayNum}</span>`;
      calendarGrid.appendChild(cell);
    }

    // 2. Current Month active cells
    for (let i = 1; i <= totalDays; i++) {
      const cellDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      const isToday = cellDateStr === todayStr;

      const cell = document.createElement('div');
      cell.className = `calendar-cell ${isToday ? 'today' : ''}`;
      cell.innerHTML = `<span>${i}</span>`;

      // Filter followups for this specific date
      const dayEvents = followups.filter(f => f.date === cellDateStr);
      if (dayEvents.length > 0) {
        const eventsWrap = document.createElement('div');
        eventsWrap.className = 'calendar-cell-events';

        // Limit dots rendering to 3
        dayEvents.slice(0, 3).forEach(ev => {
          const dot = document.createElement('div');
          const isPending = ev.status === 'Pending';
          const isOverdue = isPending && ev.date < todayStr;
          const isTodayEv = isPending && ev.date === todayStr;

          let colorClass = 'primary'; // Upcoming
          if (isOverdue) colorClass = 'danger';
          else if (isTodayEv) colorClass = 'warning';
          else if (!isPending) colorClass = 'success';

          dot.className = `calendar-event-dot ${colorClass}`;
          dot.title = `${ev.customerName}: ${ev.title}`;
          
          // Hover detail prompt
          dot.setAttribute('data-tooltip', ev.title);
          eventsWrap.appendChild(dot);
        });

        // Click handler to filter followups list to this day
        cell.style.cursor = 'pointer';
        cell.onclick = () => {
          App.toast('Daily Agenda', `Showing followups for ${cellDateStr}`, 'info');
          const listContainer = document.getElementById('followups-list');
          if (listContainer) {
            FollowupsModule.renderDayAgenda(cellDateStr);
          }
        };

        cell.appendChild(eventsWrap);
      }

      calendarGrid.appendChild(cell);
    }

    // 3. Next month overlapping cells
    const gridCellsCount = firstDayIndex + totalDays;
    const remainingCells = 42 - gridCellsCount; // Standard 6-row calendar
    for (let j = 1; j <= remainingCells; j++) {
      const cell = document.createElement('div');
      cell.className = 'calendar-cell other-month';
      cell.innerHTML = `<span>${j}</span>`;
      calendarGrid.appendChild(cell);
    }
  },

  renderDayAgenda(dateStr) {
    const listContainer = document.getElementById('followups-list');
    if (!listContainer) return;

    const followups = StorageManager.getFollowups();
    const dayEvents = followups.filter(f => f.date === dateStr);

    listContainer.innerHTML = `
      <div style="margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between;">
        <span style="font-size: 0.9rem; font-weight: 600; color: var(--accent-teal);">Agenda: ${dateStr}</span>
        <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 0.75rem;" onclick="FollowupsModule.renderList()">Show All</button>
      </div>
    `;

    if (dayEvents.length === 0) {
      listContainer.innerHTML += `
        <p style="text-align: center; padding: 20px; color: var(--text-muted);">No follow-ups for this date.</p>
      `;
      return;
    }

    dayEvents.forEach(f => {
      const div = document.createElement('div');
      div.className = `task-item upcoming ${f.status === 'Completed' ? 'completed' : ''}`;
      div.innerHTML = `
        <div class="task-checkbox-wrap">
          <div class="task-checkbox ${f.status === 'Completed' ? 'checked' : ''}" onclick="FollowupsModule.toggleStatus('${f.id}')">
            ${f.status === 'Completed' ? '<i class="fas fa-check" style="font-size: 0.65rem"></i>' : ''}
          </div>
        </div>
        <div class="task-body">
          <div class="task-title">${f.title}</div>
          <div style="font-size: 0.85rem; color: var(--text-secondary);">${f.customerName}</div>
          <p style="font-size: 0.8rem; color: var(--text-muted);">${f.notes}</p>
        </div>
      `;
      listContainer.appendChild(div);
    });
  },

  // Navigation calendar
  prevMonth() {
    this.currentDate.setMonth(this.currentDate.getMonth() - 1);
    this.renderCalendar();
  },

  nextMonth() {
    this.currentDate.setMonth(this.currentDate.getMonth() + 1);
    this.renderCalendar();
  },

  // Toggle checklist checkbox
  toggleStatus(id) {
    const followups = StorageManager.getFollowups();
    const index = followups.findIndex(f => f.id === id);
    if (index !== -1) {
      const follow = followups[index];
      follow.status = follow.status === 'Pending' ? 'Completed' : 'Pending';
      StorageManager.saveFollowup(follow);
      
      // Add timeline entry to customer file automatically on completion
      if (follow.status === 'Completed') {
        App.toast('Followup Completed', `Saved: "${follow.title}"`, 'success');
        
        // Push activity log to customer file automatically
        const cust = StorageManager.getCustomerById(follow.customerId);
        if (cust) {
          const notes = `CRM Completed Scheduled Follow-up: "${follow.notes}"`;
          const log = {
            id: 'fl-' + Date.now(),
            customerId: follow.customerId,
            customerName: follow.customerName,
            title: follow.title,
            type: follow.type,
            date: new Date().toISOString().split('T')[0],
            notes: notes,
            status: 'Completed'
          };
          StorageManager.saveFollowup(log);
        }
      } else {
        App.toast('Task Set Pending', `Moved back to scheduled agenda: "${follow.title}"`, 'info');
      }

      this.render();
      
      // Update stats and details
      if (window.DashboardModule) DashboardModule.init();
      if (window.CustomersModule && CustomersModule.activeCustomerId === follow.customerId) {
        CustomersModule.viewProfile(follow.customerId);
      }
    }
  },

  markComplete(id, event) {
    if (event) event.stopPropagation();
    this.toggleStatus(id);
  },

  // Set filter categories: all, pending, completed
  setFilter(filter) {
    this.activeFilter = filter;
    document.querySelectorAll('.followups-tabs button').forEach(btn => {
      btn.classList.remove('btn-primary');
      btn.classList.add('btn-secondary');
    });
    const clickedBtn = document.getElementById(`tab-f-${filter}`);
    if (clickedBtn) {
      clickedBtn.classList.remove('btn-secondary');
      clickedBtn.classList.add('btn-primary');
    }
    this.renderList();
  },

  // Open modals
  openCreateModal() {
    const select = document.getElementById('follow-cust-select');
    if (!select) return;

    // Populates clients dropdown list
    const customers = StorageManager.getCustomers();
    select.innerHTML = '<option value="" disabled selected>Select Cargo Owner</option>';
    customers.forEach(c => {
      select.innerHTML += `<option value="${c.id}">${c.companyName} (${c.contactName})</option>`;
    });

    // Auto-select if active profile page
    if (window.CustomersModule && CustomersModule.activeCustomerId) {
      select.value = CustomersModule.activeCustomerId;
    }

    document.getElementById('follow-modal-title').innerText = 'Schedule Follow-Up Task';
    document.getElementById('follow-form').reset();
    document.getElementById('follow-id').value = '';
    
    // Set default date as today
    document.getElementById('follow-date').value = new Date().toISOString().split('T')[0];

    App.openModal('followup-modal');
  },

  openEditModal(id) {
    const followups = StorageManager.getFollowups();
    const follow = followups.find(f => f.id === id);
    if (!follow) return;

    // Populates clients dropdown list
    const select = document.getElementById('follow-cust-select');
    const customers = StorageManager.getCustomers();
    select.innerHTML = '';
    customers.forEach(c => {
      select.innerHTML += `<option value="${c.id}">${c.companyName}</option>`;
    });
    select.value = follow.customerId;

    document.getElementById('follow-modal-title').innerText = 'Modify Follow-Up Schedule';
    document.getElementById('follow-id').value = follow.id;
    document.getElementById('follow-title').value = follow.title;
    document.getElementById('follow-type').value = follow.type;
    document.getElementById('follow-date').value = follow.date;
    document.getElementById('follow-status').value = follow.status;
    document.getElementById('follow-notes').value = follow.notes;

    App.openModal('followup-modal');
  },

  saveFollowup() {
    const id = document.getElementById('follow-id').value;
    const customerId = document.getElementById('follow-cust-select').value;
    const title = document.getElementById('follow-title').value.trim();
    const type = document.getElementById('follow-type').value;
    const date = document.getElementById('follow-date').value;
    const status = document.getElementById('follow-status').value;
    const notes = document.getElementById('follow-notes').value.trim();

    if (!customerId || !title || !date) {
      App.toast('Form Validation Error', 'Please select customer, title, and target follow-up date', 'warning');
      return;
    }

    const customer = StorageManager.getCustomerById(customerId);
    const customerName = customer ? customer.companyName : 'Unknown Client';

    const followup = {
      customerId,
      customerName,
      title,
      type,
      date,
      status,
      notes
    };

    if (id) {
      followup.id = id;
    }

    const saved = StorageManager.saveFollowup(followup);
    if (saved) {
      App.closeModal('followup-modal');
      this.render();
      App.toast(
        id ? 'Schedule Updated' : 'Followup Scheduled', 
        `"${title}" has been successfully logged.`, 
        'success'
      );

      // Sync views
      if (window.DashboardModule) DashboardModule.init();
      if (window.CustomersModule && CustomersModule.activeCustomerId === customerId) {
        CustomersModule.viewProfile(customerId);
      }
    }
  },

  deleteFollowup(id) {
    const followups = StorageManager.getFollowups();
    const follow = followups.find(f => f.id === id);
    if (!follow) return;

    if (confirm(`Are you sure you want to delete this scheduled task: "${follow.title}"?`)) {
      StorageManager.deleteFollowup(id);
      this.render();
      App.toast('Schedule Removed', 'Followup task successfully deleted.', 'danger');
      
      // Sync views
      if (window.DashboardModule) DashboardModule.init();
      if (window.CustomersModule && CustomersModule.activeCustomerId === follow.customerId) {
        CustomersModule.viewProfile(follow.customerId);
      }
    }
  }
};

window.FollowupsModule = FollowupsModule;
