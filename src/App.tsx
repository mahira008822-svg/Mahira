import { useCallback, useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { BuilderLeftPane } from './components/BuilderLeftPane';
import { BuilderRightPane } from './components/BuilderRightPane';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RecoveryBanner } from './components/RecoveryBanner';
import { StudioLogo } from './components/StudioLogo';
import {
  ACCENT_THEMES,
  createFullDemoPlatformState,
  createInitialPlatformState,
  generateAppFromPrompt,
  LEVEL_EXERCISES,
  STUDIO_ASSETS,
} from './lib/appGenerator';
import {
  createOrderFromDraft,
  loadPlatformStateSafe,
  makeRecoveryEvent,
  parseHashRouteSafe,
  savePlatformStateSafe,
  STATUS_TIMELINE,
} from './lib/recoveryAndOtp';
import {
  AdminRole,
  AppCategory,
  AppItem,
  CustomerDraft,
  OtpLogEntry,
  OtpSession,
  PlatformState,
  PreviewPage,
  RecordStatus,
  RecoveryEvent,
  RightPanelMode,
} from './lib/types';

function bootstrapPlatformState(): PlatformState {
  const { state, events } = loadPlatformStateSafe();
  if (typeof window !== 'undefined' && window.location.hash) {
    const parsed = parseHashRouteSafe(window.location.hash);
    if (!parsed.valid && parsed.recoveredFrom) {
      window.history.replaceState(null, '', '#/home');
      return {
        ...state,
        rightMode: 'preview',
        previewPage: 'home',
        recoveryLog: [
          makeRecoveryEvent(
            'route',
            `Recovered unknown route "${parsed.recoveredFrom}" -> restored Home preview.`
          ),
          ...events,
          ...state.recoveryLog,
        ].slice(0, 12),
      };
    }
    return {
      ...state,
      rightMode: parsed.rightMode ?? state.rightMode,
      previewPage: parsed.previewPage ?? state.previewPage,
      activeLevel: parsed.level ?? state.activeLevel,
      recoveryLog: [...events, ...state.recoveryLog].slice(0, 12),
    };
  }
  return {
    ...state,
    recoveryLog: [...events, ...state.recoveryLog].slice(0, 12),
  };
}

export default function App() {
  const [state, setState] = useState<PlatformState>(bootstrapPlatformState);
  const [mobileView, setMobileView] = useState<'both' | 'builder' | 'output'>('both');

  const logRecovery = useCallback(
    (kind: RecoveryEvent['kind'], message: string) => {
      const ev = makeRecoveryEvent(kind, message);
      setState((prev) => ({
        ...prev,
        recoveryLog: [ev, ...prev.recoveryLog].slice(0, 12),
      }));
    },
    []
  );

  // Persist platform state automatically across page refreshes
  useEffect(() => {
    const err = savePlatformStateSafe(state);
    if (err) {
      setState((prev) => {
        if (prev.recoveryLog[0]?.message === err.message) return prev;
        return { ...prev, recoveryLog: [err, ...prev.recoveryLog].slice(0, 12) };
      });
    }
  }, [state]);

  // Self-healing hash route listener (never shows 404)
  useEffect(() => {
    const onHash = () => {
      const parsed = parseHashRouteSafe(window.location.hash);
      if (!parsed.valid && parsed.recoveredFrom) {
        window.history.replaceState(null, '', '#/home');
        setState((prev) => ({
          ...prev,
          rightMode: 'preview',
          previewPage: 'home',
          recoveryLog: [
            makeRecoveryEvent(
              'route',
              `Recovered unknown route "${parsed.recoveredFrom}" -> restored Home preview.`
            ),
            ...prev.recoveryLog,
          ].slice(0, 12),
        }));
        return;
      }
      setState((prev) => ({
        ...prev,
        rightMode: parsed.rightMode ?? prev.rightMode,
        previewPage: parsed.previewPage ?? prev.previewPage,
        activeLevel: parsed.level ?? prev.activeLevel,
      }));
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Silent global error listeners
  useEffect(() => {
    const handleErr = (e: ErrorEvent) => {
      e.preventDefault();
      logRecovery('action', `Auto-recovered runtime fault: ${e.message || 'Unknown error'}`);
    };
    const handleRej = (e: PromiseRejectionEvent) => {
      e.preventDefault();
      logRecovery('action', 'Auto-recovered async rejection without interrupting builder.');
    };
    window.addEventListener('error', handleErr);
    window.addEventListener('unhandledrejection', handleRej);
    return () => {
      window.removeEventListener('error', handleErr);
      window.removeEventListener('unhandledrejection', handleRej);
    };
  }, [logRecovery]);

  const handleGenerateApp = (promptText: string, forcedCategory?: AppCategory) => {
    const generated = generateAppFromPrompt(promptText, forcedCategory);
    setState((prev) => ({
      ...prev,
      rightMode: 'preview',
      previewPage: 'home',
      project: generated,
      allUserApps: [
        {
          id: generated.id,
          appName: generated.appName,
          category: generated.templateCategory,
          updatedAt: 'Just now',
          ordersCount: prev.orders.length,
        },
        ...prev.allUserApps.filter((a) => a.id !== generated.id),
      ],
    }));
  };

  const handleSelectLevel = (level: number) => {
    const def = LEVEL_EXERCISES.find((l) => l.level === level);
    setState((prev) => ({
      ...prev,
      activeLevel: level,
      rightMode: 'preview',
      previewPage: def?.targetPage ?? prev.previewPage,
    }));
  };

  const handleAutoBuildLevel = (level: number) => {
    setState((prev) => {
      if (level === 1) {
        return {
          ...prev,
          rightMode: 'preview',
          previewPage: 'home',
          project: {
            ...prev.project,
            showHero: true,
            appName: prev.project.appName.trim() || 'Atelier Goods',
          },
        };
      }
      if (level === 2) {
        const extraItem: AppItem = {
          id: `item-auto-${Date.now().toString(36)}`,
          title: 'Artisan Matcha & Ceramic Set',
          category: 'Studio Edition',
          price: 62,
          specs: 'Hand-glazed bowl · bamboo whisk · ceremonial pouch',
          imageUrl: STUDIO_ASSETS.productCraft,
          active: true,
        };
        return {
          ...prev,
          rightMode: 'preview',
          previewPage: 'items',
          project: {
            ...prev.project,
            items: [extraItem, ...prev.project.items],
          },
        };
      }
      if (level === 3) {
        const firstId = prev.project.items[0]?.id;
        return {
          ...prev,
          rightMode: 'preview',
          previewPage: 'flow',
          project: {
            ...prev.project,
            likedIds:
              prev.project.likedIds.length > 0
                ? prev.project.likedIds
                : firstId
                  ? [firstId]
                  : [],
            bag:
              prev.project.bag.length > 0
                ? prev.project.bag
                : firstId
                  ? [{ itemId: firstId, quantity: 1 }]
                  : [],
          },
          customerDraft: {
            name: prev.customerDraft.name || 'Elena Rostova',
            mobile: prev.customerDraft.mobile || '+1 (415) 555-0173',
            address: prev.customerDraft.address || '742 Hayes St, San Francisco, CA',
          },
        };
      }
      if (level === 4) {
        return {
          ...prev,
          rightMode: 'preview',
          previewPage: 'track',
          activeOrderId: prev.activeOrderId || prev.orders[0]?.id || '',
        };
      }
      return {
        ...prev,
        rightMode: 'preview',
        previewPage: 'admin',
      };
    });
  };

  const handleToggleCompleteLevel = (level: number) => {
    setState((prev) => {
      const exists = prev.completedLevels.includes(level);
      const next = exists
        ? prev.completedLevels.filter((n) => n !== level)
        : [...prev.completedLevels, level].sort((a, b) => a - b);
      return { ...prev, completedLevels: next };
    });
  };

  const handleFillDemoData = () => {
    const demo = createFullDemoPlatformState();
    setState((prev) => ({
      ...demo,
      activeLevel: prev.activeLevel,
      recoveryLog: prev.recoveryLog,
    }));
  };

  const handleResetWorkspace = () => {
    const fresh = createInitialPlatformState();
    setState(fresh);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#/home');
    }
  };

  const handlePlaceOrder = (): { ok: boolean; orderId?: string } => {
    const created = createOrderFromDraft({
      draft: state.customerDraft,
      bag: state.project.bag,
      items: state.project.items,
      existingOrders: state.orders,
      teams: state.teams,
      preferredTeamId: state.assignedTeamId,
    });
    setState((prev) => ({
      ...prev,
      orders: [created, ...prev.orders],
      activeOrderId: created.id,
      project: { ...prev.project, bag: [] },
    }));
    return { ok: true, orderId: created.id };
  };

  const accent = ACCENT_THEMES[state.project.accent];

  return (
    <ErrorBoundary onAutoHeal={(msg) => logRecovery('action', msg)}>
      <div className="min-h-screen bg-[#0B0D13] text-slate-100 flex flex-col">
        {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
        <header className="bg-[#10131C]/90 border-b border-white/[0.08]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-8">
            <a
              href="#/home"
              onClick={(e) => {
                e.preventDefault();
                setState((prev) => ({ ...prev, rightMode: 'preview', previewPage: 'home' }));
              }}
              className="flex items-center gap-2.5 text-base font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0"
            >
              <StudioLogo accentColor={accent.hex} size={24} />
              <span>ForgeCraft Studio</span>
            </a>

            <nav
              aria-label="Builder Levels"
              className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-400"
            >
              {LEVEL_EXERCISES.map((lvl) => (
                <button
                  key={lvl.level}
                  type="button"
                  onClick={() => handleSelectLevel(lvl.level)}
                  className={`hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                    state.activeLevel === lvl.level ? 'text-white underline' : ''
                  }`}
                >
                  L{lvl.level} {lvl.title.split(',')[0].split('&')[0].trim()}
                </button>
              ))}
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={handleFillDemoData}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Layers className="w-3.5 h-3.5" />
                Fill Demo Data
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-4">
          <RecoveryBanner
            events={state.recoveryLog}
            onDismiss={() => setState((prev) => ({ ...prev, recoveryLog: [] }))}
          />

          {/* Compact Mobile View Toggle */}
          <div className="flex lg:hidden">
            <div className="flex p-1 bg-[#121620] border border-white/[0.08] rounded-xl w-full">
              {(['both', 'builder', 'output'] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => setMobileView(view)}
                  className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors ${
                    mobileView === view
                      ? 'bg-white text-slate-900'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {view === 'both'
                    ? 'Stacked View'
                    : view === 'builder'
                      ? 'Prompt & Levels'
                      : 'Preview & Export'}
                </button>
              ))}
            </div>
          </div>

          {/* Side-by-Side Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-[430px_minmax(0,1fr)] xl:grid-cols-[450px_minmax(0,1fr)] gap-5 items-start">
            <div className={mobileView === 'output' ? 'hidden lg:block' : 'block'}>
              <BuilderLeftPane
                state={state}
                onPromptChange={(val) => setState((prev) => ({ ...prev, promptInput: val }))}
                onGenerateApp={handleGenerateApp}
                onSelectLevel={handleSelectLevel}
                onAutoBuildLevel={handleAutoBuildLevel}
                onToggleCompleteLevel={handleToggleCompleteLevel}
                onUpdateProject={(patch) =>
                  setState((prev) => ({
                    ...prev,
                    project: { ...prev.project, ...patch },
                  }))
                }
                onAddItem={(item) => {
                  const newItem: AppItem = {
                    ...item,
                    id: `item-${Date.now().toString(36)}`,
                  };
                  setState((prev) => ({
                    ...prev,
                    rightMode: 'preview',
                    previewPage: 'items',
                    project: {
                      ...prev.project,
                      items: [newItem, ...prev.project.items],
                    },
                  }));
                }}
                onDeleteItem={(itemId) =>
                  setState((prev) => ({
                    ...prev,
                    project: {
                      ...prev.project,
                      items: prev.project.items.filter((i) => i.id !== itemId),
                      likedIds: prev.project.likedIds.filter((id) => id !== itemId),
                      bag: prev.project.bag.filter((b) => b.itemId !== itemId),
                    },
                  }))
                }
                onAddToBag={(itemId) =>
                  setState((prev) => {
                    const existing = prev.project.bag.find((b) => b.itemId === itemId);
                    const nextBag = existing
                      ? prev.project.bag.map((b) =>
                          b.itemId === itemId ? { ...b, quantity: b.quantity + 1 } : b
                        )
                      : [...prev.project.bag, { itemId, quantity: 1 }];
                    return { ...prev, project: { ...prev.project, bag: nextBag } };
                  })
                }
                onPrefillCustomer={() =>
                  setState((prev) => ({
                    ...prev,
                    customerDraft: {
                      name: 'Elena Rostova',
                      mobile: '+1 (415) 555-0173',
                      address: '742 Hayes St, Suite 3, San Francisco, CA',
                    },
                  }))
                }
                onSelectOrder={(orderId) =>
                  setState((prev) => ({ ...prev, activeOrderId: orderId }))
                }
                onAdvanceOrderStatus={(orderId, next) =>
                  setState((prev) => ({
                    ...prev,
                    orders: prev.orders.map((ord) => {
                      if (ord.id !== orderId) return ord;
                      const idx = STATUS_TIMELINE.indexOf(ord.status);
                      const autoNext =
                        idx >= 0 && idx < STATUS_TIMELINE.length - 1
                          ? STATUS_TIMELINE[idx + 1]
                          : 'Completed';
                      return { ...ord, status: next ?? autoNext };
                    }),
                  }))
                }
                onSetAdminRole={(role: AdminRole, teamId?: string) =>
                  setState((prev) => ({
                    ...prev,
                    adminRole: role,
                    assignedTeamId: teamId ?? prev.assignedTeamId,
                  }))
                }
                onLogRecovery={logRecovery}
                onResetWorkspace={handleResetWorkspace}
              />
            </div>

            <div className={mobileView === 'builder' ? 'hidden lg:block' : 'block'}>
              <BuilderRightPane
                state={state}
                onChangeRightMode={(mode: RightPanelMode) => {
                  setState((prev) => ({ ...prev, rightMode: mode }));
                  if (typeof window !== 'undefined') {
                    window.history.replaceState(null, '', `#/${mode}`);
                  }
                }}
                onChangePreviewPage={(page: PreviewPage) => {
                  setState((prev) => ({ ...prev, rightMode: 'preview', previewPage: page }));
                  if (typeof window !== 'undefined') {
                    window.history.replaceState(null, '', `#/${page}`);
                  }
                }}
                onToggleLike={(itemId) =>
                  setState((prev) => {
                    const exists = prev.project.likedIds.includes(itemId);
                    return {
                      ...prev,
                      project: {
                        ...prev.project,
                        likedIds: exists
                          ? prev.project.likedIds.filter((id) => id !== itemId)
                          : [...prev.project.likedIds, itemId],
                      },
                    };
                  })
                }
                onAddToBag={(itemId) =>
                  setState((prev) => {
                    const existing = prev.project.bag.find((b) => b.itemId === itemId);
                    const nextBag = existing
                      ? prev.project.bag.map((b) =>
                          b.itemId === itemId ? { ...b, quantity: b.quantity + 1 } : b
                        )
                      : [...prev.project.bag, { itemId, quantity: 1 }];
                    return { ...prev, project: { ...prev.project, bag: nextBag } };
                  })
                }
                onUpdateBagQty={(itemId, delta) =>
                  setState((prev) => ({
                    ...prev,
                    project: {
                      ...prev.project,
                      bag: prev.project.bag
                        .map((b) =>
                          b.itemId === itemId ? { ...b, quantity: b.quantity + delta } : b
                        )
                        .filter((b) => b.quantity > 0),
                    },
                  }))
                }
                onUpdateCustomerDraft={(patch: Partial<CustomerDraft>) =>
                  setState((prev) => ({
                    ...prev,
                    customerDraft: { ...prev.customerDraft, ...patch },
                  }))
                }
                onPlaceOrder={handlePlaceOrder}
                onSelectOrder={(orderId) =>
                  setState((prev) => ({ ...prev, activeOrderId: orderId }))
                }
                onUpdateOrderStatus={(orderId, status: RecordStatus) =>
                  setState((prev) => ({
                    ...prev,
                    orders: prev.orders.map((o) =>
                      o.id === orderId ? { ...o, status } : o
                    ),
                  }))
                }
                onAssignOrderTeam={(orderId, teamId) =>
                  setState((prev) => {
                    const team = prev.teams.find((t) => t.id === teamId);
                    return {
                      ...prev,
                      orders: prev.orders.map((o) =>
                        o.id === orderId
                          ? {
                              ...o,
                              assignedTeamId: teamId,
                              contactPhone: team?.phone ?? o.contactPhone,
                            }
                          : o
                      ),
                    };
                  })
                }
                onSetAdminRole={(role, teamId) =>
                  setState((prev) => ({
                    ...prev,
                    adminRole: role,
                    assignedTeamId: teamId ?? prev.assignedTeamId,
                  }))
                }
                onSendChatMessage={(text) =>
                  setState((prev) => {
                    const now = new Date();
                    const time = `${String(now.getHours()).padStart(2, '0')}:${String(
                      now.getMinutes()
                    ).padStart(2, '0')}`;
                    return {
                      ...prev,
                      project: {
                        ...prev.project,
                        chatMessages: [
                          ...prev.project.chatMessages,
                          {
                            id: `msg-${Date.now().toString(36)}`,
                            sender: 'You',
                            text,
                            time,
                            fromUser: true,
                          },
                        ],
                      },
                    };
                  })
                }
                onUpdateOtpState={(session: OtpSession | null, newLog?: OtpLogEntry) =>
                  setState((prev) => ({
                    ...prev,
                    otpSession: session,
                    otpLogs: newLog ? [newLog, ...prev.otpLogs].slice(0, 12) : prev.otpLogs,
                  }))
                }
                onMarkOtpVerified={(mobile) =>
                  setState((prev) => ({
                    ...prev,
                    otpSession: prev.otpSession
                      ? { ...prev.otpSession, verified: true }
                      : null,
                    otpLogs: prev.otpLogs.map((l, idx) =>
                      idx === 0 && l.mobile === mobile ? { ...l, status: 'Verified' } : l
                    ),
                  }))
                }
                onTriggerBrokenRouteTest={() => {
                  if (typeof window !== 'undefined') {
                    window.location.hash = '#/broken-404-route';
                  }
                }}
                onTriggerBrokenImageTest={() => {
                  setState((prev) => ({
                    ...prev,
                    rightMode: 'preview',
                    previewPage: 'items',
                    project: {
                      ...prev.project,
                      items: [
                        {
                          id: `item-broken-${Date.now().toString(36)}`,
                          title: 'Broken Image Auto-Heal Card',
                          category: 'Recovery Test',
                          price: 39,
                          specs: 'Invalid URL automatically falls back to safe studio card',
                          imageUrl: 'https://invalid.local.example/missing-asset.jpg',
                          active: true,
                        },
                        ...prev.project.items,
                      ],
                    },
                  }));
                }}
                onLogRecovery={logRecovery}
              />
            </div>
          </div>
        </main>
      </div>
    </ErrorBoundary>
  );
}
