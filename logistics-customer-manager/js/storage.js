/* ==========================================================================
   LOGISTICS CUSTOMER MANAGER - LOCALSTORAGE DATABASE ENGINE
   ========================================================================== */

const STORAGE_KEYS = {
  CUSTOMERS: 'logistics_customers',
  FOLLOWUPS: 'logistics_followups',
  QUOTES: 'logistics_quotes',
  SETTINGS: 'logistics_settings',
  USERS: 'logistics_users',
  SESSION: 'logistics_session'
};

// Helper to generate dates relative to today
const getDateOffset = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().split('T')[0];
};

const getRelativeDateTime = (days, hoursOffset = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(date.getHours() + hoursOffset);
  return date.toISOString().slice(0, 16); // Formats to YYYY-MM-DDTHH:MM
};

// Seed Data representing realistic Freight Forwarding Clients
const SEED_CUSTOMERS = [
  {
    id: 'cust-1',
    companyName: 'Apex Tech Solutions Inc.',
    contactName: 'Sarah Jenkins',
    email: 'sjenkins@apextech.com',
    phone: '+1 (555) 342-9988',
    type: 'Importer',
    status: 'Active',
    preferredMode: 'Air',
    tradeLanes: ['Shenzhen (SZX) → Chicago (ORD)', 'Taipei (TPE) → Dallas (DFW)'],
    incoterms: 'FCA',
    estMonthlyVolume: '8.5 Tons',
    annualTeuValue: 102, // Calculated value for volume weight
    industry: 'Electronics',
    address: '100 Innovation Way, Suite 400, Chicago, IL 60611',
    notes: 'Requires high-security handling. Primarily ships semiconductor chips and server rack hardware. Prefers direct flights only.'
  },
  {
    id: 'cust-2',
    companyName: 'Vanguard Auto Parts Co.',
    contactName: 'Marcus Vance',
    email: 'm.vance@vanguardparts.de',
    phone: '+49 89 2341 5590',
    type: 'Exporter',
    status: 'Active',
    preferredMode: 'Ocean FCL',
    tradeLanes: ['Hamburg (HAM) → Houston (HOU)', 'Bremen (BRE) → Shanghai (PVG)'],
    incoterms: 'FOB',
    estMonthlyVolume: '24 TEUs',
    annualTeuValue: 288,
    industry: 'Automotive',
    address: 'Industriestrasse 14, 80331 Munich, Germany',
    notes: 'Uses custom structural crates. Standard loading times are strict. Container positioning needs 7 days notice.'
  },
  {
    id: 'cust-3',
    companyName: 'Global Apparel & Textiles Ltd.',
    contactName: 'Amit Patel',
    email: 'patel.a@globalapparel.in',
    phone: '+91 22 4915 0023',
    type: 'Exporter',
    status: 'Active',
    preferredMode: 'Ocean LCL',
    tradeLanes: ['Nhava Sheva (NSA) → Rotterdam (RTM)', 'Chennai (MAA) → Felixstowe (FXT)'],
    incoterms: 'CIF',
    estMonthlyVolume: '45 CBM',
    annualTeuValue: 120,
    industry: 'Textiles',
    address: 'Textile Zone B, Bandra Kurla Complex, Mumbai, India',
    notes: 'Garment on Hangers (GOH) container options occasionally needed. Highly sensitive to transit times before seasonal rollouts.'
  },
  {
    id: 'cust-4',
    companyName: 'Pacific Harvest Seafoods',
    contactName: 'Linus Oberg',
    email: 'l.oberg@pacificharvest.cl',
    phone: '+56 2 2998 1234',
    type: 'Importer',
    status: 'Lead',
    preferredMode: 'Ocean FCL',
    tradeLanes: ['San Antonio (SAI) → Tokyo (NRT)', 'Valparaiso (VAP) → Seattle (SEA)'],
    incoterms: 'DDP',
    estMonthlyVolume: '12 Reefers',
    annualTeuValue: 144,
    industry: 'Food & Beverage',
    address: 'Avenida del Mar 850, Valparaiso, Chile',
    notes: 'Reefer setups with cold treatment monitoring. Looking to switch current carrier due to temperature excursion logs on recent ocean bills of lading.'
  },
  {
    id: 'cust-5',
    companyName: 'Atlas Heavy Machinery',
    contactName: 'Robert Vance',
    email: 'rvance@atlasmachinery.com',
    phone: '+1 (555) 781-4456',
    type: 'Importer',
    status: 'Inactive',
    preferredMode: 'Road',
    tradeLanes: ['Monterrey (MTY) → Detroit (DET)', 'Toronto (YYZ) → Chicago (ORD)'],
    incoterms: 'EXW',
    estMonthlyVolume: '2 Flat-Racks',
    annualTeuValue: 24,
    industry: 'Heavy Equipment',
    address: '990 Steel Mill Blvd, Detroit, MI 48201',
    notes: 'Requires heavy-haul permits and specialized flatbeds. On hold due to credit check delay, but very large potential.'
  }
];

// Seed Users for Authentication Gate
const SEED_USERS = [
  {
    id: 'user-admin',
    username: 'admin',
    fullName: "Prince (CRM Admin)",
    password: 'password',
    role: 'Admin',
    status: 'Active',
    permissions: ['clients_read', 'clients_write', 'quotes_read', 'quotes_write', 'followups_read', 'followups_write', 'admin_access']
  },
  {
    id: 'user-sales',
    username: 'sales',
    fullName: 'Jane Doe (Sales Lead)',
    password: 'password',
    role: 'Sales Coordinator',
    status: 'Active',
    permissions: ['clients_read', 'clients_write', 'quotes_read', 'quotes_write', 'followups_read', 'followups_write']
  },
  {
    id: 'user-agent',
    username: 'agent',
    fullName: 'John Smith (Field Operator)',
    password: 'password',
    role: 'Agent',
    status: 'Active',
    permissions: ['clients_read', 'quotes_read', 'followups_read']
  }
];

// Seed Data for Follow-up logs and Scheduled Tasks
const SEED_FOLLOWUPS = [
  {
    id: 'fl-1',
    customerId: 'cust-4',
    customerName: 'Pacific Harvest Seafoods',
    title: 'Follow up on Cold Chain Quote',
    type: 'Phone Call',
    date: getDateOffset(-1), // Yesterday (Overdue!)
    notes: 'Sent Reefer ocean rates for Valparaiso-Seattle trade lane. Need to confirm if client accepted our plug-in electricity charges and local agency fees.',
    status: 'Pending',
    createdDate: getDateOffset(-4)
  },
  {
    id: 'fl-2',
    customerId: 'cust-1',
    customerName: 'Apex Tech Solutions Inc.',
    title: 'Email Charter Space Allocation Details',
    type: 'Email',
    date: getDateOffset(0), // Today!
    notes: 'Email details regarding the guaranteed peak season air charter options from Shenzhen to Chicago. Space is filling up fast for Q3.',
    status: 'Pending',
    createdDate: getDateOffset(-2)
  },
  {
    id: 'fl-3',
    customerId: 'cust-3',
    customerName: 'Global Apparel & Textiles Ltd.',
    title: 'Logistics Review Meeting (Bandra Office)',
    type: 'Meeting',
    date: getDateOffset(2), // In 2 Days
    notes: 'Annual rate contract review. Discussing LCL consolidation service benefits to streamline their European warehouses.',
    status: 'Pending',
    createdDate: getDateOffset(-1)
  },
  {
    id: 'fl-4',
    customerId: 'cust-2',
    customerName: 'Vanguard Auto Parts Co.',
    title: 'Dispatched custom steel frames rates',
    type: 'Email',
    date: getDateOffset(-3),
    notes: 'Emailed custom rate sheet for special heavy structural cargo crates. Awaiting design specs verification.',
    status: 'Completed',
    createdDate: getDateOffset(-6)
  }
];

// Seed Data for Active Freight Inquiries/Quotes
const SEED_QUOTES = [
  {
    id: 'q-1',
    customerId: 'cust-1',
    customerName: 'Apex Tech Solutions Inc.',
    origin: 'Shenzhen (SZX)',
    destination: 'Chicago (ORD)',
    mode: 'Air',
    cargoDesc: 'High-density microchips in ESD static bags',
    weight: 4200, // KG
    volume: 18.5, // CBM
    chargeableWeight: 4200, // Volumetric is lower than actual weight
    freightCharges: 14700.00, // $3.50 per kg
    localCharges: 850.00,
    markup: 15, // 15%
    totalQuotePrice: 17882.50,
    status: 'Approved',
    createdDate: getDateOffset(-8)
  },
  {
    id: 'q-2',
    customerId: 'cust-4',
    customerName: 'Pacific Harvest Seafoods',
    origin: 'San Antonio, Chile (SAI)',
    destination: 'Tokyo, Japan (NRT)',
    mode: 'Ocean FCL',
    cargoDesc: 'Frozen Chilean Seabass (40\' Reefer set to -18C)',
    weight: 22000,
    volume: 67,
    chargeableWeight: 22000,
    freightCharges: 5200.00,
    localCharges: 1200.00,
    markup: 10,
    totalQuotePrice: 7040.00,
    status: 'Pending',
    createdDate: getDateOffset(-1)
  },
  {
    id: 'q-3',
    customerId: 'cust-2',
    customerName: 'Vanguard Auto Parts Co.',
    origin: 'Hamburg (HAM)',
    destination: 'Houston (HOU)',
    mode: 'Ocean FCL',
    cargoDesc: 'Engines and transmission gears on heavy pallets',
    weight: 18500,
    volume: 32,
    chargeableWeight: 18500,
    freightCharges: 3100.00,
    localCharges: 750.00,
    markup: 12,
    totalQuotePrice: 4312.00,
    status: 'Sent',
    createdDate: getDateOffset(-5)
  }
];

// Database operations class
class StorageManager {
  static init() {
    if (!localStorage.getItem(STORAGE_KEYS.CUSTOMERS)) {
      localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(SEED_CUSTOMERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.FOLLOWUPS)) {
      localStorage.setItem(STORAGE_KEYS.FOLLOWUPS, JSON.stringify(SEED_FOLLOWUPS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.QUOTES)) {
      localStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(SEED_QUOTES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(SEED_USERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify({ theme: 'dark' }));
    }
  }

  // Generic Getters
  static getData(key) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error(`Error reading key ${key} from LocalStorage`, e);
      return [];
    }
  }

  // Generic Setters
  static setData(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error(`Error writing key ${key} to LocalStorage`, e);
      return false;
    }
  }

  // --- CUSTOMER CRUD ---
  static getCustomers() {
    return this.getData(STORAGE_KEYS.CUSTOMERS);
  }

  static getCustomerById(id) {
    return this.getCustomers().find(c => c.id === id);
  }

  static saveCustomer(customer) {
    const customers = this.getCustomers();
    if (customer.id) {
      // Edit
      const index = customers.findIndex(c => c.id === customer.id);
      if (index !== -1) {
        customers[index] = { ...customers[index], ...customer };
      }
    } else {
      // Create
      customer.id = 'cust-' + Date.now();
      customers.push(customer);
    }
    this.setData(STORAGE_KEYS.CUSTOMERS, customers);
    return customer;
  }

  static deleteCustomer(id) {
    let customers = this.getCustomers();
    customers = customers.filter(c => c.id !== id);
    this.setData(STORAGE_KEYS.CUSTOMERS, customers);
    
    // Clean up related followups and quotes
    let followups = this.getFollowups();
    followups = followups.filter(f => f.customerId !== id);
    this.setData(STORAGE_KEYS.FOLLOWUPS, followups);

    let quotes = this.getQuotes();
    quotes = quotes.filter(q => q.customerId !== id);
    this.setData(STORAGE_KEYS.QUOTES, quotes);
    
    return true;
  }

  // --- FOLLOW-UP CRUD ---
  static getFollowups() {
    return this.getData(STORAGE_KEYS.FOLLOWUPS);
  }

  static saveFollowup(followup) {
    const followups = this.getFollowups();
    if (followup.id) {
      const index = followups.findIndex(f => f.id === followup.id);
      if (index !== -1) {
        followups[index] = { ...followups[index], ...followup };
      }
    } else {
      followup.id = 'fl-' + Date.now();
      followup.createdDate = getDateOffset(0);
      followups.push(followup);
    }
    this.setData(STORAGE_KEYS.FOLLOWUPS, followups);
    return followup;
  }

  static deleteFollowup(id) {
    let followups = this.getFollowups();
    followups = followups.filter(f => f.id !== id);
    this.setData(STORAGE_KEYS.FOLLOWUPS, followups);
    return true;
  }

  // --- QUOTATION CRUD ---
  static getQuotes() {
    return this.getData(STORAGE_KEYS.QUOTES);
  }

  static saveQuote(quote) {
    const quotes = this.getQuotes();
    if (quote.id) {
      const index = quotes.findIndex(q => q.id === quote.id);
      if (index !== -1) {
        quotes[index] = { ...quotes[index], ...quote };
      }
    } else {
      quote.id = 'q-' + Date.now();
      quote.createdDate = getDateOffset(0);
      quotes.push(quote);
    }
    this.setData(STORAGE_KEYS.QUOTES, quotes);
    return quote;
  }

  static deleteQuote(id) {
    let quotes = this.getQuotes();
    quotes = quotes.filter(q => q.id !== id);
    this.setData(STORAGE_KEYS.QUOTES, quotes);
    return true;
  }

  // Get App Settings
  static getSettings() {
    try {
      const settings = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return settings ? JSON.parse(settings) : { theme: 'dark' };
    } catch (e) {
      return { theme: 'dark' };
    }
  }

  static saveSettings(settings) {
    this.setData(STORAGE_KEYS.SETTINGS, settings);
  }

  // Database Reset (for factory wipe / seed reload)
  static resetDatabase() {
    localStorage.removeItem(STORAGE_KEYS.CUSTOMERS);
    localStorage.removeItem(STORAGE_KEYS.FOLLOWUPS);
    localStorage.removeItem(STORAGE_KEYS.QUOTES);
    localStorage.removeItem(STORAGE_KEYS.USERS);
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    localStorage.removeItem(STORAGE_KEYS.SETTINGS);
    this.init();
    return true;
  }

  // --- USER & AUTH CRUD ---
  static getUsers() {
    return this.getData(STORAGE_KEYS.USERS);
  }

  static saveUser(user) {
    const users = this.getUsers();
    const existingIndex = users.findIndex(u => u.username.toLowerCase() === user.username.toLowerCase());
    if (existingIndex !== -1) {
      users[existingIndex] = { ...users[existingIndex], ...user };
    } else {
      user.id = 'user-' + Date.now();
      users.push(user);
    }
    this.setData(STORAGE_KEYS.USERS, users);
    return user;
  }

  static deleteUser(username) {
    let users = this.getUsers();
    if (username.toLowerCase() === 'admin') return false; // Lock default admin
    users = users.filter(u => u.username.toLowerCase() !== username.toLowerCase());
    this.setData(STORAGE_KEYS.USERS, users);
    return true;
  }

  static validateCredentials(username, password) {
    const users = this.getUsers();
    const user = users.find(u => u.username.toLowerCase() === username.toLowerCase().trim());
    if (!user) return { success: false, message: 'User account not found' };
    if (user.status !== 'Active') return { success: false, message: 'Account has been suspended by Admin' };
    if (user.password !== password) return { success: false, message: 'Incorrect credentials' };
    return { success: true, user };
  }

  // --- SESSION CONTROLLER ---
  static getCurrentSession() {
    try {
      const sess = localStorage.getItem(STORAGE_KEYS.SESSION);
      return sess ? JSON.parse(sess) : null;
    } catch (e) {
      return null;
    }
  }

  static setSession(user) {
    if (user) {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
    return true;
  }
}

// Global initialization
StorageManager.init();
window.StorageManager = StorageManager;
