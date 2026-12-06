import {
  AccentPreset,
  AppCategory,
  AppItem,
  BuilderProject,
  LevelExerciseDef,
  OrderRecord,
  PlatformState,
  TeamWorkspace,
  UserAppSummary,
} from './types';

export const STUDIO_ASSETS = {
  storeHero: '/src/assets/images/studio_store_hero_1796582382461.jpg',
  productCraft: '/src/assets/images/studio_product_craft_1796582382287.jpg',
  workspaceBooking: '/src/assets/images/studio_workspace_booking_1796582382897.jpg',
} as const;

export const ACCENT_THEMES: Record<
  AccentPreset,
  {
    label: string;
    hex: string;
    bg: string;
    hoverBg: string;
    text: string;
    softBg: string;
    border: string;
  }
> = {
  cobalt: {
    label: 'Cobalt Royal',
    hex: '#1D4ED8',
    bg: 'bg-blue-700',
    hoverBg: 'hover:bg-blue-800',
    text: 'text-blue-700',
    softBg: 'bg-blue-50',
    border: 'border-blue-200',
  },
  teal: {
    label: 'Studio Teal',
    hex: '#0F766E',
    bg: 'bg-teal-700',
    hoverBg: 'hover:bg-teal-800',
    text: 'text-teal-700',
    softBg: 'bg-teal-50',
    border: 'border-teal-200',
  },
  obsidian: {
    label: 'Obsidian Ink',
    hex: '#0F172A',
    bg: 'bg-slate-900',
    hoverBg: 'hover:bg-slate-800',
    text: 'text-slate-900',
    softBg: 'bg-slate-100',
    border: 'border-slate-300',
  },
  emerald: {
    label: 'Forest Green',
    hex: '#047857',
    bg: 'bg-emerald-700',
    hoverBg: 'hover:bg-emerald-800',
    text: 'text-emerald-700',
    softBg: 'bg-emerald-50',
    border: 'border-emerald-200',
  },
};

export const LEVEL_EXERCISES: LevelExerciseDef[] = [
  {
    level: 1,
    title: 'Concept, Brand & Layout',
    subtitle: 'Prompt idea, brand identity & live multi-page shell',
    targetPage: 'home',
    tasks: [
      'Generate an app from plain language or a starter template',
      'Customize the app name, tagline, accent color, and hero visibility',
      'Watch the right-side preview and HTML code update in real time',
    ],
  },
  {
    level: 2,
    title: 'Pages, Forms & Media Upload',
    subtitle: 'One-line quick auto-fill, photo upload & specs/pricing',
    targetPage: 'items',
    tasks: [
      'Add an item or module using quick one-line auto-fill',
      'Attach a photo upload or URL with automatic fallback safety',
      'Verify updated catalog, service, or module cards on the right',
    ],
  },
  {
    level: 3,
    title: 'Customer & User Flow',
    subtitle: 'Saved items, Name/Mobile/Address & Order/Booking placement',
    targetPage: 'flow',
    tasks: [
      'Save/like items and add entries to the active bag or booking list',
      'Fill validated Name, Mobile Number, and Address fields',
      'Submit to generate a persistent tracking ID',
    ],
  },
  {
    level: 4,
    title: 'Tracking, Mobile OTP & Calling',
    subtitle: 'Live status timeline, mobile SMS/device OTP & tel: fallback',
    targetPage: 'track',
    tasks: [
      'Send a 6-digit OTP to any mobile number (real SMS or device fallback)',
      'Look up any Order/Booking ID and advance its live status',
      'Trigger the Call button for dialer handoff and clipboard copy',
    ],
  },
  {
    level: 5,
    title: 'Two-Tier Admin Roles',
    subtitle: 'Full Admin workspace vs. Limited Shop/Team Admin',
    targetPage: 'admin',
    tasks: [
      'Inspect Full Admin with all user apps, OTP logs & team assignments',
      'Switch to Limited Shop/Team Admin to verify scoped isolation',
      'Update status inside the assigned team queue',
    ],
  },
];

export const STARTER_TEMPLATES: {
  id: AppCategory;
  label: string;
  defaultPrompt: string;
}[] = [
  {
    id: 'store',
    label: 'Online Store',
    defaultPrompt: 'Atelier Goods Online Store with curated everyday carry and homeware',
  },
  {
    id: 'chat',
    label: 'Chat App',
    defaultPrompt: 'PulseDesk Community & Support Chat App with live channels and direct messaging',
  },
  {
    id: 'booking',
    label: 'Booking App',
    defaultPrompt: 'Solstice Wellness Studio Booking App for appointments and session scheduling',
  },
  {
    id: 'business',
    label: 'Business Website',
    defaultPrompt: 'Northbridge Advisory Business Website for client retainers and consultations',
  },
  {
    id: 'portfolio',
    label: 'Portfolio',
    defaultPrompt: 'Klara Lindqvist Creative Portfolio showcasing architecture and product design',
  },
  {
    id: 'utility',
    label: 'Utility App',
    defaultPrompt: 'QuoteCalc Field Estimator Utility App for instant project quotes and invoices',
  },
];

export const DEFAULT_TEAMS: TeamWorkspace[] = [
  {
    id: 'team-central',
    name: 'Central Studio Hub',
    location: 'Downtown District',
    phone: '+1 (415) 555-0142',
  },
  {
    id: 'team-north',
    name: 'Northside Branch',
    location: 'Marina Quarter',
    phone: '+1 (415) 555-0188',
  },
  {
    id: 'team-harbor',
    name: 'Harbor Dispatch',
    location: 'Pier 14',
    phone: '+1 (415) 555-0196',
  },
];

export function detectCategoryFromPrompt(promptText: string): AppCategory {
  const lower = promptText.toLowerCase();
  if (/(chat|messag|community|forum|inbox|support desk)/.test(lower)) return 'chat';
  if (/(book|appoint|salon|clinic|spa|reserve|schedule|studio session)/.test(lower))
    return 'booking';
  if (/(portfolio|showcase|gallery|photographer|designer|architect|resume)/.test(lower))
    return 'portfolio';
  if (/(calc|utility|timer|budget|invoice|estimator|tracker|tool|converter)/.test(lower))
    return 'utility';
  if (/(agency|consulting|business|company|advisory|firm|corporate|service)/.test(lower))
    return 'business';
  return 'store';
}

function deriveAppNameFromPrompt(promptText: string, fallbackName: string): string {
  const cleaned = promptText
    .replace(/build (me )?(an?|the)?/gi, '')
    .replace(/create (an?|the)?/gi, '')
    .trim();
  if (!cleaned) return fallbackName;

  const words = cleaned
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .slice(0, 3)
    .map((w) => w.replace(/[^a-zA-Z0-9&'-]/g, ''))
    .filter(Boolean);

  if (words.length === 0) return fallbackName;
  return words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function generateAppFromPrompt(
  promptText: string,
  forcedCategory?: AppCategory
): BuilderProject {
  const category = forcedCategory ?? detectCategoryFromPrompt(promptText);
  const trimmedPrompt = promptText.trim();

  if (category === 'chat') {
    const appName = trimmedPrompt
      ? deriveAppNameFromPrompt(trimmedPrompt, 'PulseDesk Chat')
      : 'PulseDesk Chat';
    return {
      id: `app-${category}`,
      templateCategory: 'chat',
      prompt: trimmedPrompt || STARTER_TEMPLATES[1].defaultPrompt,
      appName,
      tagline: 'Real-time workspace channels, member support requests, and instant team replies.',
      accent: 'cobalt',
      showHero: true,
      supportPhone: '+1 (415) 555-0142',
      heroImage: STUDIO_ASSETS.workspaceBooking,
      ctaLabel: 'Open Channels',
      itemsLabel: 'Active Support Channels & Plans',
      items: [
        {
          id: 'chat-priority-desk',
          title: 'Priority Client Desk',
          category: 'Support Channel',
          price: 29,
          specs: 'Under 5 min response SLA · dedicated thread routing',
          imageUrl: STUDIO_ASSETS.workspaceBooking,
          active: true,
        },
        {
          id: 'chat-community-room',
          title: 'Member Community Room',
          category: 'Group Channel',
          price: 15,
          specs: 'Unlimited announcements · pinned knowledge base',
          imageUrl: STUDIO_ASSETS.productCraft,
          active: true,
        },
      ],
      likedIds: ['chat-priority-desk'],
      bag: [{ itemId: 'chat-priority-desk', quantity: 1 }],
      chatMessages: [
        {
          id: 'msg-1',
          sender: 'Support Lead',
          text: 'Welcome to the live workspace channel. Drop any request or test sending a message below.',
          time: '09:42',
          fromUser: false,
        },
        {
          id: 'msg-2',
          sender: 'Alex Rivera',
          text: 'Can we assign Saturday orders to the Northside Branch automatically?',
          time: '09:45',
          fromUser: true,
        },
      ],
      utilityDefaultRate: 45,
    };
  }

  if (category === 'booking') {
    const appName = trimmedPrompt
      ? deriveAppNameFromPrompt(trimmedPrompt, 'Solstice Booking')
      : 'Solstice Booking';
    return {
      id: `app-${category}`,
      templateCategory: 'booking',
      prompt: trimmedPrompt || STARTER_TEMPLATES[2].defaultPrompt,
      appName,
      tagline: 'Calm appointment scheduling, curated treatment packages, and instant arrival updates.',
      accent: 'teal',
      showHero: true,
      supportPhone: '+1 (415) 555-0188',
      heroImage: STUDIO_ASSETS.workspaceBooking,
      ctaLabel: 'Book a Session',
      itemsLabel: 'Bookable Sessions & Packages',
      items: [
        {
          id: 'book-signature-session',
          title: '60-Min Signature Studio Session',
          category: 'Wellness',
          price: 95,
          specs: 'Private suite · herbal tea welcome · same-day rescheduling',
          imageUrl: STUDIO_ASSETS.workspaceBooking,
          active: true,
        },
        {
          id: 'book-express-consult',
          title: '30-Min Express Consultation',
          category: 'Consultation',
          price: 55,
          specs: 'Focused assessment · personalized follow-up plan',
          imageUrl: STUDIO_ASSETS.productCraft,
          active: true,
        },
      ],
      likedIds: ['book-signature-session'],
      bag: [{ itemId: 'book-signature-session', quantity: 1 }],
      chatMessages: [],
      utilityDefaultRate: 95,
    };
  }

  if (category === 'business') {
    const appName = trimmedPrompt
      ? deriveAppNameFromPrompt(trimmedPrompt, 'Northbridge Advisory')
      : 'Northbridge Advisory';
    return {
      id: `app-${category}`,
      templateCategory: 'business',
      prompt: trimmedPrompt || STARTER_TEMPLATES[3].defaultPrompt,
      appName,
      tagline: 'Operations consulting, transparent service tiers, and direct partner onboarding.',
      accent: 'obsidian',
      showHero: true,
      supportPhone: '+1 (415) 555-0142',
      heroImage: STUDIO_ASSETS.workspaceBooking,
      ctaLabel: 'Explore Services',
      itemsLabel: 'Client Service Retainers',
      items: [
        {
          id: 'biz-audit-sprint',
          title: '2-Week Operations Audit Sprint',
          category: 'Advisory',
          price: 450,
          specs: 'Full workflow map · cost benchmark · executive briefing',
          imageUrl: STUDIO_ASSETS.workspaceBooking,
          active: true,
        },
        {
          id: 'biz-launch-kit',
          title: 'Turnkey Brand & Web Launch',
          category: 'Implementation',
          price: 890,
          specs: 'Multi-page site · mobile export · team admin training',
          imageUrl: STUDIO_ASSETS.storeHero,
          active: true,
        },
      ],
      likedIds: ['biz-audit-sprint'],
      bag: [{ itemId: 'biz-audit-sprint', quantity: 1 }],
      chatMessages: [],
      utilityDefaultRate: 150,
    };
  }

  if (category === 'portfolio') {
    const appName = trimmedPrompt
      ? deriveAppNameFromPrompt(trimmedPrompt, 'Klara Studio')
      : 'Klara Studio';
    return {
      id: `app-${category}`,
      templateCategory: 'portfolio',
      prompt: trimmedPrompt || STARTER_TEMPLATES[4].defaultPrompt,
      appName,
      tagline: 'Selected architectural interiors, tactile product direction, and commissioned editions.',
      accent: 'obsidian',
      showHero: true,
      supportPhone: '+1 (415) 555-0196',
      heroImage: STUDIO_ASSETS.storeHero,
      ctaLabel: 'View Works',
      itemsLabel: 'Selected Works & Prints',
      items: [
        {
          id: 'port-sorensen-space',
          title: 'Sorensen Flagship Interior',
          category: 'Spatial Design',
          price: 220,
          specs: 'Archival monograph print · 48 pages · signed edition',
          imageUrl: STUDIO_ASSETS.storeHero,
          active: true,
        },
        {
          id: 'port-tactile-objects',
          title: 'Everyday Objects Study',
          category: 'Product Direction',
          price: 120,
          specs: 'High-res design kit · material specification guide',
          imageUrl: STUDIO_ASSETS.productCraft,
          active: true,
        },
      ],
      likedIds: ['port-sorensen-space'],
      bag: [{ itemId: 'port-sorensen-space', quantity: 1 }],
      chatMessages: [],
      utilityDefaultRate: 120,
    };
  }

  if (category === 'utility') {
    const appName = trimmedPrompt
      ? deriveAppNameFromPrompt(trimmedPrompt, 'QuoteCalc Utility')
      : 'QuoteCalc Utility';
    return {
      id: `app-${category}`,
      templateCategory: 'utility',
      prompt: trimmedPrompt || STARTER_TEMPLATES[5].defaultPrompt,
      appName,
      tagline: 'Instant project cost estimator, reusable service presets, and quick client dispatch.',
      accent: 'emerald',
      showHero: true,
      supportPhone: '+1 (415) 555-0142',
      heroImage: STUDIO_ASSETS.productCraft,
      ctaLabel: 'Open Estimator',
      itemsLabel: 'Saved Rate Presets & Modules',
      items: [
        {
          id: 'util-standard-pack',
          title: 'Standard Field Inspection Pack',
          category: 'Rate Preset',
          price: 85,
          specs: 'Includes site travel · PDF summary · 24h turnaround',
          imageUrl: STUDIO_ASSETS.productCraft,
          active: true,
        },
        {
          id: 'util-express-rush',
          title: 'Same-Day Express Turnaround',
          category: 'Add-On Module',
          price: 45,
          specs: 'Priority queue · SMS/OTP confirmation included',
          imageUrl: STUDIO_ASSETS.workspaceBooking,
          active: true,
        },
      ],
      likedIds: ['util-standard-pack'],
      bag: [{ itemId: 'util-standard-pack', quantity: 1 }],
      chatMessages: [],
      utilityDefaultRate: 85,
    };
  }

  // Default: Online Store
  const appName = trimmedPrompt
    ? deriveAppNameFromPrompt(trimmedPrompt, 'Atelier Goods')
    : 'Atelier Goods';
  return {
    id: `app-store`,
    templateCategory: 'store',
    prompt: trimmedPrompt || STARTER_TEMPLATES[0].defaultPrompt,
    appName,
    tagline: 'Curated homeware, leather notebooks, and everyday objects dispatched same day.',
    accent: 'cobalt',
    showHero: true,
    supportPhone: '+1 (415) 555-0142',
    heroImage: STUDIO_ASSETS.storeHero,
    ctaLabel: 'Shop Collection',
    itemsLabel: 'Featured Catalog',
    items: [
      {
        id: 'store-craft-kit',
        title: 'Saddlery Notebook & Travel Kit',
        category: 'Everyday Carry',
        price: 78,
        specs: 'Full-grain leather journal · insulated flask · linen pouch',
        imageUrl: STUDIO_ASSETS.productCraft,
        active: true,
      },
      {
        id: 'store-studio-vessel',
        title: 'Hand-Thrown Stoneware Pitcher',
        category: 'Homeware',
        price: 64,
        specs: '1.2L matte stoneware · kiln-fired · dishwasher safe',
        imageUrl: STUDIO_ASSETS.storeHero,
        active: true,
      },
    ],
    likedIds: ['store-craft-kit'],
    bag: [{ itemId: 'store-craft-kit', quantity: 1 }],
    chatMessages: [],
    utilityDefaultRate: 64,
  };
}

export interface ParsedQuickLine {
  title: string;
  price: number;
  category: string;
  specs: string;
}

export function parseQuickLineItem(raw: string): ParsedQuickLine | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const sep = trimmed.includes('|') ? '|' : trimmed.includes(' - ') ? ' - ' : ',';
  const parts = trimmed
    .split(sep)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) return null;

  let title = parts[0];
  let price = 48;
  let category = 'Featured';
  let specs = 'Added via quick one-line auto-fill';

  if (parts.length === 1) {
    const inline = trimmed.match(/(.+?)\s+\$?(\d+(?:\.\d{1,2})?)$/);
    if (inline) {
      title = inline[1].trim();
      price = Math.max(1, Number(inline[2]));
    }
  } else {
    const priceMatch = parts[1].match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
    if (priceMatch) {
      price = Math.max(1, Number(priceMatch[1]));
    }
    if (parts[2]) {
      if (parts[2].includes('·')) {
        const [cat, ...rest] = parts[2].split('·').map((s) => s.trim());
        if (cat) category = cat;
        if (rest.length > 0) specs = rest.join(' · ');
      } else {
        category = parts[2];
        if (parts[3]) specs = parts.slice(3).join(' · ');
      }
    }
  }

  return {
    title: title || 'Custom Item',
    price,
    category,
    specs,
  };
}

export function generateSingleFileHtml(project: BuilderProject): string {
  const accentHex = ACCENT_THEMES[project.accent].hex;
  const serializedItems = JSON.stringify(
    project.items.map((it) => ({
      id: it.id,
      title: it.title,
      category: it.category,
      price: it.price,
      specs: it.specs,
    }))
  );

  const safeName = project.appName.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeTagline = project.tagline.replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeName}</title>
  <link rel="manifest" href="./manifest.json" />
  <style>
    :root { --accent: ${accentHex}; --ink: #0f172a; --muted: #475569; --border: #e2e8f0; --bg: #f8fafc; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; background: var(--bg); color: var(--ink); }
    header { background: #fff; border-bottom: 1px solid var(--border); padding: 14px 24px; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    .brand { font-weight: 700; font-size: 18px; }
    nav { display: flex; gap: 10px; flex-wrap: wrap; }
    nav button { border: 1px solid var(--border); background: #fff; padding: 7px 12px; border-radius: 8px; cursor: pointer; font-size: 13px; }
    nav button.active { background: var(--accent); color: #fff; border-color: var(--accent); }
    main { max-width: 1040px; margin: 24px auto; padding: 0 20px; }
    .card { background: #fff; border: 1px solid var(--border); border-radius: 12px; padding: 20px; margin-bottom: 18px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
    .btn { background: var(--accent); color: #fff; border: none; padding: 10px 16px; border-radius: 8px; font-weight: 600; cursor: pointer; }
    .btn-ghost { background: #fff; color: var(--ink); border: 1px solid var(--border); padding: 9px 14px; border-radius: 8px; cursor: pointer; text-decoration: none; display: inline-block; font-size: 13px; }
    input, textarea { width: 100%; padding: 9px 12px; border: 1px solid var(--border); border-radius: 8px; margin-top: 4px; margin-bottom: 12px; }
    .otp-banner { background: #eff6ff; border: 1px solid #bfdbfe; padding: 12px; border-radius: 8px; margin-bottom: 12px; font-size: 13px; }
    .hidden { display: none; }
  </style>
</head>
<body>
  <header>
    <div class="brand">${safeName}</div>
    <nav>
      <button class="active" onclick="showTab('home', this)">Home</button>
      <button onclick="showTab('flow', this)">Bag / Checkout</button>
      <button onclick="showTab('track', this)">OTP & Tracking</button>
    </nav>
  </header>
  <main>
    <section id="tab-home">
      <div class="card">
        <h1>${safeName}</h1>
        <p style="color:var(--muted)">${safeTagline}</p>
        <a class="btn-ghost" href="tel:${project.supportPhone.replace(/[^\d+]/g, '')}">Call Support (${project.supportPhone})</a>
      </div>
      <div id="catalog-grid" class="grid"></div>
    </section>

    <section id="tab-flow" class="hidden">
      <div class="card">
        <h2>Order / Booking Checkout</h2>
        <p id="bag-summary">0 items selected</p>
        <label>Full Name<input id="cust-name" placeholder="Full Name" /></label>
        <label>Mobile Number<input id="cust-phone" placeholder="+1 415 555 0199" /></label>
        <label>Address<textarea id="cust-addr" placeholder="Delivery or service address"></textarea></label>
        <button class="btn" onclick="placeOrder()">Submit Order</button>
        <p id="order-status" style="margin-top:12px;font-weight:600;"></p>
      </div>
    </section>

    <section id="tab-track" class="hidden">
      <div class="card">
        <h2>Mobile OTP Verification &amp; Call Fallback</h2>
        <label>Mobile Number (with country code)<input id="otp-mobile" placeholder="+91 9876543210" /></label>
        <button class="btn" onclick="sendOtp()">Send OTP to Mobile</button>
        <div id="otp-banner" class="otp-banner hidden"></div>
        <label>Enter 6-Digit OTP<input id="otp-input" placeholder="6-digit code" maxlength="6" /></label>
        <button class="btn-ghost" onclick="verifyOtp()">Verify OTP</button>
        <p id="otp-result" style="margin-top:10px;"></p>
      </div>
    </section>
  </main>
  <script>
    const ITEMS = ${serializedItems};
    const STORAGE_KEY = 'forge_export_${project.id}';
    let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"bag":[],"orders":[]}');
    let currentOtp = '';

    function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {} }
    function showTab(id, btn) {
      ['home','flow','track'].forEach(t => document.getElementById('tab-' + t).classList.toggle('hidden', t !== id));
      document.querySelectorAll('nav button').forEach(b => b.classList.remove('active'));
      if (btn) btn.classList.add('active');
    }
    function renderCatalog() {
      const grid = document.getElementById('catalog-grid');
      grid.innerHTML = ITEMS.map(item => \`
        <div class="card">
          <div style="font-size:12px;color:var(--muted)">\${item.category}</div>
          <h3 style="margin:6px 0">\${item.title} — $\${item.price}</h3>
          <p style="font-size:13px;color:var(--muted)">\${item.specs}</p>
          <button class="btn" onclick="addBag('\${item.id}')">Select</button>
        </div>
      \`).join('');
      document.getElementById('bag-summary').textContent = state.bag.length + ' items selected';
    }
    function addBag(id) {
      state.bag.push(id); save(); renderCatalog();
    }
    function placeOrder() {
      const name = document.getElementById('cust-name').value.trim();
      const phone = document.getElementById('cust-phone').value.trim();
      const addr = document.getElementById('cust-addr').value.trim();
      if (!name || phone.length < 7 || !addr) {
        document.getElementById('order-status').textContent = 'Please enter valid Name, Mobile, and Address.';
        return;
      }
      const id = 'ORD-' + Math.floor(1000 + Math.random() * 9000);
      state.orders.push({ id, name, phone, addr, status: 'Submitted' });
      state.bag = []; save(); renderCatalog();
      document.getElementById('order-status').textContent = 'Confirmed! Tracking ID: ' + id;
    }
    function sendOtp() {
      const mob = document.getElementById('otp-mobile').value.trim();
      const digits = mob.replace(/\\D/g, '');
      if (digits.length < 7) return;
      currentOtp = String(Math.floor(100000 + Math.random() * 900000));
      const banner = document.getElementById('otp-banner');
      banner.classList.remove('hidden');
      const smsMsg = encodeURIComponent('Your verification OTP is ' + currentOtp);
      banner.innerHTML = 'Mobile OTP for ' + mob + ': <strong>' + currentOtp + '</strong> ' +
        '<button class="btn-ghost" onclick="document.getElementById(\\'otp-input\\').value=\\'' + currentOtp + '\\'">Auto-Fill</button> ' +
        '<a class="btn-ghost" href="sms:' + encodeURIComponent(mob) + '?body=' + smsMsg + '">Open SMS App</a>';
    }
    function verifyOtp() {
      const val = document.getElementById('otp-input').value.trim();
      document.getElementById('otp-result').textContent = val && val === currentOtp ? 'Mobile verified!' : 'Invalid OTP code.';
    }
    renderCatalog();
  </script>
</body>
</html>`;
}

export function createInitialPlatformState(): PlatformState {
  const project = generateAppFromPrompt(STARTER_TEMPLATES[0].defaultPrompt, 'store');
  const orders: OrderRecord[] = [
    {
      id: 'ORD-2041',
      createdAt: '2026-12-06 09:20',
      customerName: 'Maya Lin',
      customerPhone: '+1 (415) 555-0124',
      customerAddress: '418 Valencia St, Apt 4B, San Francisco, CA',
      items: [
        {
          itemId: project.items[0].id,
          title: project.items[0].title,
          price: project.items[0].price,
          quantity: 1,
        },
      ],
      total: project.items[0].price,
      status: 'In Progress',
      assignedTeamId: 'team-central',
      contactPhone: '+1 (415) 555-0142',
    },
    {
      id: 'ORD-2042',
      createdAt: '2026-12-06 09:52',
      customerName: 'Daniel Brooks',
      customerPhone: '+1 (415) 555-0167',
      customerAddress: '2210 Chestnut St, San Francisco, CA',
      items: [
        {
          itemId: project.items[1].id,
          title: project.items[1].title,
          price: project.items[1].price,
          quantity: 2,
        },
      ],
      total: project.items[1].price * 2,
      status: 'Confirmed',
      assignedTeamId: 'team-north',
      contactPhone: '+1 (415) 555-0188',
    },
  ];

  const allUserApps: UserAppSummary[] = [
    {
      id: 'app-store',
      appName: project.appName,
      category: 'store',
      updatedAt: '2026-12-06 10:15',
      ordersCount: 2,
    },
    {
      id: 'app-booking',
      appName: 'Solstice Booking',
      category: 'booking',
      updatedAt: '2026-12-06 09:40',
      ordersCount: 4,
    },
    {
      id: 'app-chat',
      appName: 'PulseDesk Chat',
      category: 'chat',
      updatedAt: '2026-12-05 18:10',
      ordersCount: 7,
    },
  ];

  return {
    activeLevel: 1,
    completedLevels: [],
    rightMode: 'preview',
    previewPage: 'home',
    promptInput: project.prompt,
    project,
    customerDraft: {
      name: '',
      mobile: '',
      address: '',
    },
    orders,
    activeOrderId: 'ORD-2041',
    otpSession: null,
    otpLogs: [
      {
        id: 'otp-seed-1',
        mobile: '+1 (415) 555-0124',
        code: '482910',
        status: 'Verified',
        timestamp: '09:18:12',
      },
    ],
    teams: DEFAULT_TEAMS,
    adminRole: 'full_admin',
    assignedTeamId: 'team-north',
    allUserApps,
    recoveryLog: [],
  };
}

export function createFullDemoPlatformState(): PlatformState {
  const base = createInitialPlatformState();
  const demoOrders: OrderRecord[] = [
    ...base.orders,
    {
      id: 'ORD-2043',
      createdAt: '2026-12-06 10:14',
      customerName: 'Priya Nair',
      customerPhone: '+1 (415) 555-0191',
      customerAddress: '88 Townsend St, Unit 502, San Francisco, CA',
      items: [
        {
          itemId: base.project.items[0].id,
          title: base.project.items[0].title,
          price: base.project.items[0].price,
          quantity: 1,
        },
      ],
      total: base.project.items[0].price,
      status: 'Submitted',
      assignedTeamId: 'team-harbor',
      contactPhone: '+1 (415) 555-0196',
    },
  ];

  return {
    ...base,
    completedLevels: [1, 2, 3, 4],
    customerDraft: {
      name: 'Elena Rostova',
      mobile: '+1 (415) 555-0173',
      address: '742 Hayes St, Suite 3, San Francisco, CA',
    },
    orders: demoOrders,
    activeOrderId: 'ORD-2041',
  };
}
