import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Ban, Box, Flame, Home, Plus, Shield, Star, Trophy, User, Zap } from 'lucide-react';
import { AdminPanelModal } from './components/AdminPanelModal';
import { SecondaryCardArt } from './components/GameArtwork';
import { SnowOverlay } from './components/SnowOverlay';
import { SplashScreen } from './components/SplashScreen';
import { WalletModal } from './components/WalletModal';
import { GiftDropGame } from './components/games/GiftDropGame';
import { GiftRoadGame } from './components/games/GiftRoadGame';
import { MineSlotGame } from './components/games/MineSlotGame';
import { MinesGame } from './components/games/MinesGame';
import { PlinkoGame } from './components/games/PlinkoGame';
import { RocketGame } from './components/games/RocketGame';
import { TowerGame } from './components/games/TowerGame';
import { UpgraderGame } from './components/games/UpgraderGame';
import { CasesTab } from './components/tabs/CasesTab';
import { LeadersTab } from './components/tabs/LeadersTab';
import { ProfileTab } from './components/tabs/ProfileTab';
import { CHANNEL_REWARD_STARS, FAST_GAMES, TOP_GAMES } from './data/catalog';
import {
  DEFAULT_MARKET_RATES,
  applyHistory,
  formatRub,
  formatStars,
  starsToRub,
} from './game/rules';
import {
  claimCashbackApi,
  claimRakebackApi,
  fetchMe,
  postGameEvent,
  safeJsonFetch,
} from './lib/api';
import type {
  CaseConfig,
  GameCatalogItem,
  GameId,
  GiftPrize,
  MarketRates,
  NavTab,
  OwnedGift,
  PaymentItem,
  PlayerState,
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
}: {
  item: GameCatalogItem;
  onSelect: (id: GameId) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      className="game-tile group relative flex aspect-[3/4] w-full flex-col justify-end overflow-hidden rounded-[22px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D6FE2]"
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

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#081C38]/90 via-[#081C38]/50 to-transparent"
      />

      {item.badge && (
        <span className="absolute left-2.5 top-2.5 rounded-lg border border-white/35 bg-[#0B2342]/75 px-2 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-xs">
          {item.badge}
        </span>
      )}

      <div className="relative z-10 p-2.5 sm:p-3.5">
        <p className="font-display text-[13px] font-extrabold leading-tight text-white drop-shadow-xs sm:text-base">
          {item.title}
        </p>
        <p className="mt-0.5 hidden truncate text-xs font-semibold text-sky-100/90 sm:block">
          {item.subtitle}
        </p>
      </div>
    </button>
  );
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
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
  const [showWallet, setShowWallet] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [player, setPlayer] = useState<PlayerState>(() => loadPlayerState());
  const [rates, setRates] = useState<MarketRates>(DEFAULT_MARKET_RATES);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [isTelegramAuth, setIsTelegramAuth] = useState(false);
  const isTelegramAuthRef = useRef(false);

  const refreshMe = useCallback(async () => {
    const resp = await fetchMe();
    if (resp.ok && resp.data?.authenticated && resp.data.profile) {
      isTelegramAuthRef.current = true;
      setIsTelegramAuth(true);
      setPlayer(resp.data.profile);
      setPayments(resp.data.payments || []);
    } else if (resp.ok && resp.data && !resp.data.authenticated) {
      isTelegramAuthRef.current = false;
      setIsTelegramAuth(false);
    }
  }, []);

  useEffect(() => {
    initTelegramWebApp();
    void refreshMe();

    fetch('/api/market/rates')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.tonRubRate === 'number' && typeof data.starsRubRate === 'number') {
          setRates(data as MarketRates);
        }
      })
      .catch(() => {
        // fallback stays active
      });
  }, [refreshMe]);

  useEffect(() => {
    savePlayerState(player);
  }, [player]);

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
    setPlayer((prev) => {
      const nextSound = !prev.soundEnabled;
      if (isTelegramAuthRef.current) {
        void safeJsonFetch('/api/me/preferences', {
          method: 'POST',
          body: JSON.stringify({ soundEnabled: nextSound }),
        });
      }
      return { ...prev, soundEnabled: nextSound };
    });
  }, []);

  const handleApplyResult = useCallback(
    (gameTitle: string, delta: number, detail: string) => {
      const isBet = delta < 0;
      setPlayer((prev) => {
        const next = applyHistory(prev, gameTitle, delta, detail);
        let rakebackAccrued = prev.rakebackAccrued || 0;
        let cashbackAccrued = prev.cashbackAccrued || 0;
        let totalWagered = prev.totalWagered || 0;
        let totalLost = prev.totalLost || 0;

        if (isBet) {
          const wager = Math.abs(delta);
          totalWagered += wager;
          totalLost += wager;
          rakebackAccrued = Math.round((rakebackAccrued + wager * 0.01) * 100) / 100;
          cashbackAccrued = Math.round((cashbackAccrued + wager * 0.05) * 100) / 100;
        } else if (delta > 0) {
          cashbackAccrued = Math.round(Math.max(0, cashbackAccrued - delta * 0.05) * 100) / 100;
        }

        return {
          ...next,
          gamesPlayed: isBet ? prev.gamesPlayed + 1 : prev.gamesPlayed,
          totalWagered,
          totalLost,
          rakebackAccrued,
          cashbackAccrued,
        };
      });

      if (isTelegramAuthRef.current) {
        void postGameEvent({ gameTitle, delta, detail, isBet }).then((resp) => {
          if (resp.ok && resp.data?.profile) {
            setPlayer(resp.data.profile);
          }
        });
      }
    },
    []
  );

  const handleCreditLocalFallback = useCallback(
    (amount: number, detail: string) => {
      setPlayer((prev) => applyHistory(prev, 'Пополнение', amount, detail));
      playWinSound(player.soundEnabled);
      triggerHaptic('success');
    },
    [player.soundEnabled]
  );

  const handleWinGift = useCallback((prize: GiftPrize, cost: number) => {
    const owned: OwnedGift = {
      uid: `g_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      prizeId: prize.id,
      name: prize.name,
      rarity: prize.rarity,
      starsValue: prize.starsValue,
      icon: prize.icon,
      emoji: prize.emoji,
      isNft: prize.isNft,
      obtainedAt: Date.now(),
    };
    setPlayer((prev) => {
      const withDelta = applyHistory(
        prev,
        'Гифтопад',
        -cost,
        `${prize.emoji} ${prize.name} (${formatStars(prize.starsValue)} ★)`
      );
      const netLoss = Math.max(0, cost - prize.starsValue);
      return {
        ...withDelta,
        gamesPlayed: withDelta.gamesPlayed + 1,
        totalWagered: (prev.totalWagered || 0) + cost,
        totalLost: (prev.totalLost || 0) + netLoss,
        rakebackAccrued: Math.round(((prev.rakebackAccrued || 0) + cost * 0.01) * 100) / 100,
        cashbackAccrued: Math.round(((prev.cashbackAccrued || 0) + netLoss * 0.05) * 100) / 100,
        inventory: [owned, ...withDelta.inventory],
      };
    });

    if (isTelegramAuthRef.current) {
      void safeJsonFetch<{ ok: boolean; profile?: PlayerState }>('/api/me/giftdrop', {
        method: 'POST',
        body: JSON.stringify({ cost, gift: owned }),
      }).then((resp) => {
        if (resp.ok && resp.data?.profile) setPlayer(resp.data.profile);
      });
    }
  }, []);

  const handleUpgradeGiftResult = useCallback(
    (stakedGift: OwnedGift | null, stakeStars: number, targetGift: GiftPrize, won: boolean) => {
      setPlayer((prev) => {
        let inventory = prev.inventory;
        let nextState: PlayerState = prev;
        const wagerVal = stakedGift ? stakedGift.starsValue : stakeStars;

        if (stakedGift) {
          inventory = inventory.filter((g) => g.uid !== stakedGift.uid);
          nextState = applyHistory(
            prev,
            'Апгрейдер',
            0,
            `${won ? 'Успех' : 'Мимо'}: ${stakedGift.emoji} ${stakedGift.name} → ${targetGift.emoji} ${targetGift.name}`
          );
        } else {
          nextState = applyHistory(
            prev,
            'Апгрейдер',
            -stakeStars,
            `${won ? 'Успех' : 'Мимо'}: ${stakeStars} ★ → ${targetGift.emoji} ${targetGift.name}`
          );
        }

        if (won) {
          const newGift: OwnedGift = {
            uid: `u_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            prizeId: targetGift.id,
            name: targetGift.name,
            rarity: targetGift.rarity,
            starsValue: targetGift.starsValue,
            icon: targetGift.icon,
            emoji: targetGift.emoji,
            isNft: targetGift.isNft,
            obtainedAt: Date.now(),
          };
          inventory = [newGift, ...inventory];
          nextState = {
            ...nextState,
            totalWon: nextState.totalWon + targetGift.starsValue,
          };
        }

        const netLoss = won ? 0 : wagerVal;
        return {
          ...nextState,
          gamesPlayed: nextState.gamesPlayed + 1,
          totalWagered: (prev.totalWagered || 0) + wagerVal,
          totalLost: (prev.totalLost || 0) + netLoss,
          rakebackAccrued: Math.round(((prev.rakebackAccrued || 0) + wagerVal * 0.01) * 100) / 100,
          cashbackAccrued: Math.round(((prev.cashbackAccrued || 0) + netLoss * 0.05) * 100) / 100,
          inventory,
        };
      });

      if (isTelegramAuthRef.current) {
        void safeJsonFetch<{ ok: boolean; profile?: PlayerState }>('/api/me/upgrade', {
          method: 'POST',
          body: JSON.stringify({
            stakedGiftUid: stakedGift?.uid || null,
            stakeStars,
            won,
            targetGift: {
              prizeId: targetGift.id,
              name: targetGift.name,
              rarity: targetGift.rarity,
              starsValue: targetGift.starsValue,
              icon: targetGift.icon,
              emoji: targetGift.emoji,
              isNft: targetGift.isNft,
            },
          }),
        }).then((resp) => {
          if (resp.ok && resp.data?.profile) setPlayer(resp.data.profile);
        });
      }
    },
    []
  );

  const handleOpenCases = useCallback((caseConfig: CaseConfig, wonPrizes: GiftPrize[]) => {
    setPlayer((prev) => {
      const qty = wonPrizes.length;
      const totalCost = caseConfig.isDaily ? 0 : caseConfig.price * qty;
      const starsWon = wonPrizes
        .filter((p) => p.isStarsOnly || caseConfig.isDaily)
        .reduce((s, p) => s + p.starsValue, 0);
      const totalWonVal = wonPrizes.reduce((s, p) => s + p.starsValue, 0);
      const newGifts: OwnedGift[] = wonPrizes
        .filter((p) => !p.isStarsOnly && !caseConfig.isDaily)
        .map((p, i) => ({
          uid: `c_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          prizeId: p.id,
          name: p.name,
          rarity: p.rarity,
          starsValue: p.starsValue,
          icon: p.icon,
          emoji: p.emoji,
          isNft: p.isNft,
          obtainedAt: Date.now(),
        }));

      const netDelta = starsWon - totalCost;
      const summary = wonPrizes.map((p) => `${p.emoji} ${p.name}`).slice(0, 3).join(', ');
      const base = applyHistory(prev, caseConfig.name, netDelta, summary);
      const netLoss = Math.max(0, totalCost - totalWonVal);
      return {
        ...base,
        casesOpened: prev.casesOpened + qty,
        totalWagered: (prev.totalWagered || 0) + totalCost,
        totalLost: (prev.totalLost || 0) + netLoss,
        rakebackAccrued: Math.round(((prev.rakebackAccrued || 0) + totalCost * 0.01) * 100) / 100,
        cashbackAccrued: Math.round(((prev.cashbackAccrued || 0) + netLoss * 0.05) * 100) / 100,
        lastDailyCaseAt: caseConfig.isDaily ? Date.now() : prev.lastDailyCaseAt,
        inventory: [...newGifts, ...base.inventory],
      };
    });

    if (isTelegramAuthRef.current) {
      void safeJsonFetch<{ ok: boolean; profile?: PlayerState }>('/api/me/cases', {
        method: 'POST',
        body: JSON.stringify({
          isDaily: Boolean(caseConfig.isDaily),
          caseName: caseConfig.name,
          priceEach: caseConfig.price,
          prizes: wonPrizes,
        }),
      }).then((resp) => {
        if (resp.ok && resp.data?.profile) setPlayer(resp.data.profile);
      });
    }
  }, []);

  const handleChannelVerified = useCallback(
    (serverProfile?: PlayerState) => {
      if (serverProfile) {
        setPlayer(serverProfile);
      } else {
        setPlayer((prev) => {
          if (prev.channelRewardClaimed) return prev;
          const next = applyHistory(
            prev,
            'Подписка на канал',
            CHANNEL_REWARD_STARS,
            'Подписка @NewsEasyGames подтверждена'
          );
          return {
            ...next,
            channelSubscribed: true,
            channelRewardClaimed: true,
          };
        });
      }
      playWinSound(player.soundEnabled);
      triggerHaptic('success');
    },
    [player.soundEnabled]
  );

  const handleClaimRakeback = useCallback(async (): Promise<string | null> => {
    if (isTelegramAuthRef.current) {
      const resp = await claimRakebackApi();
      if (!resp.ok) return resp.error || 'Не удалось забрать рейкбек.';
      if (resp.data?.profile) setPlayer(resp.data.profile);
      playWinSound(player.soundEnabled);
      triggerHaptic('success');
      return `Зачислен рейкбек +${resp.data?.claimed || 0} ★!`;
    }
    const claimable = Math.floor(player.rakebackAccrued || 0);
    if (claimable < 1) return 'Минимум для вывода — 1 ★.';
    setPlayer((prev) => ({
      ...applyHistory(prev, 'Рейкбек (1%)', claimable, `Начислен рейкбек +${claimable} ★`),
      rakebackAccrued: Math.round(((prev.rakebackAccrued || 0) - claimable) * 100) / 100,
    }));
    playWinSound(player.soundEnabled);
    return `Зачислен рейкбек +${claimable} ★!`;
  }, [player.rakebackAccrued, player.soundEnabled]);

  const handleClaimCashback = useCallback(async (): Promise<string | null> => {
    if (isTelegramAuthRef.current) {
      const resp = await claimCashbackApi();
      if (!resp.ok) return resp.error || 'Не удалось забрать кешбэк.';
      if (resp.data?.profile) setPlayer(resp.data.profile);
      playWinSound(player.soundEnabled);
      triggerHaptic('success');
      return `Зачислен кешбэк +${resp.data?.claimed || 0} ★!`;
    }
    const claimable = Math.floor(player.cashbackAccrued || 0);
    if (claimable < 1) return 'Минимум для вывода — 1 ★.';
    setPlayer((prev) => ({
      ...applyHistory(prev, 'Кешбэк (5%)', claimable, `Возврат кешбэка +${claimable} ★`),
      cashbackAccrued: Math.round(((prev.cashbackAccrued || 0) - claimable) * 100) / 100,
    }));
    playWinSound(player.soundEnabled);
    return `Зачислен кешбэк +${claimable} ★!`;
  }, [player.cashbackAccrued, player.soundEnabled]);

  const handleSellGift = useCallback(
    (gift: OwnedGift) => {
      setPlayer((prev) => {
        const remaining = prev.inventory.filter((item) => item.uid !== gift.uid);
        const base = applyHistory(prev, 'Продажа подарка', gift.starsValue, `${gift.emoji} ${gift.name}`);
        return {
          ...base,
          inventory: remaining,
        };
      });
      if (isTelegramAuthRef.current) {
        void safeJsonFetch<{ ok: boolean; profile?: PlayerState }>('/api/me/sell-gift', {
          method: 'POST',
          body: JSON.stringify({ uid: gift.uid }),
        }).then((resp) => {
          if (resp.ok && resp.data?.profile) setPlayer(resp.data.profile);
        });
      }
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

  // Clean ban screen if admin banned this Telegram user
  if (player.banned) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F1F6FE] p-6">
        <div className="frost-card flex max-w-sm flex-col items-center gap-3 rounded-[28px] p-8 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FEE2E2] text-[#DC2626]">
            <Ban className="h-8 w-8" />
          </div>
          <h1 className="font-display text-xl font-extrabold text-[#0B2342]">
            Аккаунт заблокирован
          </h1>
          <p className="text-xs font-medium text-[#506A8E]">
            {player.banReason || 'Доступ к EasyGames ограничен администратором.'}
          </p>
        </div>
      </div>
    );
  }

  const balanceRub = starsToRub(player.stars, rates.starsRubRate);

  return (
    <div className="relative min-h-screen overflow-x-hidden pb-24 md:pb-12">
      <SnowOverlay />
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}

      {/* Sticky white-blue header with dual RUB + Stars balance and '+' top-up */}
      <header className="sticky top-0 z-30 border-b border-[#D6E5FA] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6">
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

          {/* Desktop navigation */}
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

          {/* Admin button (ONLY for verified Telegram ID 8424948291) + Dual currency balance */}
          <div className="flex shrink-0 items-center gap-2">
            {player.isAdmin && (
              <button
                type="button"
                onClick={() => setShowAdmin(true)}
                aria-label="Админ-панель"
                className="flex h-10 items-center gap-1 rounded-xl bg-[#0B2342] px-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#153969]"
              >
                <Shield className="h-4 w-4" />
                <span className="hidden sm:inline">Админ</span>
              </button>
            )}

            <div className="flex shrink-0 items-center gap-1.5 rounded-2xl border border-[#CFE2FC] bg-[#F4F8FF] p-1 pl-2.5 sm:gap-2 sm:pl-3">
              <button
                type="button"
                onClick={() => setShowWallet(true)}
                aria-label="Открыть кошелёк"
                className="flex items-center gap-2 text-left tabular-nums"
              >
                <span className="text-xs font-extrabold text-[#1558BD] sm:text-sm">
                  {formatRub(balanceRub)}
                </span>
                <span className="h-3.5 w-px bg-[#CFE2FC]" aria-hidden="true" />
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#92400E] sm:text-sm">
                  <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                  <span>{formatStars(player.stars)}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowWallet(true)}
                aria-label="Пополнить баланс"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1D6FE2] text-white shadow-sm transition hover:bg-[#1558BD] active:scale-95"
              >
                <Plus className="h-4 w-4 stroke-[2.8]" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 pt-5 sm:px-6 sm:pt-7">
        {activeTab === 'home' && (
          <div className="flex flex-col gap-6 sm:gap-7">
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

              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 sm:gap-4">
                {FAST_GAMES.map((item) => (
                  <GameTileCard key={item.id} item={item} onSelect={openGame} />
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'cases' && (
          <CasesTab
            stars={player.stars}
            rates={rates}
            lastDailyCaseAt={player.lastDailyCaseAt}
            soundEnabled={player.soundEnabled}
            onOpenCases={handleOpenCases}
          />
        )}

        {activeTab === 'leaders' && <LeadersTab rates={rates} />}

        {activeTab === 'profile' && (
          <ProfileTab
            player={player}
            rates={rates}
            payments={payments}
            isTelegramAuth={isTelegramAuth}
            onOpenWallet={() => setShowWallet(true)}
            onOpenAdmin={() => setShowAdmin(true)}
            onChannelVerified={handleChannelVerified}
            onClaimRakeback={handleClaimRakeback}
            onClaimCashback={handleClaimCashback}
            onSellGift={handleSellGift}
            onToggleSound={handleToggleSound}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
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
          inventory={player.inventory}
          rates={rates}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onApplyResult={handleApplyResult}
          onUpgradeGiftResult={handleUpgradeGiftResult}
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
          rates={rates}
          soundEnabled={player.soundEnabled}
          onToggleSound={handleToggleSound}
          onWinGift={handleWinGift}
          onClose={() => setActiveGame(null)}
        />
      )}
      {activeGame === 'tower' && (
        <TowerGame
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
      {showWallet && (
        <WalletModal
          stars={player.stars}
          rates={rates}
          payments={payments}
          isTelegramAuth={isTelegramAuth}
          onRefreshMe={refreshMe}
          onCreditLocalFallback={handleCreditLocalFallback}
          onClose={() => setShowWallet(false)}
        />
      )}
      {showAdmin && player.isAdmin && (
        <AdminPanelModal
          onClose={() => setShowAdmin(false)}
          onSelfUpdated={() => {
            void refreshMe();
          }}
        />
      )}
    </div>
  );
}
