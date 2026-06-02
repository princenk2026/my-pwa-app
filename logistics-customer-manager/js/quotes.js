/* ==========================================================================
   LOGISTICS CUSTOMER MANAGER - QUOTATION ENGINE & CALCULATOR
   ========================================================================== */

const QuotesModule = {
  activeFilter: 'all',

  init() {
    this.renderList();
    this.setupCalculatorListeners();
  },

  renderList() {
    const listContainer = document.getElementById('quotes-table-body');
    if (!listContainer) return;

    const quotes = StorageManager.getQuotes();
    listContainer.innerHTML = '';

    // Apply Filter
    let filtered = quotes;
    if (this.activeFilter !== 'all') {
      filtered = quotes.filter(q => q.status.toLowerCase() === this.activeFilter.toLowerCase());
    }

    if (filtered.length === 0) {
      listContainer.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 40px; color: var(--text-muted);">
            <i class="fas fa-file-invoice-dollar" style="font-size: 2rem; margin-bottom: 12px; display: block; opacity: 0.5;"></i>
            No logistics quotations logged in this category.
          </td>
        </tr>
      `;
      return;
    }

    filtered.forEach(q => {
      let statusClass = 'badge-inactive';
      if (q.status === 'Approved') statusClass = 'badge-active';
      else if (q.status === 'Pending') statusClass = 'badge-warning';
      else if (q.status === 'Sent') statusClass = 'badge-lead';
      else if (q.status === 'Rejected') statusClass = 'badge-danger';

      let modeIcon = '<i class="fas fa-ship"></i>';
      if (q.mode === 'Air') modeIcon = '<i class="fas fa-plane"></i>';
      else if (q.mode === 'Road') modeIcon = '<i class="fas fa-truck"></i>';
      else if (q.mode === 'Rail') modeIcon = '<i class="fas fa-train"></i>';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <div style="font-weight: 600; color: var(--text-primary); cursor: pointer;" onclick="CustomersModule.viewProfile('${q.customerId}')">
            ${q.customerName}
          </div>
        </td>
        <td>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="mode-badge ${q.mode === 'Air' ? 'air' : q.mode === 'Road' ? 'road' : q.mode === 'Rail' ? 'rail' : 'ocean'}" style="width: 24px; height: 24px; font-size: 0.75rem;">
              ${modeIcon}
            </span>
            <span style="font-size: 0.85rem">${q.mode}</span>
          </div>
        </td>
        <td style="font-weight: 600; font-size: 0.85rem">${q.origin} → ${q.destination}</td>
        <td style="font-size: 0.85rem; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
          ${q.cargoDesc}
        </td>
        <td style="font-size: 0.85rem; font-family: var(--font-title);">
          ${q.weight.toLocaleString()} kg<br>
          <span style="font-size: 0.7rem; color: var(--text-muted);">${q.volume} CBM</span>
        </td>
        <td style="font-weight: 700; color: var(--text-primary); font-family: var(--font-title);">
          $${q.totalQuotePrice.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
        </td>
        <td><span class="badge ${statusClass}">${q.status}</span></td>
        <td>
          <div class="table-actions">
            <button class="btn-icon" onclick="QuotesModule.openEditModal('${q.id}')" title="Edit Quote">
              <i class="fas fa-edit"></i>
            </button>
            <button class="btn-icon" style="color: var(--danger)" onclick="QuotesModule.deleteQuote('${q.id}')" title="Delete Quote">
              <i class="fas fa-trash-alt"></i>
            </button>
          </div>
        </td>
      `;
      listContainer.appendChild(tr);
    });
  },

  // Set quotes categories filter
  setFilter(filter) {
    this.activeFilter = filter;
    document.querySelectorAll('.quotes-tabs button').forEach(btn => {
      btn.classList.remove('btn-primary');
      btn.classList.add('btn-secondary');
    });
    const clickedBtn = document.getElementById(`tab-q-${filter}`);
    if (clickedBtn) {
      clickedBtn.classList.remove('btn-secondary');
      clickedBtn.classList.add('btn-primary');
    }
    this.renderList();
  },

  // Setup the calculator input triggers
  setupCalculatorListeners() {
    const inputs = ['calc-weight', 'calc-volume', 'calc-mode', 'calc-rate', 'calc-local', 'calc-markup'];
    inputs.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', () => this.runCalculations());
        el.addEventListener('change', () => this.runCalculations());
      }
    });
  },

  // Dynamic Freight Calculator engine based on real-world shipping metrics
  runCalculations() {
    const grossWeight = parseFloat(document.getElementById('calc-weight').value) || 0;
    const volume = parseFloat(document.getElementById('calc-volume').value) || 0;
    const mode = document.getElementById('calc-mode').value;
    const freightRate = parseFloat(document.getElementById('calc-rate').value) || 0;
    const localCharges = parseFloat(document.getElementById('calc-local').value) || 0;
    const markup = parseFloat(document.getElementById('calc-markup').value) || 0;

    let chargeableWeight = grossWeight;
    let weightLabel = "Gross Weight (KG)";

    // Real-world shipping conversion formulas
    if (mode === 'Air') {
      // Standard Air Ratio: 1 CBM = 167 KG (or Volumetric Weight = L*W*H/6000)
      const volumetricWeight = volume * 167;
      chargeableWeight = Math.max(grossWeight, volumetricWeight);
      weightLabel = `Chargeable Weight (KG) <br><small style="color: var(--primary);">Air Ratio (1:6) applied</small>`;
    } else if (mode === 'Ocean LCL') {
      // Standard Ocean LCL Ratio: 1 CBM = 1000 KG (or 1 Ton)
      // Chargeable Volume/Weight is based on W/M (Weight or Measurement), whichever yields higher profit
      const volumetricWeight = volume * 1000;
      chargeableWeight = Math.max(grossWeight, volumetricWeight);
      weightLabel = `W/M Volume Weight (KG) <br><small style="color: var(--mode-ocean);">Ocean LCL (1:1) applied</small>`;
    } else if (mode === 'Ocean FCL') {
      // For Ocean FCL (Full Container), pricing is flat per container, gross weight has custom limits
      chargeableWeight = grossWeight;
      weightLabel = "Gross Weight (KG)<br><small style="color: var(--mode-road);">Flat container rate active</small>";
    }

    // Calculate baseline freight costs
    let baseFreight = 0;
    if (mode === 'Ocean FCL') {
      // Rate is flat per container unit
      baseFreight = freightRate;
    } else if (mode === 'Air') {
      // Rate is per Chargeable KG
      baseFreight = chargeableWeight * freightRate;
    } else if (mode === 'Ocean LCL') {
      // Rate is per CBM or per Ton (whichever is larger)
      const chargeableCbm = Math.max(volume, grossWeight / 1000);
      baseFreight = chargeableCbm * freightRate;
    } else {
      // General modes
      baseFreight = grossWeight * freightRate;
    }

    const costFreightTotal = baseFreight + localCharges;
    const profitMargin = costFreightTotal * (markup / 100);
    const quoteTotalPrice = costFreightTotal + profitMargin;

    // Push calculations back to the UI results panel
    const weightResultLbl = document.getElementById('calc-res-weight-lbl');
    if (weightResultLbl) weightResultLbl.innerHTML = weightLabel;

    const weightResultVal = document.getElementById('calc-res-weight-val');
    if (weightResultVal) {
      if (mode === 'Ocean LCL') {
        const cbmVal = Math.max(volume, grossWeight / 1000);
        weightResultVal.innerText = `${cbmVal.toFixed(2)} Revenue Tons (RT)`;
      } else {
        weightResultVal.innerText = `${Math.round(chargeableWeight).toLocaleString()} KG`;
      }
    }

    const baseResult = document.getElementById('calc-res-base');
    if (baseResult) baseResult.innerText = `$${baseFreight.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

    const totalResult = document.getElementById('calc-res-total');
    if (totalResult) totalResult.innerText = `$${quoteTotalPrice.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

    const profitResult = document.getElementById('calc-res-profit');
    if (profitResult) {
      profitResult.innerText = `$${profitMargin.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} (${markup}%)`;
    }

    return {
      chargeableWeight,
      baseFreight,
      localCharges,
      profitMargin,
      totalQuotePrice: quoteTotalPrice
    };
  },

  // Save Quote from the Estimator Panel
  saveQuoteFromCalculator() {
    const customerId = document.getElementById('calc-cust-select').value;
    const origin = document.getElementById('calc-origin').value.trim();
    const destination = document.getElementById('calc-dest').value.trim();
    const mode = document.getElementById('calc-mode').value;
    const cargoDesc = document.getElementById('calc-desc').value.trim() || 'General Cargo';
    const weight = parseFloat(document.getElementById('calc-weight').value) || 0;
    const volume = parseFloat(document.getElementById('calc-volume').value) || 0;
    const freightRate = parseFloat(document.getElementById('calc-rate').value) || 0;
    const localCharges = parseFloat(document.getElementById('calc-local').value) || 0;
    const markup = parseFloat(document.getElementById('calc-markup').value) || 0;

    if (!customerId || !origin || !destination || weight <= 0 || volume <= 0 || freightRate <= 0) {
      App.toast('Estimator Validation Error', 'Please select customer, route, cargo metrics, and freight rate.', 'warning');
      return;
    }

    const calculations = this.runCalculations();
    const customer = StorageManager.getCustomerById(customerId);
    const customerName = customer ? customer.companyName : 'Unknown Client';

    const quoteObj = {
      customerId,
      customerName,
      origin,
      destination,
      mode,
      cargoDesc,
      weight,
      volume,
      chargeableWeight: calculations.chargeableWeight,
      freightCharges: calculations.baseFreight,
      localCharges,
      markup,
      totalQuotePrice: calculations.totalQuotePrice,
      status: 'Sent' // Automatically sent to client
    };

    const saved = StorageManager.saveQuote(quoteObj);
    if (saved) {
      App.toast('Freight Quote Saved', `Sent proposal to ${customerName} ($${calculations.totalQuotePrice.toFixed(2)})`, 'success');
      
      // Auto logging scheduled activity
      const log = {
        customerId,
        customerName,
        title: `Emailed freight quote: ${origin} → ${destination} (${mode})`,
        type: 'Freight Quote',
        date: new Date().toISOString().split('T')[0],
        notes: `Estimated freight charge $${calculations.baseFreight.toFixed(2)} + destination/origin charges $${localCharges.toFixed(2)} (Markup ${markup}%). Description: ${cargoDesc}.`,
        status: 'Completed'
      };
      StorageManager.saveFollowup(log);

      // Reset form
      document.getElementById('calc-form').reset();
      this.runCalculations();
      this.renderList();

      // Switch to list tab
      if (window.DashboardModule) DashboardModule.init();
      if (window.CustomersModule && CustomersModule.activeCustomerId === customerId) {
        CustomersModule.viewProfile(customerId);
      }
    }
  },

  // Modal actions for table actions
  openEditModal(id) {
    const quotes = StorageManager.getQuotes();
    const quote = quotes.find(q => q.id === id);
    if (!quote) return;

    // Populates clients dropdown list
    const select = document.getElementById('q-cust-select');
    const customers = StorageManager.getCustomers();
    select.innerHTML = '';
    customers.forEach(c => {
      select.innerHTML += `<option value="${c.id}">${c.companyName}</option>`;
    });
    select.value = quote.customerId;

    document.getElementById('q-modal-title').innerText = 'Modify Freight Quote Status';
    document.getElementById('q-id').value = quote.id;
    document.getElementById('q-origin').value = quote.origin;
    document.getElementById('q-dest').value = quote.destination;
    document.getElementById('q-mode').value = quote.mode;
    document.getElementById('q-desc').value = quote.cargoDesc;
    document.getElementById('q-weight').value = quote.weight;
    document.getElementById('q-volume').value = quote.volume;
    document.getElementById('q-price').value = quote.totalQuotePrice;
    document.getElementById('q-status').value = quote.status;

    App.openModal('quote-modal');
  },

  saveQuote() {
    const id = document.getElementById('q-id').value;
    const customerId = document.getElementById('q-cust-select').value;
    const origin = document.getElementById('q-origin').value.trim();
    const destination = document.getElementById('q-dest').value.trim();
    const mode = document.getElementById('q-mode').value;
    const cargoDesc = document.getElementById('q-desc').value.trim();
    const weight = parseFloat(document.getElementById('q-weight').value) || 0;
    const volume = parseFloat(document.getElementById('q-volume').value) || 0;
    const totalQuotePrice = parseFloat(document.getElementById('q-price').value) || 0;
    const status = document.getElementById('q-status').value;

    if (!customerId || !origin || !destination || totalQuotePrice <= 0) {
      App.toast('Form Validation Error', 'Please complete route, cargo description and quote amount', 'warning');
      return;
    }

    const customer = StorageManager.getCustomerById(customerId);
    const customerName = customer ? customer.companyName : 'Unknown Client';

    const quote = {
      customerId,
      customerName,
      origin,
      destination,
      mode,
      cargoDesc,
      weight,
      volume,
      totalQuotePrice,
      status
    };

    if (id) {
      quote.id = id;
    }

    const saved = StorageManager.saveQuote(quote);
    if (saved) {
      App.closeModal('quote-modal');
      this.renderList();
      App.toast('Freight Quote Modified', `Saved rates for ${customerName}.`, 'success');

      // Sync views
      if (window.DashboardModule) DashboardModule.init();
      if (window.CustomersModule && CustomersModule.activeCustomerId === customerId) {
        CustomersModule.viewProfile(customerId);
      }
    }
  },

  deleteQuote(id) {
    const quotes = StorageManager.getQuotes();
    const quote = quotes.find(q => q.id === id);
    if (!quote) return;

    if (confirm(`Are you sure you want to delete this quote request from ${quote.customerName}?`)) {
      StorageManager.deleteQuote(id);
      this.renderList();
      App.toast('Freight Quote Deleted', 'Proposal record removed.', 'danger');
      
      // Sync views
      if (window.DashboardModule) DashboardModule.init();
      if (window.CustomersModule && CustomersModule.activeCustomerId === quote.customerId) {
        CustomersModule.viewProfile(quote.customerId);
      }
    }
  }
};

window.QuotesModule = QuotesModule;
