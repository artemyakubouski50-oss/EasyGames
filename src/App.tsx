import React, { useCallback, useEffect, useState } from 'react';
import { Box, Flame, Home, Star, Trophy, User, Zap } from 'lucide-react';
import { CalendarModal } from './components/CalendarModal';
import { CountdownBanner } from './components/CountdownBanner';
import { SecondaryCardArt } from './components/GameArtwork';
import { PromoCarousel } from './components/PromoCarousel';
import { SnowOverlay } from './components/SnowOverlay';
import { SplashScreen } from './components/SplashScreen';
import { GiftDropGame } from './components/games/GiftDropGame';
import { GiftRoadGame } from './components/games/GiftRoadGame';
import { GiveawaysModal } from './components/games/GiveawaysModal';
import { MineSlotGame } from './components/games/MineSlotGame';
import { MinesGame } from './components/games/MinesGame';
import { PepeJumpGame } from './components/games/PepeJumpGame';
import { PlaneGame } from './components/games/PlaneGame';
import { PlinkoGame } from './components/games/PlinkoGame';
import { RocketGame } from './components/games/RocketGame';
import { UpgraderGame } from './components/games/UpgraderGame';
import { CasesTab } from './components/tabs/CasesTab';
import { LeadersTab } from './components/tabs/LeadersTab';
import { ProfileTab } from './components/tabs/ProfileTab';
import { FAST_GAMES, TOP_GAMES } from './data/catalog';
import { applyHistory, formatStars, getDailyCaseRemainingMs } from './game/rules';
import type {
  CaseConfig,
  GameCatalogItem,
  GameId,
  GiftPrize,
  NavTab,
  OwnedGift,
  PlayerState,
  TaskItem,
} from './types/game';
import { playClickSound, playWinSound } from './utils/audio';
import {
  initTelegramWebApp,
  loadPlayerState,
  savePlayerState,
  triggerHaptic,
} from './utils/storage';

function GameTileCard({
  item,
  onSelect,
  wide = false,
}: {
  item: GameCatalogItem;
  onSelect: (id: GameId) => void;
  wide?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      className={`game-tile group relative flex w-full flex-col justify-end overflow-hidden rounded-[22px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D6FE2] ${
        wide
          ? 'col-span-3 aspect-[2.7/1] sm:col-span-2 sm:aspect-auto sm:h-full'
          : 'aspect-[3/4]'
      }`}
      style={{
        background: `linear-gradient(160deg, ${item.accentFrom}, ${item.accentTo})`,
      }}
    >
      <div className="absolute inset-0">
        {item.image && !imgFailed ? (
          <img
            src={item.image}
            alt={item.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <SecondaryCardArt id={item.id} />
        )}
      </div>

      {/* Measured contrast scrim */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#081C38]/90 via-[#081C38]/50 to-transparent ${
          wide ? 'h-full bg-gradient-to-r from-[#081C38]/85 via-[#081C38]/40 to-transparent' : 'h-1/2'
        }`}
      />

      {item.badge && (
        <span className="absolute left-2.5 top-2.5 rounded-lg border border-white/35 bg-[#0B2342]/75 px-2 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-xs">
          {item.badge}
        </span>
      )}

      <div className={`relative z-10 ${wide ? 'max-w-[58%] p-4 sm:p-5' : 'p-2.5 sm:p-3.5'}`}>
        <p className={`font-display font-extrabold leading-tight text-white drop-shadow-xs ${wide ? 'text-lg sm:text-2xl' : 'text-[13px] sm:text-base'}`}>
          {item.title}
        </p>
        <p className={`mt-0.5 font-semibold text-sky-100/90 ${wide ? 'block text-xs sm:text-sm' : 'hidden truncate text-xs sm:block'}`}>
          {item.subtitle}
        </p>
      </div>
    </button>
  );
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Главная', icon: Home },
  { id: 'cases', label: 'Кейсы', icon: Box },
  { id: 'leaders', label: 'Лидеры', icon: Trophy },
  { id: 'profile', label: 'Профиль', icon: User },
];

export default function App() {
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !new URLSearchParams(window.location.search).has('autostart');
  });
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [player, setPlayer] = useState<PlayerState>(() => loadPlayerState());

  useEffect(() => {
    initTelegramWebApp();
  }, []);

  useEffect(() => {
    savePlayerState(player);
  }, [player]);

  const dailyCaseReady = getDailyCaseRemainingMs(player.lastDailyCaseAt, Date.now()) === 0;

  const handleTabChange = useCallback(
    (tab: NavTab) => {
      setActiveTab(tab);
      playClickSound(player.soundEnabled);
      triggerHaptic('light');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [player.soundEnabled]
  );

  const handleToggleSound = useCallback(() => {
    setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const handleApplyResult = useCallback(
    (gameTitle: string, delta: number, detail: string) => {
      setPlayer((prev) => {
        const next = applyHistory(prev, gameTitle, delta, detail);
        return delta < 0 ? { ...next, gamesPlayed: next.gamesPlayed + 1 } : next;
      });
    },
    []
  );

  const handleWinGift = useCallback((prize: GiftPrize, cost: number) => {
    setPlayer((prev) => {
      const owned: OwnedGift = {
        uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prizeId: prize.id,
        name: prize.name,
        rarity: prize.rarity,
        starsValue: prize.starsValue,
        icon: prize.icon,
        obtainedAt: Date.now(),
      };
      const withDelta = applyHistory(prev, 'Гифтопад', -cost, `Получен: ${prize.name}`);
      return {
        ...withDelta,
        gamesPlayed: withDelta.gamesPlayed + 1,
        inventory: [owned, ...withDelta.inventory],
      };
    });
  }, []);

  const handleOpenCase = useCallback((caseConfig: CaseConfig, wonPrize: GiftPrize) => {
    setPlayer((prev) => {
      const owned: OwnedGift = {
        uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prizeId: wonPrize.id,
        name: wonPrize.name,
        rarity: wonPrize.rarity,
        starsValue: wonPrize.starsValue,
        icon: wonPrize.icon,
        obtainedAt: Date.now(),
      };
      const delta = caseConfig.isDaily ? wonPrize.starsValue : wonPrize.starsValue - caseConfig.price;
      const base = applyHistory(
        prev,
        caseConfig.name,
        caseConfig.isDaily ? wonPrize.starsValue : -caseConfig.price,
        `Выпал подарок: ${wonPrize.name}`
      );
      return {
        ...base,
        stars: caseConfig.isDaily ? base.stars : Math.max(0, prev.stars - caseConfig.price),
        totalWon: delta > 0 ? prev.totalWon + delta : prev.totalWon,
        casesOpened: prev.casesOpened + 1,
        lastDailyCaseAt: caseConfig.isDaily ? Date.now() : prev.lastDailyCaseAt,
        inventory: [owned, ...base.inventory],
      };
    });
  }, []);

  const handleClaimCalendar = useCallback(
    (day: number, rewardStars: number, label: string) => {
      setPlayer((prev) => {
        if (prev.claimedCalendarDays.includes(day)) return prev;
        const base = applyHistory(prev, 'Календарь 2027', rewardStars, `День ${day}: ${label}`);
        return {
          ...base,
          claimedCalendarDays: [...base.claimedCalendarDays, day],
        };
      });
      playWinSound(player.soundEnabled);
      triggerHaptic('success');
    },
    [player.soundEnabled]
  );

  const handleJoinGiveaway = useCallback(
    (id: string, title: string, entryFee: number): boolean => {
      let ok = false;
      setPlayer((prev) => {
        if (prev.joinedGiveawayIds.includes(id) || prev.stars < entryFee) return prev;
        ok = true;
        const base = applyHistory(prev, 'Розыгрыш', -entryFee, `Участие: ${title}`);
        return {
          ...base,
          joinedGiveawayIds: [...base.joinedGiveawayIds, id],
        };
      });
      playWinSound(player.soundEnabled);
      triggerHaptic('success');
      return ok;
    },
    [player.soundEnabled]
  );

  const handleClaimTask = useCallback(
    (task: TaskItem) => {
      setPlayer((prev) => {
        if (prev.completedTaskIds.includes(task.id)) return prev;
        const base = applyHistory(prev, 'Задание', task.rewardStars, task.title);
        return {
          ...base,
          completedTaskIds: [...base.completedTaskIds, task.id],
        };
      });
      playWinSound(player.soundEnabled);
      triggerHaptic('success');
    },
    [player.soundEnabled]
  );

  const handleSellGift = useCallback(
    (gift: OwnedGift) => {
      setPlayer((prev) => {
        const remaining = prev.inventory.filter((item) => item.uid !== gift.uid);
        const base = applyHistory(prev, 'Обмен подарка', gift.starsValue, gift.name);
        return {
          ...base,
          inventory: remaining,
        };
      });
      playClickSound(player.soundEnabled);
      triggerHaptic('light');
    },
    [player.soundEnabled]
  );

  const openGame = useCallback(
    (id: GameId) => {
      setActiveGame(id);
      playClickSound(player.soundEnabled);
      triggerHaptic('light');
    },
    [player.soundEnabled]
  );

  return (
    <div className="relative min-h-screen overflow-x-hidden pb-24 md:pb-12">
      <SnowOverlay />
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}

      {/* Sticky white-blue header with prominent EasyGames title */}
      <header className="sticky top-0 z-30 border-b border-[#D6E5FA] bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => handleTabChange('home')}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D6FE2]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2B82F6] to-[#0D46A0] shadow-sm">
              <svg viewBox="0 0 64 64" className="h-5 w-5" aria-hidden="true">
                <path d="M14 18h20v7H22v6h10v7H22v6h12v7H14V18Z" fill="#FFFFFF" />
                <path
                  d="M40 25c0-4 3-7 7-7h5v7h-4c-1 0-1 1-1 2v10c0 1 0 2 1 2h4v-6h-3v-6h10v16c0 4-3 7-7 7h-5c-4 0-7-3-7-7V25Z"
                  fill="#AEE3FF"
                />
              </svg>
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0B2342] sm:text-xl">
              Easy<span className="text-[#1D6FE2]">Games</span>
            </span>
          </button>

          {/* Desktop navigation tabs */}
          <nav
            aria-label="Основная навигация"
            className="hidden items-center gap-1 rounded-2xl border border-[#DCE8FA] bg-[#F1F6FE] p-1 md:flex"
          >
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleTabChange(id)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-white text-[#1D6FE2] shadow-xs'
                      : 'text-[#506A8E] hover:text-[#0B2342]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* User wallet + Stars balance */}
          <button
            type="button"
            onClick={() => handleTabChange('profile')}
            aria-label="Открыть профиль и баланс"
            className="flex shrink-0 items-center gap-2 rounded-2xl border border-[#CFE2FC] bg-[#F4F8FF] p-1 pr-3 transition hover:bg-[#E7F1FF] active:scale-95"
          >
            <span className="hidden rounded-xl bg-white px-2.5 py-1.5 text-xs font-bold text-[#0B2342] shadow-xs sm:inline-block">
              {player.user.walletLabel}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#92400E] tabular-nums sm:text-sm">
              <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
              <span>{formatStars(player.stars)}</span>
            </span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6">
        {activeTab === 'home' && (
          <div className="flex flex-col gap-5 sm:gap-6">
            {/* Banners: stacked on mobile like the Telegram Mini App, side-by-side on desktop */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
              <div className="lg:col-span-7">
                <CountdownBanner
                  onOpenCases={() => handleTabChange('cases')}
                  onOpenCalendar={() => setShowCalendar(true)}
                  onOpenTasks={() => handleTabChange('profile')}
                  dailyCaseReady={dailyCaseReady}
                />
              </div>
              <div className="flex flex-col justify-center lg:col-span-5">
                <PromoCarousel
                  onOpenGiveaways={() => openGame('giveaways')}
                  onOpenCases={() => handleTabChange('cases')}
                  onOpenTasks={() => handleTabChange('profile')}
                />
              </div>
            </div>

            {/* Section 1: Лучшие игры */}
            <section aria-labelledby="top-games-heading" className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5 fill-[#1D6FE2] text-[#1D6FE2]" />
                <h2
                  id="top-games-heading"
                  className="font-display text-lg font-extrabold tracking-tight text-[#0B2342] sm:text-xl"
                >
                  Лучшие игры
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                {TOP_GAMES.map((item) => (
                  <GameTileCard key={item.id} item={item} onSelect={openGame} />
                ))}
              </div>
            </section>

            {/* Section 2: Быстрые игры (No UFC, No PvP, No Pickaxe) */}
            <section aria-labelledby="fast-games-heading" className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Zap className="h-5 w-5 fill-[#38BDF8] text-[#1D6FE2]" />
                <h2
                  id="fast-games-heading"
                  className="font-display text-lg font-extrabold tracking-tight text-[#0B2342] sm:text-xl"
                >
                  Быстрые игры
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-4">
                {FAST_GAMES.map((item) => (
                  <GameTileCard
                    key={item.id}
                    item={item}
                    onSelect={openGame}
                    wide={item.id === 'giftroad'}
                  />
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'cases' && (
          <CasesTab
            stars={player.stars}
            lastDailyCaseAt={player.lastDailyCaseAt}
            soundEnabled={player.soundEnabled}
            onOpenCase={handleOpenCase}
          />
        )}

        {activeTab === 'leaders' && <LeadersTab player={player} />}

        {activeTab === 'profile' && (
          <ProfileTab
            player={player}
            onClaimTask={handleClaimTask}
            onSellGift={handleSellGift}
            onToggleSound={handleToggleSound}
            onOpenCalendar={() => setShowCalendar(true)}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (4 tabs matching Telegram Mini App) */}
      <nav
        aria-label="Мобильная навигация"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#D3E3FA] bg-white/92 backdrop-blur-md md:hidden pb-safe"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 pt-1.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTabChange(id)}
                className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl transition ${
                  active ? 'text-[#1D6FE2]' : 'text-[#647E9F] hover:text-[#0B2342]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="mt-1 text-[10px] font-bold leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Active Game Modals */}
      {activeGame === 'mines' && (
        <MinesGame
          stars={player.stars}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'rocket' && (
        <RocketGame
          stars={player.stars}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'upgrader' && (
        <UpgraderGame
          stars={player.stars}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'plinko' && (
        <PlinkoGame
          stars={player.stars}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'mineslot' && (
        <MineSlotGame
          stars={player.stars}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'giftdrop' && (
        <GiftDropGame
          stars={player.stars}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onWinGift={handleWinGift}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'pepejump' && (
        <PepeJumpGame
          stars={player.stars}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'plane' && (
        <PlaneGame
          stars={player.stars}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'giftroad' && (
        <GiftRoadGame
          stars={player.stars}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'giveaways' && (
        <GiveawaysModal
          stars={player.stars}
          joinedIds={player.joinedGiveawayIds}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onJoin={handleJoinGiveaway}
          onClose={() => setActiveGame(null)}
        />
      )}
      {showCalendar && (
        <CalendarModal
          stars={player.stars}
          claimedDays={player.claimedCalendarDays}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onClaimDay={handleClaimCalendar}
          onClose={() => setShowCalendar(false)}
        />
      )}
    </div>
  );
}
