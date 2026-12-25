import React, { useCallback, useEffect, useState } from 'react';
import {
  Flame,
  Home,
  PackageOpen,
  Plus,
  Trophy,
  User,
  Wallet,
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
import { GAMES_CATALOG, GIFT_IMAGES_BY_ID, resolveGiftImage } from './data/catalog';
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
    <div className="relative min-h-screen overflow-x-hidden bg-gradient-to-b from-[#F6FAFF] via-[#F2F7FF] to-[#E8F1FF] text-[#091E3A]">
      <SnowOverlay />

      {/* Top header */}
      <header className="sticky top-0 z-30 border-b border-[#DCE8FA] bg-white/88 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3.5 sm:h-15 sm:px-5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              playClickSound(player.soundEnabled);
            }}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl pr-1 transition active:scale-[0.98]"
          >
            <img
              src="/easygames-icon.jpg"
              alt="EasyGames"
              className="h-8 w-8 rounded-[10px] object-cover shadow-xs ring-1 ring-[#DCE8FA]"
            />
            <span className="font-display text-base font-extrabold tracking-tight text-[#091E3A] sm:text-lg">
              Easy<span className="text-[#1D6FE2]">Games</span>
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
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-[#EAF2FF] text-[#1D6FE2]'
                      : 'text-[#526C8F] hover:bg-[#F3F8FF] hover:text-[#091E3A]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Balance trigger: ₽ | TON | + */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWalletModalTab('deposit')}
              aria-label="Открыть кошелёк TON"
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4E3FA] bg-[#F4F8FF] px-2.5 text-[11px] font-extrabold text-[#091E3A] tabular-nums transition hover:border-[#60A5FA] sm:h-10 sm:px-3 sm:text-xs"
            >
              <span>{formatRub(player.balanceRub)}</span>
              <span className="h-3 w-px bg-[#CBDDF7]" aria-hidden="true" />
              <span className="text-[#1558BD]">{formatTon(tonBalance)}</span>
            </button>
            <button
              type="button"
              onClick={() => setWalletModalTab('deposit')}
              aria-label="Пополнить баланс TON"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0098EA] text-white shadow-[0_8px_18px_-8px_rgba(0,152,234,0.8)] transition hover:bg-[#0082C8] active:scale-95 sm:h-10 sm:w-10"
            >
              <Plus className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-[60] max-w-[90vw] -translate-x-1/2 truncate rounded-xl bg-[#091E3A] px-4 py-2 text-xs font-bold text-white shadow-xl md:bottom-8">
          {toast}
        </div>
      )}

      {/* Main content */}
      <main className="relative z-10 mx-auto max-w-6xl px-3.5 pb-24 pt-4 sm:px-5 sm:pt-5 md:pb-10">
        {activeTab === 'home' && (
          <div className="flex flex-col gap-6 sm:gap-7">
            {/* Hero banner with bundled 3D NFT collectibles */}
            <section
              aria-label="EasyGames"
              className="hero-surface relative overflow-hidden rounded-[24px] px-5 py-5 text-white sm:rounded-[28px] sm:px-8 sm:py-7"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-sky-300/18 blur-2xl"
              />
              <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-lg">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky-200">
                    Telegram Mini App
                  </p>
                  <h1 className="mt-1.5 font-display text-2xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-3xl lg:text-[34px]">
                    Игры, кейсы и&nbsp;NFT-подарки
                  </h1>
                  <p className="mt-2 text-xs font-medium text-sky-100/90 tabular-nums sm:text-sm">
                    1&nbsp;TON&nbsp;≈&nbsp;{Math.round(rates.tonRubRate)}&nbsp;₽ · Рейкбек&nbsp;1% · Кешбэк&nbsp;5% по&nbsp;воскресеньям
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setWalletModalTab('deposit');
                        playClickSound(player.soundEnabled);
                        triggerHaptic('light');
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-[#0B2B59] shadow-lg transition hover:bg-sky-50 active:scale-[0.98] sm:px-5 sm:text-sm"
                    >
                      <Wallet className="h-4 w-4 text-[#0098EA]" />
                      Пополнить TON
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('cases');
                        playClickSound(player.soundEnabled);
                        triggerHaptic('light');
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/25 bg-white/12 px-4 py-2.5 text-xs font-extrabold text-white backdrop-blur-xs transition hover:bg-white/20 active:scale-[0.98] sm:px-5 sm:text-sm"
                    >
                      <PackageOpen className="h-4 w-4 text-sky-200" />
                      Открыть кейсы
                    </button>
                  </div>
                </div>

                {/* Layered 3D collectible showcase */}
                <div className="relative flex h-28 shrink-0 items-center justify-center sm:h-36 sm:w-72">
                  <div className="absolute left-2 top-5 h-20 w-20 -rotate-12 overflow-hidden rounded-2xl border border-white/35 bg-white/15 p-1 shadow-xl backdrop-blur-xs sm:left-0 sm:top-6 sm:h-24 sm:w-24">
                    <img
                      src={GIFT_IMAGES_BY_ID['nft-cap']}
                      alt="NFT Кепка"
                      referrerPolicy="no-referrer"
                      className="h-full w-full rounded-xl object-cover"
                    />
                  </div>
                  <div className="animate-gentle-float relative z-10 h-24 w-24 overflow-hidden rounded-[22px] border-2 border-white/60 bg-white/20 p-1 shadow-2xl backdrop-blur-xs sm:h-28 sm:w-28">
                    <img
                      src={GIFT_IMAGES_BY_ID['nft-pepe']}
                      alt="NFT Pepe"
                      referrerPolicy="no-referrer"
                      className="h-full w-full rounded-[16px] object-cover"
                    />
                  </div>
                  <div className="absolute right-2 top-5 h-20 w-20 rotate-12 overflow-hidden rounded-2xl border border-white/35 bg-white/15 p-1 shadow-xl backdrop-blur-xs sm:right-0 sm:top-6 sm:h-24 sm:w-24">
                    <img
                      src={GIFT_IMAGES_BY_ID['tg-diamond']}
                      alt="Бриллиант TG"
                      referrerPolicy="no-referrer"
                      className="h-full w-full rounded-xl object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Best games section */}
            <section aria-label="Лучшие игры">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Flame className="h-5 w-5 text-[#1D6FE2]" />
                  <h2 className="font-display text-lg font-extrabold text-[#091E3A]">Лучшие игры</h2>
                </div>
                <span className="text-xs font-semibold text-[#526C8F] tabular-nums">
                  {bestGames.length} режима
                </span>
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
                    className="game-tile group relative aspect-[16/10] w-full overflow-hidden rounded-[22px] border border-[#DCE8FA] bg-white text-left"
                  >
                    {game.image ? (
                      <img
                        src={game.image}
                        alt={game.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <SecondaryCardArt id={game.id} />
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061830]/95 via-[#061830]/62 to-transparent p-4 pt-10">
                      <h3 className="font-display text-lg font-extrabold text-white drop-shadow-xs">
                        {game.title}
                      </h3>
                      <p className="text-xs font-medium text-sky-100/95">{game.subtitle}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Fast games section */}
            <section aria-label="Быстрые игры">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-[#0EA5E9]" />
                  <h2 className="font-display text-lg font-extrabold text-[#091E3A]">Быстрые игры</h2>
                </div>
                <span className="text-xs font-semibold text-[#526C8F] tabular-nums">
                  От 10 ₽
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {fastGames.map((game) => {
                  const tagText = game.multiplierBadge || game.badge || (game.isNew ? 'NEW' : null);
                  return (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => {
                        setActiveGame(game.id);
                        playClickSound(player.soundEnabled);
                        triggerHaptic('light');
                      }}
                      className="game-tile group relative aspect-[4/5] w-full overflow-hidden rounded-[20px] border border-[#DCE8FA] bg-white text-left"
                    >
                      {game.image ? (
                        <img
                          src={game.image}
                          alt={game.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <SecondaryCardArt id={game.id} />
                      )}

                      {tagText && (
                        <span className="absolute left-2.5 top-2.5 whitespace-nowrap rounded-md bg-[#091E3A]/72 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white backdrop-blur-xs">
                          {tagText}
                        </span>
                      )}

                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061830]/92 via-[#061830]/50 to-transparent p-3">
                        <h3 className="font-display text-sm font-extrabold text-white sm:text-base">
                          {game.title}
                        </h3>
                        <p className="text-[11px] font-medium text-sky-100/90">{game.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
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
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#DCE8FA] bg-white/92 px-2 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur-md md:hidden"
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
                className={`relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-bold transition ${
                  active ? 'text-[#1D6FE2]' : 'text-[#526C8F]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0.5 h-0.5 w-6 rounded-full bg-[#1D6FE2]"
                  />
                )}
                <Icon className="h-[20px] w-[20px]" />
                <span className="leading-none">{label}</span>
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
