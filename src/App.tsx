import React, { useCallback, useEffect, useState } from 'react';
import {
  Flame,
  Gift,
  Home,
  PackageOpen,
  Plus,
  Trophy,
  User,
  Zap,
} from 'lucide-react';
import { AdminPanelModal } from './components/AdminPanelModal';
import { SecondaryCardArt } from './components/GameArtwork';
import { GiftDropGame } from './components/games/GiftDropGame';
import { GiftRoadGame } from './components/games/GiftRoadGame';
import { MineSlotGame } from './components/games/MineSlotGame';
import { MinesGame } from './components/games/MinesGame';
import { PlinkoGame } from './components/games/PlinkoGame';
import { RocketGame } from './components/games/RocketGame';
import { TowerGame } from './components/games/TowerGame';
import { UpgraderGame } from './components/games/UpgraderGame';
import { SnowOverlay } from './components/SnowOverlay';
import { SplashScreen } from './components/SplashScreen';
import { CasesTab } from './components/tabs/CasesTab';
import { LeadersTab } from './components/tabs/LeadersTab';
import { ProfileTab } from './components/tabs/ProfileTab';
import { WalletModal } from './components/WalletModal';
import { GAMES_CATALOG, resolveGiftImage } from './data/catalog';
import {
  DEFAULT_MARKET_RATES,
  TREASURY_TON_ADDRESS,
  applyHistory,
  formatRub,
  formatTon,
  rubToTon,
} from './game/rules';
import {
  addServerGift,
  applyServerResult,
  fetchLeaderboard,
  fetchMe,
  resolveApiUrl,
  saveServerSound,
  sellServerGift,
} from './lib/api';
import type {
  GameId,
  GiftPrize,
  LeaderboardEntry,
  MarketRates,
  OwnedGift,
  PaymentItem,
  PlayerState,
  TabId,
} from './types/game';
import { playClickSound, playWinSound } from './utils/audio';
import {
  createInitialPlayerState,
  initTelegramWebApp,
  loadPlayerState,
  savePlayerState,
  triggerHaptic,
} from './utils/storage';

const NAV_ITEMS: { id: TabId; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Главная', Icon: Home },
  { id: 'cases', label: 'Кейсы', Icon: PackageOpen },
  { id: 'leaders', label: 'Лидеры', Icon: Trophy },
  { id: 'profile', label: 'Профиль', Icon: User },
];

export function App() {
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window === 'undefined') return true;
    return !window.location.search.includes('autostart=1');
  });
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [walletModalTab, setWalletModalTab] = useState<'deposit' | 'withdraw' | null>(null);
  const [showAdminModal, setShowAdminModal] = useState(false);

  const [player, setPlayer] = useState<PlayerState>(() => loadPlayerState());
  const [authenticated, setAuthenticated] = useState(false);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [treasuryAddress, setTreasuryAddress] = useState(TREASURY_TON_ADDRESS);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [rates, setRates] = useState<MarketRates>(DEFAULT_MARKET_RATES);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => {
      setToast((curr) => (curr === text ? null : curr));
    }, 2600);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const me = await fetchMe();
      if (me.tonAddress) setTreasuryAddress(me.tonAddress);
      if (me.authenticated && me.profile) {
        setAuthenticated(true);
        setPlayer((prev) => ({
          ...createInitialPlayerState(),
          ...prev,
          ...me.profile,
        }));
        setPayments(Array.isArray(me.payments) ? me.payments : []);
      } else {
        setAuthenticated(false);
      }
    } catch {
      // Static frontend without backend API or offline
    }
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const rows = await fetchLeaderboard();
      setLeaderboard(rows);
    } catch {
      // ignore if backend not connected
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const refreshRates = useCallback(async () => {
    try {
      const resp = await fetch(resolveApiUrl('/api/market/rates'));
      if (resp.ok) {
        const data = (await resp.json()) as MarketRates;
        if (typeof data.tonRubRate === 'number' && data.tonRubRate > 10) {
          setRates(data);
        }
      }
    } catch {
      // fallback rate remains active
    }
  }, []);

  useEffect(() => {
    initTelegramWebApp();
    refreshMe();
    refreshRates();
    refreshLeaderboard();
    const rateTimer = window.setInterval(refreshRates, 5 * 60 * 1000);
    return () => window.clearInterval(rateTimer);
  }, [refreshMe, refreshRates, refreshLeaderboard]);

  useEffect(() => {
    savePlayerState(player);
  }, [player]);

  useEffect(() => {
    if (activeTab === 'leaders') refreshLeaderboard();
    if (activeTab === 'profile') refreshMe();
  }, [activeTab, refreshLeaderboard, refreshMe]);

  const handleToggleSound = useCallback(() => {
    setPlayer((prev) => {
      const nextSound = !prev.soundEnabled;
      if (authenticated) {
        saveServerSound(nextSound).catch(() => {});
      }
      return { ...prev, soundEnabled: nextSound };
    });
  }, [authenticated]);

  const handleApplyResult = useCallback(
    (gameTitle: string, delta: number, detail: string) => {
      setPlayer((prev) => {
        const updated = applyHistory(prev, gameTitle, delta, detail);
        return {
          ...updated,
          gamesPlayed: delta < 0 && !gameTitle.toLowerCase().includes('кейс') ? prev.gamesPlayed + 1 : prev.gamesPlayed,
          casesOpened: delta < 0 && gameTitle.toLowerCase().includes('кейс') ? prev.casesOpened + 1 : prev.casesOpened,
        };
      });

      if (authenticated) {
        applyServerResult(gameTitle, delta, detail)
          .then((serverProfile) => {
            setPlayer((prev) => ({ ...prev, ...serverProfile }));
          })
          .catch((err) => {
            showToast(err instanceof Error ? err.message : 'Ошибка синхронизации');
            refreshMe();
          });
      }
    },
    [authenticated, refreshMe, showToast]
  );

  const handleWinGift = useCallback(
    (prize: GiftPrize) => {
      const owned: OwnedGift = {
        uid: `g_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        prizeId: prize.id,
        name: prize.name,
        rarity: prize.rarity,
        priceRub: prize.priceRub,
        icon: prize.icon,
        emoji: prize.emoji,
        image: resolveGiftImage(prize),
        isNft: prize.isNft,
        obtainedAt: Date.now(),
      };
      setPlayer((prev) => ({
        ...prev,
        inventory: [owned, ...prev.inventory].slice(0, 80),
      }));
      if (authenticated) {
        addServerGift(owned)
          .then((profile) => setPlayer((prev) => ({ ...prev, ...profile })))
          .catch(() => {});
      }
    },
    [authenticated]
  );

  const handleSellGift = useCallback(
    async (uid: string) => {
      if (authenticated) {
        try {
          const res = await sellServerGift(uid);
          setPlayer((prev) => ({ ...prev, ...res.profile }));
          playWinSound(player.soundEnabled);
          showToast(`Подарок продан: +${formatRub(res.soldValue)}`);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Не удалось продать подарок');
        }
        return;
      }
      setPlayer((prev) => {
        const target = prev.inventory.find((i) => i.uid === uid);
        if (!target) return prev;
        return {
          ...applyHistory(prev, 'Продажа подарка', target.priceRub, target.name),
          inventory: prev.inventory.filter((i) => i.uid !== uid),
        };
      });
    },
    [authenticated, player.soundEnabled, showToast]
  );

  const bestGames = GAMES_CATALOG.filter((g) => g.section === 'best');
  const fastGames = GAMES_CATALOG.filter((g) => g.section === 'fast');
  const tonBalance = rubToTon(player.balanceRub, rates.tonRubRate);

  if (showSplash) {
    return (
      <SplashScreen
        onDone={() => {
          playClickSound(player.soundEnabled);
          setShowSplash(false);
        }}
      />
    );
  }

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-[#F5FAFF] via-[#EFF6FF] to-[#E5F0FF] text-[#0B2342]">
      <SnowOverlay />

      {/* Top header */}
      <header className="sticky top-0 z-30 border-b border-[#D8E7FC] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              playClickSound(player.soundEnabled);
            }}
            className="flex shrink-0 items-center gap-2"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#1D6FE2] to-[#38BDF8] text-white shadow-md">
              <Gift className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0B2342]">
              EasyGames
            </span>
          </button>

          {/* Desktop nav */}
          <nav aria-label="Основная навигация" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    playClickSound(player.soundEnabled);
                  }}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                    active ? 'bg-[#EBF3FF] text-[#1D6FE2]' : 'text-[#506A8E] hover:bg-[#F3F8FF]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Balance pill: ₽ | TON | + */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWalletModalTab('deposit')}
              aria-label="Открыть кошелёк TON"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CFE2FC] bg-[#F4F8FF] px-3 text-xs font-extrabold text-[#0B2342] tabular-nums transition hover:border-[#60A5FA]"
            >
              <span>{formatRub(player.balanceRub)}</span>
              <span className="text-[#93C5FD]">|</span>
              <span className="text-[#1558BD]">{formatTon(tonBalance)}</span>
            </button>
            <button
              type="button"
              onClick={() => setWalletModalTab('deposit')}
              aria-label="Пополнить баланс TON"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0098EA] text-white shadow-sm transition hover:bg-[#0082C8] active:scale-95"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 rounded-xl bg-[#0B2342] px-4 py-2 text-xs font-bold text-white shadow-xl md:bottom-8">
          {toast}
        </div>
      )}

      {/* Main content */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 pb-24 pt-5 md:pb-10">
        {activeTab === 'home' && (
          <div className="flex flex-col gap-6">
            {/* Best games section */}
            <section aria-label="Лучшие игры">
              <div className="mb-3 flex items-center gap-2">
                <Flame className="h-5 w-5 text-[#1D6FE2]" />
                <h2 className="font-display text-lg font-extrabold text-[#0B2342]">Лучшие игры</h2>
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                {bestGames.map((game) => (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => {
                      setActiveGame(game.id);
                      playClickSound(player.soundEnabled);
                      triggerHaptic('light');
                    }}
                    className="group relative aspect-[16/10] w-full overflow-hidden rounded-[26px] border border-[#CFE2FC] bg-white text-left shadow-[0_14px_30px_-18px_rgba(11,35,66,0.45)] transition hover:-translate-y-0.5 hover:border-[#60A5FA]"
                  >
                    {game.image ? (
                      <img
                        src={game.image}
                        alt={game.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <SecondaryCardArt id={game.id} />
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#071D3C]/90 via-[#071D3C]/50 to-transparent p-4">
                      <h3 className="font-display text-lg font-extrabold text-white">{game.title}</h3>
                      <p className="text-xs font-medium text-sky-100">{game.subtitle}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Fast games section */}
            <section aria-label="Быстрые игры">
              <div className="mb-3 flex items-center gap-2">
                <Zap className="h-5 w-5 text-[#0EA5E9]" />
                <h2 className="font-display text-lg font-extrabold text-[#0B2342]">Быстрые игры</h2>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {fastGames.map((game) => (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => {
                      setActiveGame(game.id);
                      playClickSound(player.soundEnabled);
                      triggerHaptic('light');
                    }}
                    className="group relative aspect-[4/5] w-full overflow-hidden rounded-[22px] border border-[#CFE2FC] bg-white text-left shadow-[0_12px_26px_-18px_rgba(11,35,66,0.4)] transition hover:-translate-y-0.5 hover:border-[#60A5FA]"
                  >
                    {game.image ? (
                      <img
                        src={game.image}
                        alt={game.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <SecondaryCardArt id={game.id} />
                    )}

                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1">
                      {game.multiplierBadge && (
                        <span className="rounded-lg bg-[#0B2342]/80 px-2 py-0.5 text-[10px] font-extrabold text-amber-300 backdrop-blur-xs">
                          {game.multiplierBadge}
                        </span>
                      )}
                      {game.badge && (
                        <span className="rounded-lg bg-[#1D6FE2] px-2 py-0.5 text-[10px] font-extrabold text-white">
                          {game.badge}
                        </span>
                      )}
                      {game.isNew && (
                        <span className="rounded-lg bg-emerald-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                          NEW
                        </span>
                      )}
                    </div>

                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#071D3C]/90 via-[#071D3C]/55 to-transparent p-3">
                      <h3 className="font-display text-sm font-extrabold text-white sm:text-base">
                        {game.title}
                      </h3>
                      <p className="text-[11px] font-medium text-sky-100">{game.subtitle}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'cases' && (
          <CasesTab
            balanceRub={player.balanceRub}
            lastDailyCaseAt={player.lastDailyCaseAt}
            soundEnabled={player.soundEnabled}
            rates={rates}
            authenticated={authenticated}
            onApplyResult={handleApplyResult}
            onWinGift={handleWinGift}
            onProfileSync={(profile) => setPlayer((prev) => ({ ...prev, ...profile }))}
            onOpenWallet={() => setWalletModalTab('deposit')}
          />
        )}

        {activeTab === 'leaders' && (
          <LeadersTab
            rows={leaderboard}
            loading={leaderboardLoading}
            rates={rates}
            onRefresh={refreshLeaderboard}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileTab
            state={player}
            rates={rates}
            payments={payments}
            authenticated={authenticated}
            onToggleSound={handleToggleSound}
            onSellGift={handleSellGift}
            onProfileSync={(profile) => setPlayer((prev) => ({ ...prev, ...profile }))}
            onOpenWallet={() => setWalletModalTab('deposit')}
            onOpenAdmin={() => setShowAdminModal(true)}
          />
        )}
      </main>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Мобильная навигация"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#D8E7FC] bg-white/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  playClickSound(player.soundEnabled);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-extrabold transition ${
                  active ? 'bg-[#EBF3FF] text-[#1D6FE2]' : 'text-[#506A8E]'
                }`}
              >
                <Icon className="h-5 w-5" />
                {label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Game modals */}
      {activeGame === 'upgrader' && (
        <UpgraderGame
          balanceRub={player.balanceRub}
          tonRubRate={rates.tonRubRate}
          soundEnabled={player.soundEnabled}
          rates={rates}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onWinGift={handleWinGift}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'rocket' && (
        <RocketGame
          balanceRub={player.balanceRub}
          tonRubRate={rates.tonRubRate}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'plinko' && (
        <PlinkoGame
          balanceRub={player.balanceRub}
          tonRubRate={rates.tonRubRate}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'giftdrop' && (
        <GiftDropGame
          balanceRub={player.balanceRub}
          tonRubRate={rates.tonRubRate}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onWinGift={handleWinGift}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'mineslot' && (
        <MineSlotGame
          balanceRub={player.balanceRub}
          tonRubRate={rates.tonRubRate}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'mines' && (
        <MinesGame
          balanceRub={player.balanceRub}
          tonRubRate={rates.tonRubRate}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'tower' && (
        <TowerGame
          balanceRub={player.balanceRub}
          tonRubRate={rates.tonRubRate}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'giftroad' && (
        <GiftRoadGame
          balanceRub={player.balanceRub}
          tonRubRate={rates.tonRubRate}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}

      {/* TON Wallet Modal */}
      {walletModalTab && (
        <WalletModal
          initialTab={walletModalTab}
          balanceRub={player.balanceRub}
          tonWallet={player.tonWallet}
          rates={rates}
          payments={payments}
          treasuryAddress={treasuryAddress}
          authenticated={authenticated}
          onRefreshMe={refreshMe}
          onProfileSync={(profile) => setPlayer((prev) => ({ ...prev, ...profile }))}
          onClose={() => setWalletModalTab(null)}
        />
      )}

      {/* Admin Panel Modal (ID 8424948291) */}
      {showAdminModal && (
        <AdminPanelModal
          tonRubRate={rates.tonRubRate}
          onClose={() => setShowAdminModal(false)}
          onProfileChanged={refreshMe}
        />
      )}
    </div>
  );
}

export default App;
