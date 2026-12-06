import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Heart,
  ImagePlus,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  Shield,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import {
  ACCENT_THEMES,
  LEVEL_EXERCISES,
  parseQuickLineItem,
  STARTER_TEMPLATES,
} from '../lib/appGenerator';
import { filterOrdersForRole } from '../lib/recoveryAndOtp';
import {
  AccentPreset,
  AdminRole,
  AppCategory,
  AppItem,
  PlatformState,
  RecordStatus,
} from '../lib/types';
import { SmartCallButton } from './SmartCallButton';

interface BuilderLeftPaneProps {
  state: PlatformState;
  onPromptChange: (val: string) => void;
  onGenerateApp: (prompt: string, forcedCategory?: AppCategory) => void;
  onSelectLevel: (level: number) => void;
  onAutoBuildLevel: (level: number) => void;
  onToggleCompleteLevel: (level: number) => void;
  onUpdateProject: (patch: Partial<PlatformState['project']>) => void;
  onAddItem: (item: Omit<AppItem, 'id'>) => void;
  onDeleteItem: (itemId: string) => void;
  onAddToBag: (itemId: string) => void;
  onPrefillCustomer: () => void;
  onSelectOrder: (orderId: string) => void;
  onAdvanceOrderStatus: (orderId: string, next?: RecordStatus) => void;
  onSetAdminRole: (role: AdminRole, teamId?: string) => void;
  onLogRecovery: (kind: 'route' | 'storage' | 'image' | 'call' | 'otp' | 'action', msg: string) => void;
  onResetWorkspace: () => void;
}

export function BuilderLeftPane({
  state,
  onPromptChange,
  onGenerateApp,
  onSelectLevel,
  onAutoBuildLevel,
  onToggleCompleteLevel,
  onUpdateProject,
  onAddItem,
  onDeleteItem,
  onAddToBag,
  onPrefillCustomer,
  onSelectOrder,
  onAdvanceOrderStatus,
  onSetAdminRole,
  onLogRecovery,
  onResetWorkspace,
}: BuilderLeftPaneProps) {
  const accent = ACCENT_THEMES[state.project.accent];
  const currentExercise =
    LEVEL_EXERCISES.find((l) => l.level === state.activeLevel) ?? LEVEL_EXERCISES[0];
  const isCompleted = state.completedLevels.includes(currentExercise.level);
  const completedCount = state.completedLevels.filter((n) => n >= 1 && n <= 5).length;
  const progressPct = Math.round((completedCount / LEVEL_EXERCISES.length) * 100);

  // Level 2 concise controls (manual form expands cleanly on demand so default view stays airy)
  const [showManualForm, setShowManualForm] = useState(false);
  const [quickLine, setQuickLine] = useState(
    'Organic Matcha Tin | $38 | Pantry · 100g ceremonial'
  );
  const [itemTitle, setItemTitle] = useState('');
  const [itemPrice, setItemPrice] = useState('48');
  const [itemCategory, setItemCategory] = useState('Featured');
  const [itemSpecs, setItemSpecs] = useState('');
  const [itemImage, setItemImage] = useState('');
  const [itemStatusMsg, setItemStatusMsg] = useState<string | null>(null);

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onGenerateApp(state.promptInput);
  };

  const handleParseQuickLine = () => {
    const parsed = parseQuickLineItem(quickLine);
    if (!parsed) {
      setItemStatusMsg('Enter a line like "Item Name | $38 | Category · Specs".');
      return;
    }
    setItemTitle(parsed.title);
    setItemPrice(String(parsed.price));
    setItemCategory(parsed.category);
    setItemSpecs(parsed.specs);
    setShowManualForm(true);
    setItemStatusMsg(`Parsed "${parsed.title}" ($${parsed.price}).`);
  };

  const handleQuickAddDirect = () => {
    const parsed = parseQuickLineItem(quickLine);
    if (!parsed) {
      setItemStatusMsg('Enter a quick one-line item first.');
      return;
    }
    onAddItem({
      title: parsed.title,
      price: parsed.price,
      category: parsed.category,
      specs: parsed.specs,
      imageUrl: itemImage.trim(),
      active: true,
    });
    setItemStatusMsg(`Added "${parsed.title}" live to preview.`);
  };

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      onLogRecovery(
        'image',
        `Photo "${file.name}" exceeded 1.5MB local storage limit; kept safe studio fallback.`
      );
      setItemStatusMsg('File over 1.5MB — safe fallback thumbnail applied.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setItemImage(reader.result);
        setShowManualForm(true);
        setItemStatusMsg(`Attached "${file.name}" for live preview.`);
      }
    };
    reader.onerror = () => {
      onLogRecovery('image', 'Photo reader interrupted; recovered without crash.');
    };
    reader.readAsDataURL(file);
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const t = itemTitle.trim();
    const p = Number(itemPrice);
    if (!t) {
      setItemStatusMsg('Enter an item title before adding.');
      return;
    }
    if (!Number.isFinite(p) || p <= 0) {
      setItemStatusMsg('Enter a valid price above $0.');
      return;
    }
    onAddItem({
      title: t,
      price: Math.round(p * 100) / 100,
      category: itemCategory.trim() || 'Featured',
      specs: itemSpecs.trim() || 'Ready for customer selection',
      imageUrl: itemImage.trim(),
      active: true,
    });
    setItemTitle('');
    setItemSpecs('');
    setItemImage('');
    setItemStatusMsg(`Published "${t}" to your live app.`);
  };

  const selectedOrder =
    state.orders.find((o) => o.id === state.activeOrderId) ?? state.orders[0];

  const scopedOrders = filterOrdersForRole(
    state.orders,
    state.adminRole,
    state.assignedTeamId
  );

  return (
    <aside
      aria-label="Prompt and Level Exercise Builder"
      className="bg-[#121620] border border-white/[0.08] rounded-2xl flex flex-col justify-between overflow-hidden lg:min-h-[calc(100vh-110px)]"
    >
      {/* Top & Scrollable Guided Level Section */}
      <div className="p-5 space-y-5 flex-1">
        {/* Progress Header */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-400 tabular-nums">
                Guided Builder · {completedCount} of {LEVEL_EXERCISES.length} levels ({progressPct}%)
              </p>
              <h2 className="text-base font-semibold text-white mt-0.5">
                Level {currentExercise.level} · {currentExercise.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onResetWorkspace}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Exercise completion progress"
            className="w-full h-1.5 bg-white/[0.07] rounded-full overflow-hidden"
          >
            <div
              className="h-full bg-blue-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <nav aria-label="Exercise Levels" className="grid grid-cols-5 gap-1.5">
            {LEVEL_EXERCISES.map((lvl) => {
              const active = lvl.level === state.activeLevel;
              const done = state.completedLevels.includes(lvl.level);
              return (
                <button
                  key={lvl.level}
                  type="button"
                  onClick={() => onSelectLevel(lvl.level)}
                  aria-current={active ? 'step' : undefined}
                  className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-xs font-medium transition-colors ${
                    active
                      ? 'bg-blue-600 text-white border-blue-500'
                      : done
                        ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25 hover:bg-emerald-500/15'
                        : 'bg-white/[0.03] text-slate-300 border-white/[0.07] hover:bg-white/[0.07]'
                  }`}
                >
                  <span className="font-semibold tabular-nums">L{lvl.level}</span>
                  <span className="text-[10px] opacity-80 mt-0.5">
                    {done ? 'Done' : active ? 'Active' : 'Step'}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Concise Exercise Checklist + Primary Level Actions */}
        <div className="pt-4 border-t border-white/[0.08] space-y-3">
          <p className="text-xs text-slate-400">{currentExercise.subtitle}</p>
          <ul className="space-y-2">
            {currentExercise.tasks.map((task, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                {isCompleted ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                )}
                <span>{task}</span>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2 pt-1 flex-wrap">
            <button
              type="button"
              onClick={() => onAutoBuildLevel(currentExercise.level)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              Auto-Build This Level
            </button>

            <button
              type="button"
              onClick={() => onToggleCompleteLevel(currentExercise.level)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                isCompleted
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                  : 'bg-white/[0.04] text-slate-200 border-white/10 hover:bg-white/[0.08]'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              {isCompleted ? 'Completed' : 'Mark Complete'}
            </button>
          </div>
        </div>

        {/* Sleek Level-Specific Controls (Zero Heavy Form Walls) */}
        <div className="pt-4 border-t border-white/[0.08] space-y-3.5">
          {currentExercise.level === 1 ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="builder-app-name"
                    className="block text-[11px] font-medium text-slate-400 mb-1"
                  >
                    App / Website Name
                  </label>
                  <input
                    id="builder-app-name"
                    type="text"
                    value={state.project.appName}
                    onChange={(e) => onUpdateProject({ appName: e.target.value })}
                    className="w-full px-3 py-2 text-xs text-white bg-white/[0.04] border border-white/10 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <span className="block text-[11px] font-medium text-slate-400 mb-1">
                    Hero Showcase
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject({ showHero: !state.project.showHero })
                    }
                    className="w-full py-2 px-3 text-xs font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 rounded-lg transition-colors text-left"
                  >
                    {state.project.showHero ? 'Hero Visible (Hide)' : 'Hero Hidden (Show)'}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="builder-tagline"
                  className="block text-[11px] font-medium text-slate-400 mb-1"
                >
                  Brand Tagline
                </label>
                <input
                  id="builder-tagline"
                  type="text"
                  value={state.project.tagline}
                  onChange={(e) => onUpdateProject({ tagline: e.target.value })}
                  className="w-full px-3 py-2 text-xs text-white bg-white/[0.04] border border-white/10 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <span className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Accent Theme
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(ACCENT_THEMES) as AccentPreset[]).map((key) => {
                    const tok = ACCENT_THEMES[key];
                    const selected = state.project.accent === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onUpdateProject({ accent: key })}
                        className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                          selected
                            ? 'bg-white text-slate-900 border-white'
                            : 'bg-white/[0.03] text-slate-300 border-white/10 hover:bg-white/[0.07]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0 ring-1 ring-white/30"
                          style={{ backgroundColor: tok.hex }}
                        />
                        <span className="truncate">{tok.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {currentExercise.level === 2 ? (
            <div className="space-y-3">
              <div className="space-y-2">
                <label
                  htmlFor="quick-autofill-line"
                  className="block text-[11px] font-medium text-slate-400"
                >
                  One-Line Quick Auto-Fill
                </label>
                <input
                  id="quick-autofill-line"
                  type="text"
                  value={quickLine}
                  onChange={(e) => setQuickLine(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono text-slate-100 bg-white/[0.04] border border-white/10 rounded-lg focus:outline-none focus:border-blue-500"
                />
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleQuickAddDirect}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Quick Add Line
                  </button>
                  <button
                    type="button"
                    onClick={handleParseQuickLine}
                    className="px-3 py-1.5 text-xs font-medium text-slate-300 bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 rounded-lg transition-colors"
                  >
                    Parse into Form
                  </button>
                  <label
                    htmlFor="l2-photo-upload"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 rounded-lg cursor-pointer transition-colors"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    Upload Photo
                  </label>
                  <input
                    id="l2-photo-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleUploadPhoto}
                    className="sr-only"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowManualForm((p) => !p)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
              >
                {showManualForm ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    Hide Custom Item Form
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    Edit Title / Price / Image URL
                  </>
                )}
              </button>

              {showManualForm ? (
                <form
                  onSubmit={handleManualAdd}
                  className="p-3 bg-white/[0.03] border border-white/[0.08] rounded-xl space-y-2.5"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      id="l2-item-title"
                      aria-label="Title"
                      type="text"
                      value={itemTitle}
                      onChange={(e) => setItemTitle(e.target.value)}
                      placeholder="Item title"
                      className="px-2.5 py-1.5 text-xs text-white bg-white/[0.04] border border-white/10 rounded-lg"
                    />
                    <input
                      id="l2-item-price"
                      aria-label="Price ($)"
                      type="number"
                      min="1"
                      step="0.01"
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      placeholder="48"
                      className="px-2.5 py-1.5 text-xs font-mono tabular-nums text-white bg-white/[0.04] border border-white/10 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      id="l2-item-cat"
                      aria-label="Category"
                      type="text"
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value)}
                      placeholder="Category"
                      className="px-2.5 py-1.5 text-xs text-white bg-white/[0.04] border border-white/10 rounded-lg"
                    />
                    <input
                      id="l2-item-url"
                      aria-label="Image URL (auto-heals if broken)"
                      type="text"
                      value={itemImage}
                      onChange={(e) => setItemImage(e.target.value)}
                      placeholder="Image URL"
                      className="px-2.5 py-1.5 text-xs text-white bg-white/[0.04] border border-white/10 rounded-lg"
                    />
                  </div>
                  <input
                    id="l2-item-specs"
                    aria-label="Specs / Description"
                    type="text"
                    value={itemSpecs}
                    onChange={(e) => setItemSpecs(e.target.value)}
                    placeholder="Specifications or description"
                    className="w-full px-2.5 py-1.5 text-xs text-white bg-white/[0.04] border border-white/10 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="w-full py-2 px-3 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
                  >
                    Add to Live App
                  </button>
                </form>
              ) : null}

              {itemStatusMsg ? (
                <p role="status" className="text-xs text-blue-300 bg-blue-500/10 border border-blue-500/20 rounded-lg px-3 py-2">
                  {itemStatusMsg}
                </p>
              ) : null}

              <ul className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                {state.project.items.map((it) => (
                  <li
                    key={it.id}
                    className="flex items-center justify-between gap-2 text-xs px-3 py-1.5 bg-white/[0.03] border border-white/[0.07] rounded-lg"
                  >
                    <span className="truncate text-slate-200">
                      {it.title} · <span className="font-mono tabular-nums text-slate-400">${it.price}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(it.id)}
                      aria-label={`Delete '${it.title}'`}
                      className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {currentExercise.level === 3 ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 bg-white/[0.03] border border-white/[0.08] rounded-xl">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <Heart className="w-3.5 h-3.5" />
                    <span>Saved Items</span>
                  </div>
                  <p className="text-lg font-semibold tabular-nums text-white mt-1">
                    {state.project.likedIds.length}
                  </p>
                </div>
                <div className="p-3 bg-white/[0.03] border border-white/[0.08] rounded-xl">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Selected Bag</span>
                  </div>
                  <p className="text-lg font-semibold tabular-nums text-white mt-1">
                    {state.project.bag.reduce((s, b) => s + b.quantity, 0)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    if (state.project.items[0]) onAddToBag(state.project.items[0].id);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 rounded-lg"
                >
                  Add First Item to Flow
                </button>
                <button
                  type="button"
                  onClick={onPrefillCustomer}
                  className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 rounded-lg"
                >
                  Prefill Sample Customer
                </button>
              </div>
            </div>
          ) : null}

          {currentExercise.level === 4 ? (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="l4-order-select"
                  className="block text-[11px] font-medium text-slate-400 mb-1"
                >
                  Active Order / Booking ID
                </label>
                <select
                  id="l4-order-select"
                  value={selectedOrder?.id ?? ''}
                  onChange={(e) => onSelectOrder(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono text-white bg-[#0B0D13] border border-white/10 rounded-lg"
                >
                  {state.orders.map((ord) => (
                    <option key={ord.id} value={ord.id}>
                      {ord.id} — {ord.customerName} ({ord.status})
                    </option>
                  ))}
                </select>
              </div>

              {selectedOrder ? (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs bg-white/[0.03] border border-white/[0.08] rounded-lg px-3 py-2">
                    <span className="text-slate-300">
                      Status: <strong className="text-white">{selectedOrder.status}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onAdvanceOrderStatus(selectedOrder.id)}
                      className="px-2.5 py-1 font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md"
                    >
                      Advance Status
                    </button>
                  </div>

                  <div className="rounded-xl overflow-hidden bg-white text-slate-900">
                    <SmartCallButton
                      phone={selectedOrder.contactPhone}
                      label={`Team Dispatch (${selectedOrder.id})`}
                      onCallLogged={(summary) => onLogRecovery('call', summary)}
                    />
                  </div>
                </>
              ) : null}
            </div>
          ) : null}

          {currentExercise.level === 5 ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-white/[0.04] border border-white/[0.08] rounded-xl">
                <button
                  type="button"
                  onClick={() => onSetAdminRole('full_admin')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-lg transition-colors ${
                    state.adminRole === 'full_admin'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  Full Admin
                </button>
                <button
                  type="button"
                  onClick={() => onSetAdminRole('limited_admin')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-lg transition-colors ${
                    state.adminRole === 'limited_admin'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  Limited Admin
                </button>
              </div>

              {state.adminRole === 'limited_admin' ? (
                <div>
                  <label
                    htmlFor="l5-team-select"
                    className="block text-[11px] font-medium text-slate-400 mb-1"
                  >
                    Assigned Shop / Team Workspace
                  </label>
                  <select
                    id="l5-team-select"
                    value={state.assignedTeamId}
                    onChange={(e) => onSetAdminRole('limited_admin', e.target.value)}
                    className="w-full px-3 py-2 text-xs text-white bg-[#0B0D13] border border-white/10 rounded-lg"
                  >
                    {state.teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.location})
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className="p-3 bg-white/[0.03] border border-white/[0.08] rounded-xl text-xs text-slate-300 space-y-1">
                <div className="flex items-center gap-1.5 font-medium text-white">
                  <Layers className="w-3.5 h-3.5 text-blue-400" />
                  <span>
                    {state.adminRole === 'full_admin'
                      ? 'Full Admin: All User Apps, OTP Logs & Assignments'
                      : 'Limited Shop/Team Admin: Scoped Queue Only'}
                  </span>
                </div>
                <p className="tabular-nums text-slate-400">
                  Visible records on right: {scopedOrders.length} of {state.orders.length}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Bottom Docked Lovable-Style Prompt & Starter Template Rail */}
      <div className="p-4 bg-[#0E1119] border-t border-white/[0.08] space-y-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {STARTER_TEMPLATES.map((tpl) => {
            const active = state.project.templateCategory === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  onPromptChange(tpl.defaultPrompt);
                  onGenerateApp(tpl.defaultPrompt, tpl.id);
                }}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-600 text-white border-blue-500'
                    : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {tpl.label}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={handlePromptSubmit}
          className="bg-[#161B26] border border-white/10 focus-within:border-blue-500/70 rounded-xl p-2.5 space-y-2 transition-colors"
        >
          <label htmlFor="app-prompt-input" className="sr-only">
            Describe your app or website idea
          </label>
          <textarea
            id="app-prompt-input"
            rows={2}
            value={state.promptInput}
            onChange={(e) => onPromptChange(e.target.value)}
            placeholder="Describe any app or website to build live..."
            className="w-full bg-transparent text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none resize-none px-1"
          />

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400 capitalize px-1">
              {accent.label} · {state.project.templateCategory}
            </span>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
            >
              Generate Live App
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </aside>
  );
}
