import { createInitialPlatformState, generateAppFromPrompt } from './appGenerator';
import {
  AdminRole,
  AppCategory,
  CustomerDraft,
  OrderRecord,
  OtpLogEntry,
  OtpSession,
  PlatformState,
  PreviewPage,
  RecordStatus,
  RecoveryEvent,
  RightPanelMode,
  TeamWorkspace,
} from './types';

export const PLATFORM_STORAGE_KEY = 'forgecraft_studio_platform_v1';

const VALID_MODES: RightPanelMode[] = ['preview', 'code', 'export'];
const VALID_PAGES: PreviewPage[] = ['home', 'items', 'flow', 'track', 'admin'];
const VALID_STATUSES: RecordStatus[] = [
  'Submitted',
  'Confirmed',
  'In Progress',
  'Completed',
];
const VALID_CATEGORIES: AppCategory[] = [
  'store',
  'chat',
  'booking',
  'business',
  'portfolio',
  'utility',
];

export const STATUS_TIMELINE: RecordStatus[] = [
  'Submitted',
  'Confirmed',
  'In Progress',
  'Completed',
];

let memoryStateFallback: string | null = null;

export function makeRecoveryEvent(
  kind: RecoveryEvent['kind'],
  message: string
): RecoveryEvent {
  const now = new Date();
  const ts = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  return {
    id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind,
    message,
    timestamp: ts,
  };
}

export interface RouteParseOutcome {
  valid: boolean;
  rightMode?: RightPanelMode;
  previewPage?: PreviewPage;
  level?: number;
  recoveredFrom?: string;
}

export function parseHashRouteSafe(hash: string): RouteParseOutcome {
  const clean = (hash || '').trim();
  if (!clean || clean === '#' || clean === '#/') {
    return { valid: true, rightMode: 'preview', previewPage: 'home' };
  }

  const normalized = clean.replace(/^#\/?/, '').toLowerCase();

  if (VALID_MODES.includes(normalized as RightPanelMode)) {
    return { valid: true, rightMode: normalized as RightPanelMode };
  }

  if (VALID_PAGES.includes(normalized as PreviewPage)) {
    return { valid: true, rightMode: 'preview', previewPage: normalized as PreviewPage };
  }

  const lvlMatch = normalized.match(/^level\/(\d+)$/);
  if (lvlMatch) {
    const num = Number(lvlMatch[1]);
    if (num >= 1 && num <= 5) {
      return { valid: true, level: num };
    }
  }

  return {
    valid: false,
    rightMode: 'preview',
    previewPage: 'home',
    recoveredFrom: clean,
  };
}

export function healPlatformState(raw: unknown): {
  state: PlatformState;
  repairedNotes: string[];
} {
  const fallback = createInitialPlatformState();
  const repairedNotes: string[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    repairedNotes.push('Corrupted workspace snapshot repaired cleanly with starter app.');
    return { state: fallback, repairedNotes };
  }

  const obj = raw as Record<string, unknown>;

  const activeLevel =
    typeof obj.activeLevel === 'number' && obj.activeLevel >= 1 && obj.activeLevel <= 5
      ? Math.floor(obj.activeLevel)
      : fallback.activeLevel;

  const completedLevels = Array.isArray(obj.completedLevels)
    ? Array.from(
        new Set(
          obj.completedLevels.filter(
            (n): n is number => typeof n === 'number' && n >= 1 && n <= 5
          )
        )
      ).sort((a, b) => a - b)
    : fallback.completedLevels;

  const rightMode = VALID_MODES.includes(obj.rightMode as RightPanelMode)
    ? (obj.rightMode as RightPanelMode)
    : fallback.rightMode;

  const previewPage = VALID_PAGES.includes(obj.previewPage as PreviewPage)
    ? (obj.previewPage as PreviewPage)
    : fallback.previewPage;

  let project = fallback.project;
  if (obj.project && typeof obj.project === 'object') {
    const p = obj.project as Record<string, unknown>;
    const cat = VALID_CATEGORIES.includes(p.templateCategory as AppCategory)
      ? (p.templateCategory as AppCategory)
      : 'store';
    const templateBase = generateAppFromPrompt(
      typeof p.prompt === 'string' ? p.prompt : fallback.promptInput,
      cat
    );
    project = {
      ...templateBase,
      id: typeof p.id === 'string' && p.id ? p.id : templateBase.id,
      appName:
        typeof p.appName === 'string' && p.appName.trim()
          ? p.appName.slice(0, 60)
          : templateBase.appName,
      tagline:
        typeof p.tagline === 'string'
          ? p.tagline.slice(0, 160)
          : templateBase.tagline,
      accent:
        p.accent === 'cobalt' ||
        p.accent === 'teal' ||
        p.accent === 'obsidian' ||
        p.accent === 'emerald'
          ? p.accent
          : templateBase.accent,
      showHero: typeof p.showHero === 'boolean' ? p.showHero : templateBase.showHero,
      supportPhone:
        typeof p.supportPhone === 'string' && p.supportPhone.trim()
          ? p.supportPhone
          : templateBase.supportPhone,
      items: Array.isArray(p.items)
        ? p.items
            .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
            .map((it, idx) => ({
              id: typeof it.id === 'string' && it.id ? it.id : `item-heal-${idx}`,
              title: typeof it.title === 'string' && it.title.trim() ? it.title : 'Studio Item',
              category:
                typeof it.category === 'string' && it.category.trim() ? it.category : 'General',
              price:
                typeof it.price === 'number' && Number.isFinite(it.price) && it.price >= 0
                  ? it.price
                  : 25,
              specs: typeof it.specs === 'string' ? it.specs : '',
              imageUrl: typeof it.imageUrl === 'string' ? it.imageUrl : '',
              active: typeof it.active === 'boolean' ? it.active : true,
            }))
        : templateBase.items,
      likedIds: Array.isArray(p.likedIds)
        ? p.likedIds.filter((id): id is string => typeof id === 'string')
        : templateBase.likedIds,
      bag: Array.isArray(p.bag)
        ? p.bag
            .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
            .filter((b) => typeof b.itemId === 'string' && typeof b.quantity === 'number' && b.quantity > 0)
            .map((b) => ({ itemId: b.itemId as string, quantity: Math.floor(b.quantity as number) }))
        : templateBase.bag,
      chatMessages: Array.isArray(p.chatMessages)
        ? (p.chatMessages as typeof templateBase.chatMessages)
        : templateBase.chatMessages,
      utilityDefaultRate:
        typeof p.utilityDefaultRate === 'number' && Number.isFinite(p.utilityDefaultRate)
          ? p.utilityDefaultRate
          : templateBase.utilityDefaultRate,
    };
  } else {
    repairedNotes.push('Missing generated app project restored to starter build.');
  }

  const teams =
    Array.isArray(obj.teams) && obj.teams.length > 0
      ? (obj.teams as TeamWorkspace[])
      : fallback.teams;
  const validTeamIds = new Set(teams.map((t) => t.id));

  const orders: OrderRecord[] = Array.isArray(obj.orders)
    ? obj.orders
        .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
        .map((o, idx) => ({
          id: typeof o.id === 'string' && o.id ? o.id : `ORD-HEAL-${idx + 1}`,
          createdAt: typeof o.createdAt === 'string' ? o.createdAt : '2026-12-06 10:00',
          customerName:
            typeof o.customerName === 'string' && o.customerName ? o.customerName : 'Guest User',
          customerPhone:
            typeof o.customerPhone === 'string' ? o.customerPhone : fallback.project.supportPhone,
          customerAddress:
            typeof o.customerAddress === 'string' ? o.customerAddress : 'Local Pickup',
          items: Array.isArray(o.items) ? (o.items as OrderRecord['items']) : [],
          total: typeof o.total === 'number' && Number.isFinite(o.total) ? o.total : 0,
          status: VALID_STATUSES.includes(o.status as RecordStatus)
            ? (o.status as RecordStatus)
            : 'Submitted',
          assignedTeamId:
            typeof o.assignedTeamId === 'string' && validTeamIds.has(o.assignedTeamId)
              ? o.assignedTeamId
              : teams[0].id,
          contactPhone:
            typeof o.contactPhone === 'string' ? o.contactPhone : teams[0].phone,
        }))
    : fallback.orders;

  const adminRole: AdminRole =
    obj.adminRole === 'full_admin' || obj.adminRole === 'limited_admin'
      ? obj.adminRole
      : fallback.adminRole;

  const assignedTeamId =
    typeof obj.assignedTeamId === 'string' && validTeamIds.has(obj.assignedTeamId)
      ? obj.assignedTeamId
      : fallback.assignedTeamId;

  const rawDraft =
    obj.customerDraft && typeof obj.customerDraft === 'object'
      ? (obj.customerDraft as Record<string, unknown>)
      : {};

  return {
    state: {
      activeLevel,
      completedLevels,
      rightMode,
      previewPage,
      promptInput:
        typeof obj.promptInput === 'string' ? obj.promptInput : project.prompt,
      project,
      customerDraft: {
        name: typeof rawDraft.name === 'string' ? rawDraft.name : '',
        mobile: typeof rawDraft.mobile === 'string' ? rawDraft.mobile : '',
        address: typeof rawDraft.address === 'string' ? rawDraft.address : '',
      },
      orders,
      activeOrderId:
        typeof obj.activeOrderId === 'string' && obj.activeOrderId
          ? obj.activeOrderId
          : orders[0]?.id ?? '',
      otpSession:
        obj.otpSession && typeof obj.otpSession === 'object'
          ? (obj.otpSession as OtpSession)
          : null,
      otpLogs: Array.isArray(obj.otpLogs) ? (obj.otpLogs as OtpLogEntry[]) : fallback.otpLogs,
      teams,
      adminRole,
      assignedTeamId,
      allUserApps: Array.isArray(obj.allUserApps)
        ? (obj.allUserApps as PlatformState['allUserApps'])
        : fallback.allUserApps,
      recoveryLog: Array.isArray(obj.recoveryLog)
        ? (obj.recoveryLog as RecoveryEvent[]).slice(0, 12)
        : [],
    },
    repairedNotes,
  };
}

export function loadPlatformStateSafe(): {
  state: PlatformState;
  events: RecoveryEvent[];
} {
  const events: RecoveryEvent[] = [];
  try {
    const rawText =
      typeof window !== 'undefined' && window.localStorage
        ? window.localStorage.getItem(PLATFORM_STORAGE_KEY)
        : memoryStateFallback;

    if (!rawText) {
      return { state: createInitialPlatformState(), events };
    }

    const parsed = JSON.parse(rawText);
    const { state, repairedNotes } = healPlatformState(parsed);
    for (const note of repairedNotes) {
      events.push(makeRecoveryEvent('storage', note));
    }
    return { state, events };
  } catch {
    events.push(
      makeRecoveryEvent(
        'storage',
        'Recovered malformed localStorage workspace and restored safe starter build.'
      )
    );
    return { state: createInitialPlatformState(), events };
  }
}

export function savePlatformStateSafe(state: PlatformState): RecoveryEvent | null {
  try {
    const serialized = JSON.stringify(state);
    memoryStateFallback = serialized;
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PLATFORM_STORAGE_KEY, serialized);
    }
    return null;
  } catch {
    return makeRecoveryEvent(
      'storage',
      'Browser localStorage write restricted or full — active session preserved in memory.'
    );
  }
}

export function generateSixDigitOtp(mobile: string): {
  valid: boolean;
  error?: string;
  session?: OtpSession;
  logEntry?: OtpLogEntry;
} {
  const digits = (mobile || '').replace(/\D/g, '');
  if (digits.length < 7) {
    return {
      valid: false,
      error: 'Enter a valid mobile number (at least 7 digits) to receive an in-app OTP.',
    };
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const now = new Date();
  const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  return {
    valid: true,
    session: {
      mobile: mobile.trim(),
      code,
      verified: false,
      createdAt: timestamp,
    },
    logEntry: {
      id: `otp-${Date.now().toString(36)}`,
      mobile: mobile.trim(),
      code,
      status: 'Generated',
      timestamp,
    },
  };
}

export function verifyOtpCode(
  session: OtpSession | null,
  enteredCode: string
): { valid: boolean; message: string } {
  if (!session) {
    return { valid: false, message: 'Request an OTP code first.' };
  }
  const cleaned = enteredCode.trim();
  if (!/^\d{6}$/.test(cleaned)) {
    return { valid: false, message: 'Enter the 6-digit OTP code.' };
  }
  if (!session.code || cleaned !== session.code) {
    return { valid: false, message: 'OTP code does not match. Check your mobile SMS or banner.' };
  }
  return { valid: true, message: `Mobile ${session.mobile} verified inside app.` };
}

export function validateCustomerFlow(
  draft: CustomerDraft,
  hasSelection: boolean
): { valid: boolean; errors: Partial<Record<keyof CustomerDraft | 'selection', string>> } {
  const errors: Partial<Record<keyof CustomerDraft | 'selection', string>> = {};
  if (!hasSelection) {
    errors.selection = 'Select at least one item or service first.';
  }
  if (!draft.name || draft.name.trim().length < 2) {
    errors.name = 'Enter full customer name (at least 2 characters).';
  }
  const digits = (draft.mobile || '').replace(/\D/g, '');
  if (digits.length < 7) {
    errors.mobile = 'Enter a valid mobile number (at least 7 digits).';
  }
  if (!draft.address || draft.address.trim().length < 5) {
    errors.address = 'Enter a complete delivery or service address.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function createOrderFromDraft(params: {
  draft: CustomerDraft;
  bag: { itemId: string; quantity: number }[];
  items: { id: string; title: string; price: number }[];
  existingOrders: OrderRecord[];
  teams: TeamWorkspace[];
  preferredTeamId?: string;
}): OrderRecord {
  const itemMap = new Map(params.items.map((it) => [it.id, it]));
  const orderItems = params.bag
    .map((entry) => {
      const found = itemMap.get(entry.itemId);
      if (!found) return null;
      return {
        itemId: found.id,
        title: found.title,
        price: found.price,
        quantity: entry.quantity,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const total = orderItems.reduce((sum, it) => sum + it.price * it.quantity, 0);
  const team =
    params.teams.find((t) => t.id === params.preferredTeamId) ?? params.teams[0];

  const maxNum = params.existingOrders.reduce((max, o) => {
    const m = o.id.match(/(\d+)$/);
    return Math.max(max, m ? Number(m[1]) : 2040);
  }, 2040);

  const now = new Date();
  const createdAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(
    2,
    '0'
  )}:${String(now.getMinutes()).padStart(2, '0')}`;

  return {
    id: `ORD-${maxNum + 1}`,
    createdAt,
    customerName: params.draft.name.trim(),
    customerPhone: params.draft.mobile.trim(),
    customerAddress: params.draft.address.trim(),
    items: orderItems,
    total,
    status: 'Submitted',
    assignedTeamId: team.id,
    contactPhone: team.phone,
  };
}

export function filterOrdersForRole(
  orders: OrderRecord[],
  role: AdminRole,
  assignedTeamId: string
): OrderRecord[] {
  if (role === 'full_admin') return orders;
  return orders.filter((o) => o.assignedTeamId === assignedTeamId);
}

export function canAccessFullAdmin(role: AdminRole): boolean {
  return role === 'full_admin';
}

export function buildTelHrefSafe(phone: string): string {
  const cleaned = (phone || '').replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : 'tel:+14155550142';
}

export function buildSmsHrefSafe(phone: string, body: string): string {
  const cleaned = (phone || '').replace(/[^\d+]/g, '');
  const target = cleaned || '';
  return `sms:${target}?body=${encodeURIComponent(body)}`;
}

