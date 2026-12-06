export type AppCategory =
  | 'store'
  | 'chat'
  | 'booking'
  | 'business'
  | 'portfolio'
  | 'utility';

export type RightPanelMode = 'preview' | 'code' | 'export';

export type PreviewPage = 'home' | 'items' | 'flow' | 'track' | 'admin';

export type AdminRole = 'full_admin' | 'limited_admin';

export type RecordStatus = 'Submitted' | 'Confirmed' | 'In Progress' | 'Completed';

export type AccentPreset = 'cobalt' | 'teal' | 'obsidian' | 'emerald';

export interface AppItem {
  id: string;
  title: string;
  category: string;
  price: number;
  specs: string;
  imageUrl: string;
  active: boolean;
}

export interface ChatThreadMessage {
  id: string;
  sender: string;
  text: string;
  time: string;
  fromUser: boolean;
}

export interface CustomerDraft {
  name: string;
  mobile: string;
  address: string;
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: { itemId: string; title: string; price: number; quantity: number }[];
  total: number;
  status: RecordStatus;
  assignedTeamId: string;
  contactPhone: string;
}

export interface TeamWorkspace {
  id: string;
  name: string;
  location: string;
  phone: string;
}

export interface OtpSession {
  challengeId?: string;
  mobile: string;
  code?: string;
  deliveryChannel?: 'sms' | 'device-fallback';
  providerLabel?: string;
  verified: boolean;
  createdAt: string;
}

export interface OtpLogEntry {
  id: string;
  mobile: string;
  code: string;
  deliveryChannel?: 'sms' | 'device-fallback';
  status: 'Generated' | 'Sent via SMS' | 'Verified';
  timestamp: string;
}

export interface RecoveryEvent {
  id: string;
  kind: 'route' | 'storage' | 'image' | 'call' | 'otp' | 'action';
  message: string;
  timestamp: string;
}

export interface BuilderProject {
  id: string;
  templateCategory: AppCategory;
  prompt: string;
  appName: string;
  tagline: string;
  accent: AccentPreset;
  showHero: boolean;
  supportPhone: string;
  heroImage: string;
  ctaLabel: string;
  itemsLabel: string;
  items: AppItem[];
  likedIds: string[];
  bag: { itemId: string; quantity: number }[];
  chatMessages: ChatThreadMessage[];
  utilityDefaultRate: number;
}

export interface UserAppSummary {
  id: string;
  appName: string;
  category: AppCategory;
  updatedAt: string;
  ordersCount: number;
}

export interface LevelExerciseDef {
  level: number;
  title: string;
  subtitle: string;
  targetPage: PreviewPage;
  tasks: string[];
}

export interface PlatformState {
  activeLevel: number;
  completedLevels: number[];
  rightMode: RightPanelMode;
  previewPage: PreviewPage;
  promptInput: string;
  project: BuilderProject;
  customerDraft: CustomerDraft;
  orders: OrderRecord[];
  activeOrderId: string;
  otpSession: OtpSession | null;
  otpLogs: OtpLogEntry[];
  teams: TeamWorkspace[];
  adminRole: AdminRole;
  assignedTeamId: string;
  allUserApps: UserAppSummary[];
  recoveryLog: RecoveryEvent[];
}
