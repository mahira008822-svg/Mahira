import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Heart,
  KeyRound,
  Lock,
  MapPin,
  MessageSquare,
  Minus,
  Package,
  Plus,
  Search,
  Send,
  Shield,
  ShieldAlert,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  ACCENT_THEMES,
  generateSingleFileHtml,
} from '../lib/appGenerator';
import {
  buildAndroidPlayStorePackageFiles,
  buildZipArchive,
} from '../lib/exportBuilder';
import {
  buildSmsHrefSafe,
  canAccessFullAdmin,
  filterOrdersForRole,
  generateSixDigitOtp,
  STATUS_TIMELINE,
  validateCustomerFlow,
  verifyOtpCode,
} from '../lib/recoveryAndOtp';
import {
  AdminRole,
  CustomerDraft,
  OtpLogEntry,
  OtpSession,
  PlatformState,
  PreviewPage,
  RecordStatus,
  RightPanelMode,
} from '../lib/types';
import { SafeImage } from './SafeImage';
import { SmartCallButton } from './SmartCallButton';
import { StudioLogo } from './StudioLogo';

interface BuilderRightPaneProps {
  state: PlatformState;
  onChangeRightMode: (mode: RightPanelMode) => void;
  onChangePreviewPage: (page: PreviewPage) => void;
  onToggleLike: (itemId: string) => void;
  onAddToBag: (itemId: string) => void;
  onUpdateBagQty: (itemId: string, delta: number) => void;
  onUpdateCustomerDraft: (patch: Partial<CustomerDraft>) => void;
  onPlaceOrder: () => { ok: boolean; orderId?: string };
  onSelectOrder: (orderId: string) => void;
  onUpdateOrderStatus: (orderId: string, status: RecordStatus) => void;
  onAssignOrderTeam: (orderId: string, teamId: string) => void;
  onSetAdminRole: (role: AdminRole, teamId?: string) => void;
  onSendChatMessage: (text: string) => void;
  onUpdateOtpState: (session: OtpSession | null, newLog?: OtpLogEntry) => void;
  onMarkOtpVerified: (mobile: string) => void;
  onTriggerBrokenRouteTest: () => void;
  onTriggerBrokenImageTest: () => void;
  onLogRecovery: (kind: 'route' | 'storage' | 'image' | 'call' | 'otp' | 'action', msg: string) => void;
}

export function BuilderRightPane({
  state,
  onChangeRightMode,
  onChangePreviewPage,
  onToggleLike,
  onAddToBag,
  onUpdateBagQty,
  onUpdateCustomerDraft,
  onPlaceOrder,
  onSelectOrder,
  onUpdateOrderStatus,
  onAssignOrderTeam,
  onSetAdminRole,
  onSendChatMessage,
  onUpdateOtpState,
  onMarkOtpVerified,
  onTriggerBrokenRouteTest,
  onTriggerBrokenImageTest,
  onLogRecovery,
}: BuilderRightPaneProps) {
  const accent = ACCENT_THEMES[state.project.accent];

  // Local UI state for interactive preview pages
  const [searchText, setSearchText] = useState('');
  const [flowErrors, setFlowErrors] = useState<
    Partial<Record<keyof CustomerDraft | 'selection', string>>
  >({});
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);
  const [trackQuery, setTrackQuery] = useState(state.activeOrderId || '');
  const [chatInput, setChatInput] = useState('');
  const [utilityQty, setUtilityQty] = useState(3);
  const [utilityHours, setUtilityHours] = useState(2);

  // Mobile SMS & In-App Fallback OTP Login state
  const [otpMobileInput, setOtpMobileInput] = useState('+91 9876543210');
  const [otpCodeInput, setOtpCodeInput] = useState('');
  const [otpFeedback, setOtpFeedback] = useState<string | null>(null);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [smsStatus, setSmsStatus] = useState<{
    smsConfigured: boolean;
    provider: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/otp/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.smsConfigured === 'boolean') {
          setSmsStatus({
            smsConfigured: data.smsConfigured,
            provider: String(data.provider || 'fallback'),
          });
        }
      })
      .catch(() => {
        // Offline / static export mode continues gracefully
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Code & Export states
  const [codeCopied, setCodeCopied] = useState(false);
  const [selectedExportPath, setSelectedExportPath] = useState('web/manifest.json');
  const [exportStatusNote, setExportStatusNote] = useState<string | null>(null);

  const generatedHtml = useMemo(
    () => generateSingleFileHtml(state.project),
    [state.project]
  );

  const exportFiles = useMemo(
    () => buildAndroidPlayStorePackageFiles(state.project),
    [state.project]
  );

  const selectedExportFile =
    exportFiles.find((f) => f.path === selectedExportPath) ?? exportFiles[0];

  const bagCount = state.project.bag.reduce((s, b) => s + b.quantity, 0);
  const bagSubtotal = state.project.bag.reduce((sum, entry) => {
    const it = state.project.items.find((p) => p.id === entry.itemId);
    return sum + (it ? it.price * entry.quantity : 0);
  }, 0);

  const filteredItems = state.project.items.filter((it) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      it.title.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q) ||
      it.specs.toLowerCase().includes(q)
    );
  });

  const trackedOrder =
    state.orders.find(
      (o) => o.id.toLowerCase() === (trackQuery || state.activeOrderId).trim().toLowerCase()
    ) ??
    state.orders.find((o) => o.id === state.activeOrderId) ??
    null;

  const isFullAdmin = canAccessFullAdmin(state.adminRole);
  const visibleAdminOrders = filterOrdersForRole(
    state.orders,
    state.adminRole,
    state.assignedTeamId
  );
  const assignedTeam =
    state.teams.find((t) => t.id === state.assignedTeamId) ?? state.teams[0];

  const handlePlaceOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateCustomerFlow(state.customerDraft, state.project.bag.length > 0);
    if (!check.valid) {
      setFlowErrors(check.errors);
      return;
    }
    setFlowErrors({});
    const res = onPlaceOrder();
    if (res.ok && res.orderId) {
      setConfirmedOrderId(res.orderId);
      setTrackQuery(res.orderId);
    }
  };

  const showBrowserOtpNotification = (mobile: string, code: string) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      try {
        new Notification(`${state.project.appName} OTP: ${code}`, {
          body: `Verification code for ${mobile}: ${code}`,
        });
      } catch {
        // Ignore browser notification restrictions inside sandboxed iframes
      }
    }
  };

  const handleRequestOtp = async () => {
    setOtpSending(true);
    setOtpFeedback(null);

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      try {
        await Notification.requestPermission();
      } catch {
        // Non-blocking
      }
    }

    const now = new Date();
    const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

    try {
      const resp = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: otpMobileInput,
          appName: state.project.appName,
        }),
      });
      const data = await resp.json();

      if (!resp.ok || !data?.ok) {
        setOtpFeedback(data?.message || 'Enter a valid mobile number.');
        setOtpSending(false);
        return;
      }

      const channel: 'sms' | 'device-fallback' =
        data.sentVia === 'sms' ? 'sms' : 'device-fallback';
      const targetMobile = String(data.normalizedMobile || otpMobileInput.trim());
      const devCode = typeof data.devCode === 'string' ? data.devCode : undefined;

      if (devCode) {
        showBrowserOtpNotification(targetMobile, devCode);
      }

      onUpdateOtpState(
        {
          challengeId: String(data.challengeId),
          mobile: targetMobile,
          code: devCode,
          deliveryChannel: channel,
          providerLabel: String(data.provider || 'fallback'),
          verified: false,
          createdAt: timestamp,
        },
        {
          id: `otp-${Date.now().toString(36)}`,
          mobile: targetMobile,
          code: channel === 'sms' ? '••••••' : devCode || '••••••',
          deliveryChannel: channel,
          status: channel === 'sms' ? 'Sent via SMS' : 'Generated',
          timestamp,
        }
      );
      setOtpCodeInput('');
      setOtpFeedback(String(data.message));
      onLogRecovery(
        'otp',
        channel === 'sms'
          ? `Real SMS OTP dispatched via ${data.provider} to ${data.maskedMobile || targetMobile}.`
          : `OTP ready for ${data.maskedMobile || targetMobile} via device notification & fallback.`
      );
      setOtpSending(false);
      return;
    } catch {
      // Offline / static fallback if server is unreachable
    }

    const res = generateSixDigitOtp(otpMobileInput);
    if (!res.valid || !res.session || !res.logEntry) {
      setOtpFeedback(res.error || 'Enter a valid mobile number.');
      setOtpSending(false);
      return;
    }
    if (res.session.code) {
      showBrowserOtpNotification(res.session.mobile, res.session.code);
    }
    onUpdateOtpState(
      { ...res.session, deliveryChannel: 'device-fallback', providerLabel: 'local' },
      { ...res.logEntry, deliveryChannel: 'device-fallback' }
    );
    setOtpCodeInput('');
    setOtpFeedback(
      `Offline fallback OTP ${res.session.code} ready for ${res.session.mobile}.`
    );
    onLogRecovery('otp', `Fallback 6-digit OTP generated for ${res.session.mobile}.`);
    setOtpSending(false);
  };

  const handleVerifyOtp = async () => {
    if (!state.otpSession) {
      setOtpFeedback('Send an OTP to your mobile number first.');
      return;
    }

    if (state.otpSession.challengeId) {
      setOtpVerifying(true);
      try {
        const resp = await fetch('/api/otp/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            challengeId: state.otpSession.challengeId,
            mobile: state.otpSession.mobile,
            code: otpCodeInput,
          }),
        });
        const data = await resp.json();
        setOtpFeedback(String(data?.message || 'Verification failed.'));
        if (resp.ok && data?.verified) {
          onMarkOtpVerified(state.otpSession.mobile);
        }
        setOtpVerifying(false);
        return;
      } catch {
        // Fallback to local verify if server unreachable
      }
      setOtpVerifying(false);
    }

    const check = verifyOtpCode(state.otpSession, otpCodeInput);
    setOtpFeedback(check.message);
    if (check.valid) {
      onMarkOtpVerified(state.otpSession.mobile);
    }
  };

  const handleCopyCode = async () => {
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(generatedHtml);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const el = document.createElement('textarea');
        el.value = generatedHtml;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        ok = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        ok = false;
      }
    }
    setCodeCopied(ok);
    window.setTimeout(() => setCodeCopied(false), 2000);
  };

  const triggerDownload = (filename: string, content: string | Uint8Array, mime: string) => {
    const blobPart =
      typeof content === 'string'
        ? content
        : new Uint8Array(content).buffer;
    const blob = new Blob([blobPart], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadHtml = () => {
    const slug = state.project.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'app';
    triggerDownload(`${slug}.html`, generatedHtml, 'text/html;charset=utf-8');
    setExportStatusNote(`Downloaded single-file ${slug}.html.`);
  };

  const handleDownloadAndroidZip = () => {
    const slug = state.project.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'myapp';
    const zipBytes = buildZipArchive(exportFiles);
    triggerDownload(`${slug}-android-playstore-bundle.zip`, zipBytes, 'application/zip');
    setExportStatusNote(
      `Downloaded ${slug}-android-playstore-bundle.zip (${exportFiles.length} files including manifest, service worker, Kotlin WebView & Play Store checklist).`
    );
  };

  const previewPages: { id: PreviewPage; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'items', label: 'Catalog' },
    { id: 'flow', label: `Flow (${bagCount})` },
    { id: 'track', label: 'OTP & Track' },
    { id: 'admin', label: 'Admin' },
  ];

  return (
    <section
      aria-label="Live App Preview, Code, and Android Export"
      className="bg-[#121620] border border-white/[0.08] rounded-2xl overflow-hidden"
    >
      {/* Top Workspace Mode Switcher */}
      <div className="px-4 py-3 bg-[#151A26] border-b border-white/[0.08] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
          </div>
          <span className="text-xs font-mono text-slate-300 bg-[#0B0D13] border border-white/10 rounded-lg px-2.5 py-1 truncate">
            app-preview.local/#/{state.rightMode === 'preview' ? state.previewPage : state.rightMode}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Builder Output Modes"
          className="flex items-center gap-1 p-1 bg-[#0B0D13] border border-white/[0.08] rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={state.rightMode === 'preview'}
            onClick={() => onChangeRightMode('preview')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              state.rightMode === 'preview'
                ? 'bg-white text-slate-900'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Live Preview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={state.rightMode === 'code'}
            onClick={() => onChangeRightMode('code')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              state.rightMode === 'code'
                ? 'bg-white text-slate-900'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Code
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={state.rightMode === 'export'}
            onClick={() => onChangeRightMode('export')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              state.rightMode === 'export'
                ? 'bg-white text-slate-900'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            Android & Play Store Export
          </button>
        </div>
      </div>

      {/* MODE 1: LIVE PREVIEW */}
      {state.rightMode === 'preview' ? (
        <div className="p-3 sm:p-4 bg-[#0D1017]">
          <div className="rounded-xl overflow-hidden border border-white/10 bg-white text-slate-900">
            {/* Generated App Header */}
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 flex-wrap bg-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <StudioLogo accentColor={accent.hex} size={24} />
              <span className="font-display text-base font-bold text-slate-900 truncate">
                {state.project.appName}
              </span>
            </div>

            <nav aria-label="Generated App Pages" className="flex items-center gap-1 flex-wrap">
              {previewPages.map((pg) => {
                const active = state.previewPage === pg.id;
                return (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => onChangePreviewPage(pg.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      active
                        ? `${accent.bg} text-white`
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {pg.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-5 sm:p-6 space-y-6 bg-white">
            {/* SUBPAGE: HOME */}
            {state.previewPage === 'home' ? (
              <>
                {state.project.showHero ? (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                    <div className="md:col-span-6 p-6 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-slate-500 capitalize">
                          {state.project.templateCategory} App · Self-Contained Build
                        </p>
                        <h2 className="text-2xl font-bold text-slate-900 leading-tight text-balance">
                          {state.project.appName}
                        </h2>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {state.project.tagline}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onChangePreviewPage('items')}
                          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white rounded-lg transition-colors whitespace-nowrap ${accent.bg} ${accent.hoverBg}`}
                        >
                          {state.project.ctaLabel}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onChangePreviewPage('track')}
                          className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                        >
                          OTP & Tracking
                        </button>
                      </div>
                    </div>

                    <div className="md:col-span-6 min-h-[200px] lg:h-full bg-slate-100">
                      <SafeImage
                        src={state.project.heroImage}
                        alt={`${state.project.appName} showcase`}
                        title={state.project.appName}
                        category={state.project.templateCategory}
                        onRecoveredError={(src) =>
                          onLogRecovery('image', `Image failed (${src.slice(0, 36)}) -> studio fallback.`)
                        }
                      />
                    </div>
                  </div>
                ) : null}

                {/* Template-Specific Interactive Module: Chat App Live Channel */}
                {state.project.templateCategory === 'chat' ? (
                  <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/70">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Live Channel Messages
                      </h3>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {state.project.chatMessages.length} messages
                      </span>
                    </div>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {state.project.chatMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`p-2.5 rounded-lg border text-xs ${
                            msg.fromUser
                              ? 'bg-blue-50 border-blue-200 text-slate-900 ml-6'
                              : 'bg-white border-slate-200 text-slate-800 mr-6'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 mb-0.5">
                            <span className="font-semibold text-slate-700">{msg.sender}</span>
                            <span className="font-mono tabular-nums">{msg.time}</span>
                          </div>
                          <p>{msg.text}</p>
                        </div>
                      ))}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!chatInput.trim()) return;
                        onSendChatMessage(chatInput.trim());
                        setChatInput('');
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        aria-label="Send message in live chat channel"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Write a message to channel..."
                        className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                      />
                      <button
                        type="submit"
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white rounded-lg ${accent.bg}`}
                      >
                        <Send className="w-3.5 h-3.5" />
                        Send
                      </button>
                    </form>
                  </div>
                ) : null}

                {/* Template-Specific Interactive Module: Utility Estimator */}
                {state.project.templateCategory === 'utility' ? (
                  <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/70">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Interactive Quote & Cost Calculator
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label htmlFor="util-units" className="block text-slate-600 mb-1">
                          Units / Modules
                        </label>
                        <input
                          id="util-units"
                          type="number"
                          min="1"
                          value={utilityQty}
                          onChange={(e) => setUtilityQty(Math.max(1, Number(e.target.value) || 1))}
                          className="w-full px-2.5 py-1.5 font-mono tabular-nums bg-white border border-slate-200 rounded-md"
                        />
                      </div>
                      <div>
                        <label htmlFor="util-hours" className="block text-slate-600 mb-1">
                          Service Hours
                        </label>
                        <input
                          id="util-hours"
                          type="number"
                          min="1"
                          value={utilityHours}
                          onChange={(e) => setUtilityHours(Math.max(1, Number(e.target.value) || 1))}
                          className="w-full px-2.5 py-1.5 font-mono tabular-nums bg-white border border-slate-200 rounded-md"
                        />
                      </div>
                      <div className="p-2.5 bg-white border border-slate-200 rounded-md flex flex-col justify-center">
                        <span className="text-slate-500">Estimated Total</span>
                        <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                          ${utilityQty * state.project.utilityDefaultRate + utilityHours * 35}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Featured Items Grid */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      {state.project.itemsLabel}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onChangePreviewPage('items')}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      View all ({state.project.items.length})
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {state.project.items.slice(0, 4).map((item) => {
                      const liked = state.project.likedIds.includes(item.id);
                      return (
                        <article
                          key={item.id}
                          className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col"
                        >
                          <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                            <SafeImage
                              src={item.imageUrl}
                              alt={item.title}
                              title={item.title}
                              category={item.category}
                              onRecoveredError={(src) =>
                                onLogRecovery(
                                  'image',
                                  `Unavailable image (${src.slice(0, 32)}) healed with fallback.`
                                )
                              }
                            />
                            <button
                              type="button"
                              onClick={() => onToggleLike(item.id)}
                              aria-label={
                                liked ? `Unsave '${item.title}'` : `Save '${item.title}'`
                              }
                              aria-pressed={liked}
                              className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-white/95 border border-slate-200 flex items-center justify-center text-slate-700 hover:text-rose-600"
                            >
                              <Heart
                                className={`w-4 h-4 ${liked ? 'fill-rose-600 text-rose-600' : ''}`}
                              />
                            </button>
                          </div>

                          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                            <div>
                              <p className="text-[11px] font-medium text-slate-500">
                                {item.category}
                              </p>
                              <div className="flex items-baseline justify-between gap-2 mt-1">
                                <h4 className="text-sm font-semibold text-slate-900">
                                  {item.title}
                                </h4>
                                <span className="text-sm font-semibold font-mono tabular-nums text-slate-900 shrink-0">
                                  ${item.price}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                                {item.specs}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onAddToBag(item.id)}
                              className={`w-full py-2 px-3 text-xs font-medium text-white rounded-lg transition-colors ${accent.bg} ${accent.hoverBg}`}
                            >
                              Add to Flow / Bag
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : null}

            {/* SUBPAGE: CATALOG / ITEMS */}
            {state.previewPage === 'items' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {state.project.itemsLabel}
                    </h3>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {filteredItems.length} items ready
                    </p>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      aria-label="Filter items in generated app"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="Search items..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {filteredItems.map((item) => {
                    const liked = state.project.likedIds.includes(item.id);
                    return (
                      <article
                        key={item.id}
                        className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col"
                      >
                        <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                          <SafeImage
                            src={item.imageUrl}
                            alt={item.title}
                            title={item.title}
                            category={item.category}
                            onRecoveredError={(src) =>
                              onLogRecovery(
                                'image',
                                `Unavailable image (${src.slice(0, 32)}) healed with fallback.`
                              )
                            }
                          />
                          <button
                            type="button"
                            onClick={() => onToggleLike(item.id)}
                            aria-label={liked ? `Unsave '${item.title}'` : `Save '${item.title}'`}
                            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-white/95 border border-slate-200 flex items-center justify-center"
                          >
                            <Heart
                              className={`w-4 h-4 ${liked ? 'fill-rose-600 text-rose-600' : 'text-slate-700'}`}
                            />
                          </button>
                        </div>
                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-medium text-slate-500">{item.category}</p>
                            <div className="flex items-baseline justify-between gap-2 mt-1">
                              <h4 className="text-sm font-semibold text-slate-900">{item.title}</h4>
                              <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                                ${item.price}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-1">{item.specs}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onAddToBag(item.id)}
                            className={`w-full py-2 px-3 text-xs font-medium text-white rounded-lg ${accent.bg} ${accent.hoverBg}`}
                          >
                            Add to Flow / Bag
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* SUBPAGE: CUSTOMER / USER FLOW */}
            {state.previewPage === 'flow' ? (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-7 space-y-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Selected Items & Saved List
                    </h3>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {bagCount} selected · Subtotal ${bagSubtotal}
                    </p>
                  </div>

                  {state.project.bag.length === 0 ? (
                    <div className="p-5 border border-slate-200 rounded-xl bg-slate-50 text-center space-y-2">
                      <p className="text-xs text-slate-600">No items selected yet.</p>
                      <button
                        type="button"
                        onClick={() => onChangePreviewPage('items')}
                        className={`px-3 py-1.5 text-xs font-medium text-white rounded-md ${accent.bg}`}
                      >
                        Browse Items
                      </button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                      {state.project.bag.map((entry) => {
                        const it = state.project.items.find((p) => p.id === entry.itemId);
                        if (!it) return null;
                        return (
                          <li
                            key={entry.itemId}
                            className="p-3 flex items-center justify-between gap-3 bg-white"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {it.title}
                              </p>
                              <p className="text-xs font-mono tabular-nums text-slate-500">
                                ${it.price}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onUpdateBagQty(it.id, -1)}
                                aria-label={`Decrease '${it.title}'`}
                                className="w-7 h-7 flex items-center justify-center border border-slate-200 rounded-md hover:bg-slate-100"
                              >
                                {entry.quantity === 1 ? (
                                  <Trash2 className="w-3.5 h-3.5" />
                                ) : (
                                  <Minus className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <span className="w-6 text-center text-xs font-mono tabular-nums">
                                {entry.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateBagQty(it.id, 1)}
                                aria-label={`Increase '${it.title}'`}
                                className="w-7 h-7 flex items-center justify-center border border-slate-200 rounded-md hover:bg-slate-100"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div>
                    <h4 className="text-xs font-semibold text-slate-700 mb-2">
                      Saved Items ({state.project.likedIds.length})
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {state.project.likedIds.map((id) => {
                        const it = state.project.items.find((p) => p.id === id);
                        if (!it) return null;
                        return (
                          <div
                            key={id}
                            className="p-2.5 border border-slate-200 rounded-lg bg-slate-50 flex items-center justify-between gap-2"
                          >
                            <span className="text-xs font-medium text-slate-900 truncate">
                              {it.title}
                            </span>
                            <button
                              type="button"
                              onClick={() => onAddToBag(it.id)}
                              className="px-2 py-1 text-[11px] font-medium bg-white border border-slate-200 rounded hover:bg-slate-100 shrink-0"
                            >
                              Select
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={handlePlaceOrderSubmit}
                  className="xl:col-span-5 p-4 border border-slate-200 rounded-xl bg-slate-50/70 space-y-3"
                >
                  <h3 className="text-sm font-semibold text-slate-900">
                    Customer / User Details
                  </h3>

                  {flowErrors.selection ? (
                    <p role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded px-2.5 py-1.5">
                      {flowErrors.selection}
                    </p>
                  ) : null}

                  <div>
                    <label htmlFor="flow-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      id="flow-name"
                      type="text"
                      value={state.customerDraft.name}
                      onChange={(e) => onUpdateCustomerDraft({ name: e.target.value })}
                      placeholder="Elena Rostova"
                      className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    {flowErrors.name ? (
                      <p className="text-xs text-rose-600 mt-0.5">{flowErrors.name}</p>
                    ) : null}
                  </div>

                  <div>
                    <label htmlFor="flow-mobile" className="block text-xs font-medium text-slate-700 mb-1">
                      Mobile Number
                    </label>
                    <input
                      id="flow-mobile"
                      type="tel"
                      value={state.customerDraft.mobile}
                      onChange={(e) => onUpdateCustomerDraft({ mobile: e.target.value })}
                      placeholder="+1 (415) 555-0173"
                      className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    {flowErrors.mobile ? (
                      <p className="text-xs text-rose-600 mt-0.5">{flowErrors.mobile}</p>
                    ) : null}
                  </div>

                  <div>
                    <label htmlFor="flow-address" className="block text-xs font-medium text-slate-700 mb-1">
                      Address / Location
                    </label>
                    <textarea
                      id="flow-address"
                      rows={2}
                      value={state.customerDraft.address}
                      onChange={(e) => onUpdateCustomerDraft({ address: e.target.value })}
                      placeholder="742 Hayes St, San Francisco, CA"
                      className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    {flowErrors.address ? (
                      <p className="text-xs text-rose-600 mt-0.5">{flowErrors.address}</p>
                    ) : null}
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                    <span className="text-slate-600">Total</span>
                    <span className="font-bold font-mono tabular-nums text-slate-900">
                      ${bagSubtotal}
                    </span>
                  </div>

                  <button
                    type="submit"
                    className={`w-full py-2 px-4 text-xs font-medium text-white rounded-lg transition-colors ${accent.bg} ${accent.hoverBg}`}
                  >
                    Place Order / Booking
                  </button>

                  {confirmedOrderId ? (
                    <div
                      role="status"
                      className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 space-y-1.5"
                    >
                      <p className="font-medium">
                        Confirmed! ID <span className="font-mono">{confirmedOrderId}</span> saved.
                      </p>
                      <button
                        type="button"
                        onClick={() => onChangePreviewPage('track')}
                        className="underline font-medium"
                      >
                        Track Status & Verify OTP
                      </button>
                    </div>
                  ) : null}
                </form>
              </div>
            ) : null}

            {/* SUBPAGE: OTP LOGIN, LIVE TRACKING & SMART CALLING */}
            {state.previewPage === 'track' ? (
              <div className="space-y-6">
                {/* Mobile SMS & Device Fallback 6-Digit OTP Login */}
                <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/70">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-blue-700" />
                      <h3 className="text-sm font-semibold text-slate-900">
                        Mobile Number OTP Verification
                      </h3>
                    </div>
                    <span className="text-xs text-slate-600">
                      {smsStatus?.smsConfigured
                        ? `Live SMS Active · ${smsStatus.provider}`
                        : 'Live SMS Ready · Device Fallback Active'}
                    </span>
                  </div>

                  {!smsStatus?.smsConfigured ? (
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      Add <span className="font-mono">TWILIO_*</span> or{' '}
                      <span className="font-mono">FAST2SMS_API_KEY</span> in AI Studio Secrets for direct carrier SMS to your phone. Without SMS gateway secrets, OTP uses browser notification &amp; native SMS fallback.
                    </p>
                  ) : null}

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                    <div className="sm:col-span-5">
                      <label htmlFor="otp-mobile-field" className="block text-xs font-medium text-slate-700 mb-1">
                        Mobile Number (with country code)
                      </label>
                      <input
                        id="otp-mobile-field"
                        type="tel"
                        value={otpMobileInput}
                        onChange={(e) => setOtpMobileInput(e.target.value)}
                        placeholder="+91 9876543210"
                        className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <button
                        type="button"
                        disabled={otpSending}
                        onClick={handleRequestOtp}
                        className={`w-full py-2 px-3 text-xs font-medium text-white rounded-lg whitespace-nowrap disabled:opacity-60 ${accent.bg} ${accent.hoverBg}`}
                      >
                        {otpSending ? 'Sending...' : 'Send OTP to Mobile'}
                      </button>
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="otp-code-field" className="block text-xs font-medium text-slate-700 mb-1">
                        6-Digit OTP
                      </label>
                      <input
                        id="otp-code-field"
                        type="text"
                        maxLength={6}
                        value={otpCodeInput}
                        onChange={(e) => setOtpCodeInput(e.target.value)}
                        placeholder="000000"
                        className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        disabled={otpVerifying}
                        onClick={handleVerifyOtp}
                        className="w-full py-2 px-3 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap disabled:opacity-60"
                      >
                        {otpVerifying ? 'Checking...' : 'Verify OTP'}
                      </button>
                    </div>
                  </div>

                  {/* OTP Status / Device Notification & Fallback Banner */}
                  {state.otpSession ? (
                    <div
                      role="status"
                      className={`p-3 border rounded-lg flex items-center justify-between gap-3 flex-wrap text-xs ${
                        state.otpSession.deliveryChannel === 'sms'
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-blue-50 border-blue-200'
                      }`}
                    >
                      <div
                        className={
                          state.otpSession.deliveryChannel === 'sms'
                            ? 'text-emerald-950'
                            : 'text-blue-950'
                        }
                      >
                        {state.otpSession.deliveryChannel === 'sms' ? (
                          <>
                            <span className="font-medium">SMS Sent:</span> Enter the 6-digit OTP delivered to{' '}
                            <span className="font-mono">{state.otpSession.mobile}</span>
                            {state.otpSession.verified ? ' · Verified' : ''}
                          </>
                        ) : (
                          <>
                            <span className="font-medium">Device Fallback OTP:</span> Your 6-digit OTP for{' '}
                            <span className="font-mono">{state.otpSession.mobile}</span> is{' '}
                            <strong className="font-mono text-sm tracking-wider">
                              {state.otpSession.code}
                            </strong>
                            {state.otpSession.verified ? ' · Verified' : ''}
                          </>
                        )}
                      </div>

                      {!state.otpSession.verified ? (
                        <div className="flex items-center gap-2 flex-wrap">
                          {state.otpSession.code ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setOtpCodeInput(state.otpSession!.code!)}
                                className="px-2.5 py-1 font-medium text-blue-900 bg-white border border-blue-200 hover:bg-blue-100 rounded-md whitespace-nowrap"
                              >
                                Auto-Fill OTP
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  showBrowserOtpNotification(
                                    state.otpSession!.mobile,
                                    state.otpSession!.code!
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 font-medium text-blue-900 bg-white border border-blue-200 hover:bg-blue-100 rounded-md whitespace-nowrap"
                              >
                                <Bell className="w-3 h-3" />
                                Notify Device
                              </button>
                              <a
                                href={buildSmsHrefSafe(
                                  state.otpSession.mobile,
                                  `Your ${state.project.appName} OTP is ${state.otpSession.code}`
                                )}
                                className="inline-flex items-center gap-1 px-2.5 py-1 font-medium text-blue-900 bg-white border border-blue-200 hover:bg-blue-100 rounded-md whitespace-nowrap"
                              >
                                <MessageSquare className="w-3 h-3" />
                                Open SMS App
                              </a>
                            </>
                          ) : null}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verified
                        </span>
                      )}
                    </div>
                  ) : null}

                  {otpFeedback ? (
                    <p className="text-xs text-slate-700">{otpFeedback}</p>
                  ) : null}
                </div>

                {/* Live Order / Booking Tracker + Call Fallback */}
                <div className="space-y-4">
                  <div className="flex items-end justify-between gap-3 flex-wrap">
                    <div className="flex-1 min-w-[200px]">
                      <label htmlFor="track-id-input" className="block text-xs font-medium text-slate-700 mb-1">
                        Lookup Tracking ID
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="track-id-input"
                          type="text"
                          value={trackQuery}
                          onChange={(e) => setTrackQuery(e.target.value)}
                          placeholder="ORD-2041"
                          className="flex-1 px-3 py-1.5 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const match = state.orders.find(
                              (o) => o.id.toLowerCase() === trackQuery.trim().toLowerCase()
                            );
                            if (match) onSelectOrder(match.id);
                          }}
                          className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                        >
                          Lookup
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {state.orders.map((ord) => (
                        <button
                          key={ord.id}
                          type="button"
                          onClick={() => {
                            setTrackQuery(ord.id);
                            onSelectOrder(ord.id);
                          }}
                          className={`px-2.5 py-1.5 text-xs font-mono rounded-md border ${
                            trackedOrder?.id === ord.id
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {ord.id}
                        </button>
                      ))}
                    </div>
                  </div>

                  {trackedOrder ? (
                    <div className="border border-slate-200 rounded-xl p-4 space-y-4">
                      <div className="flex items-start justify-between gap-4 flex-wrap border-b border-slate-100 pb-3">
                        <div>
                          <p className="text-xs font-mono text-slate-500">
                            {trackedOrder.id} · {trackedOrder.createdAt}
                          </p>
                          <h4 className="text-base font-semibold text-slate-900 mt-0.5">
                            {trackedOrder.status}
                          </h4>
                          <p className="text-xs text-slate-600 mt-1 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            {trackedOrder.customerName} — {trackedOrder.customerAddress}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-500">Assigned Team</p>
                          <p className="text-sm font-medium text-slate-900">
                            {state.teams.find((t) => t.id === trackedOrder.assignedTeamId)?.name ??
                              'Central Studio Hub'}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-slate-600">
                            Total ${trackedOrder.total}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {STATUS_TIMELINE.map((st, idx) => {
                          const activeIdx = STATUS_TIMELINE.indexOf(trackedOrder.status);
                          const reached = idx <= activeIdx;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => onUpdateOrderStatus(trackedOrder.id, st)}
                              className={`p-2.5 rounded-lg border text-left transition-colors ${
                                reached
                                  ? 'bg-blue-50/70 border-blue-200 text-blue-950'
                                  : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                              }`}
                            >
                              <span className="text-[11px] font-mono tabular-nums">
                                0{idx + 1}
                              </span>
                              <p className="text-xs font-medium mt-1">{st}</p>
                            </button>
                          );
                        })}
                      </div>

                      <SmartCallButton
                        phone={trackedOrder.contactPhone}
                        label="Support & Dispatch"
                        onCallLogged={(summary) => onLogRecovery('call', summary)}
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* SUBPAGE: TWO-TIER ADMIN ROLES */}
            {state.previewPage === 'admin' ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3 flex-wrap pb-3.5 border-b border-slate-200">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {isFullAdmin
                        ? 'Full Admin Control Center'
                        : `Limited Team Admin · ${assignedTeam.name}`}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {isFullAdmin
                        ? 'Full control over all user apps, OTP logs, orders, assignments, and recovery settings.'
                        : `Restricted workspace showing only orders assigned to ${assignedTeam.name}. Main admin controls are hidden.`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => onSetAdminRole('full_admin')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                          isFullAdmin ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                        }`}
                      >
                        <Shield className="w-3.5 h-3.5" />
                        Full Admin
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetAdminRole('limited_admin')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                          !isFullAdmin ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        Limited Admin
                      </button>
                    </div>

                    {!isFullAdmin ? (
                      <select
                        aria-label="Limited Admin Assigned Team"
                        value={state.assignedTeamId}
                        onChange={(e) => onSetAdminRole('limited_admin', e.target.value)}
                        className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                      >
                        {state.teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </div>
                </div>

                {/* Orders / Assignments Table */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-700">
                    {isFullAdmin ? 'All Workspace Orders & Assignments' : `${assignedTeam.name} Queue`}
                  </h4>
                  {visibleAdminOrders.length === 0 ? (
                    <div className="p-6 text-center border border-slate-200 rounded-xl bg-slate-50 text-xs text-slate-600">
                      No orders assigned to {assignedTeam.name}. Switch to Full Admin to assign orders.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th className="py-2 px-3 font-semibold">ID</th>
                            <th className="py-2 px-3 font-semibold">Customer</th>
                            <th className="py-2 px-3 font-semibold text-right">Total</th>
                            <th className="py-2 px-3 font-semibold">Assigned Team</th>
                            <th className="py-2 px-3 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {visibleAdminOrders.map((ord) => {
                            const tObj = state.teams.find((t) => t.id === ord.assignedTeamId);
                            return (
                              <tr key={ord.id} className="hover:bg-slate-50/70">
                                <td className="py-2.5 px-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                                  {ord.id}
                                </td>
                                <td className="py-2.5 px-3">
                                  <p className="font-medium text-slate-900">{ord.customerName}</p>
                                  <p className="text-[11px] text-slate-500 truncate max-w-[160px]">
                                    {ord.customerAddress}
                                  </p>
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                                  ${ord.total}
                                </td>
                                <td className="py-2.5 px-3">
                                  {isFullAdmin ? (
                                    <select
                                      aria-label={`Assign team for ${ord.id}`}
                                      value={ord.assignedTeamId}
                                      onChange={(e) => onAssignOrderTeam(ord.id, e.target.value)}
                                      className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-md"
                                    >
                                      {state.teams.map((t) => (
                                        <option key={t.id} value={t.id}>
                                          {t.name}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span className="font-medium text-slate-700">
                                      {tObj?.name ?? 'Assigned Team'}
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3">
                                  <select
                                    aria-label={`Status for ${ord.id}`}
                                    value={ord.status}
                                    onChange={(e) =>
                                      onUpdateOrderStatus(ord.id, e.target.value as RecordStatus)
                                    }
                                    className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-md"
                                  >
                                    {STATUS_TIMELINE.map((st) => (
                                      <option key={st} value={st}>
                                        {st}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* FULL ADMIN ONLY SECTIONS (Completely hidden for Limited Admin) */}
                {isFullAdmin ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                    <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                      <h4 className="text-xs font-semibold text-slate-900">
                        All User Apps ({state.allUserApps.length})
                      </h4>
                      <ul className="space-y-1.5 text-xs">
                        {state.allUserApps.map((app) => (
                          <li
                            key={app.id}
                            className="flex items-center justify-between gap-2 py-1.5 px-2.5 bg-slate-50 rounded-md"
                          >
                            <span className="font-medium text-slate-800 truncate">
                              {app.appName} · <span className="capitalize text-slate-500">{app.category}</span>
                            </span>
                            <span className="font-mono tabular-nums text-slate-600 shrink-0">
                              {app.ordersCount} orders
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                      <h4 className="text-xs font-semibold text-slate-900">
                        In-App OTP Logs ({state.otpLogs.length})
                      </h4>
                      <ul className="space-y-1.5 text-xs max-h-32 overflow-y-auto">
                        {state.otpLogs.map((log) => (
                          <li
                            key={log.id}
                            className="flex items-center justify-between gap-2 py-1.5 px-2.5 bg-slate-50 rounded-md font-mono"
                          >
                            <span className="truncate text-slate-800">
                              {log.mobile} · {log.code}
                            </span>
                            <span className="text-slate-500 shrink-0">{log.status}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="md:col-span-2 border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3 flex-wrap bg-slate-50/60">
                      <div>
                        <h4 className="text-xs font-semibold text-slate-900">
                          Self-Healing Diagnostics
                        </h4>
                        <p className="text-xs text-slate-500">
                          Verify broken route recovery and image error fallback without crashes.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={onTriggerBrokenRouteTest}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:bg-slate-100 rounded-md"
                        >
                          <ShieldAlert className="w-3.5 h-3.5 text-slate-500" />
                          Test Broken Route
                        </button>
                        <button
                          type="button"
                          onClick={onTriggerBrokenImageTest}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:bg-slate-100 rounded-md"
                        >
                          <ShieldAlert className="w-3.5 h-3.5 text-slate-500" />
                          Test Broken Image
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
          </div>
        </div>
      ) : null}

      {/* MODE 2: GENERATED SINGLE-FILE CODE */}
      {state.rightMode === 'code' ? (
        <div className="p-5 space-y-4 bg-[#121620] text-slate-100">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-base font-semibold text-white">
                Complete Single-File App Code
              </h3>
              <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                {generatedHtml.split('\n').length} lines · HTML/CSS/JS synced live with your app
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-white/[0.05] border border-white/10 hover:bg-white/[0.1] rounded-lg transition-colors"
              >
                {codeCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copied Code
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Code
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadHtml}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download HTML
              </button>
            </div>
          </div>

          <pre className="p-4 bg-[#080A0F] border border-white/[0.08] text-slate-100 rounded-xl text-xs font-mono overflow-x-auto max-h-[540px] leading-relaxed">
            <code>{generatedHtml}</code>
          </pre>
        </div>
      ) : null}

      {/* MODE 3: 1-CLICK ANDROID APK & PLAY STORE READY EXPORT */}
      {state.rightMode === 'export' ? (
        <div className="p-5 space-y-5 bg-[#121620] text-slate-100">
          <div className="flex items-start justify-between gap-4 flex-wrap pb-4 border-b border-white/[0.08]">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="w-12 h-12 rounded-xl border border-white/15 bg-[#0B0D13] overflow-hidden shrink-0 [&>svg]:w-full [&>svg]:h-full"
                aria-hidden="true"
                dangerouslySetInnerHTML={{
                  __html:
                    exportFiles.find((f) => f.path === 'web/icon.svg')?.content ?? '',
                }}
              />
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-white">
                  Android APK & Play Store Export Package
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Includes standalone HTML app, PWA manifest, offline service worker, Android Kotlin WebView, Gradle config, and Play Store checklist.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadAndroidZip}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Package className="w-4 h-4" />
              Download Export Package (.zip)
            </button>
          </div>

          {exportStatusNote ? (
            <p
              role="status"
              className="text-xs text-emerald-200 bg-emerald-950/60 border border-emerald-500/30 rounded-lg px-3 py-2"
            >
              {exportStatusNote}
            </p>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-5 min-w-0 space-y-1.5">
              <p className="text-xs font-semibold text-slate-300 mb-2">
                Generated Package Files ({exportFiles.length})
              </p>
              {exportFiles.map((file) => {
                const active = file.path === selectedExportFile.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedExportPath(file.path)}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors ${
                      active
                        ? 'bg-white text-slate-900 border-white'
                        : 'bg-white/[0.03] text-slate-200 border-white/[0.08] hover:bg-white/[0.07]'
                    }`}
                  >
                    <p className="font-mono font-medium truncate">{file.path}</p>
                    <p
                      className={`text-[11px] truncate mt-0.5 ${
                        active ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      {file.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 min-w-0 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-medium text-slate-300 truncate">
                  {selectedExportFile.path}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      selectedExportFile.path.split('/').pop() || 'file.txt',
                      selectedExportFile.content,
                      'text/plain;charset=utf-8'
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-200 bg-white/[0.06] border border-white/10 hover:bg-white/[0.12] rounded-md whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download File
                </button>
              </div>
              <pre className="p-4 bg-[#080A0F] border border-white/[0.08] text-slate-100 rounded-xl text-xs font-mono overflow-x-auto max-h-[420px] leading-relaxed">
                <code>{selectedExportFile.content}</code>
              </pre>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
