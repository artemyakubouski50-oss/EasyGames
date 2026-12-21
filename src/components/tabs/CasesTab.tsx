import React, { useEffect, useRef, useState } from 'react';
import { Clock, Gift, PackageOpen, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { CASES_CATALOG } from '../../data/catalog';
import {
  formatDurationMs,
  formatRub,
  formatTon,
  getDailyCaseRemainingMs,
  rollCasePrize,
  rubToTon,
} from '../../game/rules';
import { openServerDailyCase } from '../../lib/api';
import type { CaseConfig, GiftPrize, MarketRates, PlayerState } from '../../types/game';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GiftEmojiBadge, rarityStyles } from '../GameArtwork';

interface CasesTabProps {
  balanceRub: number;
  lastDailyCaseAt: number | null;
  soundEnabled: boolean;
  rates: MarketRates;
  authenticated: boolean;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onWinGift: (prize: GiftPrize) => void;
  onProfileSync: (profile: PlayerState) => void;
  onOpenWallet: () => void;
}

type SpinMode = 'slow' | 'instant';

export const CasesTab: React.FC<CasesTabProps> = ({
  balanceRub,
  lastDailyCaseAt,
  soundEnabled,
  rates,
  authenticated,
  onApplyResult,
  onWinGift,
  onProfileSync,
  onOpenWallet,
}) => {
  const [selectedCase, setSelectedCase] = useState<CaseConfig | null>(null);
  const [spinMode, setSpinMode] = useState<SpinMode>('slow');
  const [openQty, setOpenQty] = useState<number>(1);
  const [opening, setOpening] = useState(false);
  const [reelItems, setReelItems] = useState<GiftPrize[]>([]);
  const [reelOffset, setReelOffset] = useState(0);
  const [wonPrizes, setWonPrizes] = useState<GiftPrize[]>([]);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const dailyRemaining = getDailyCaseRemainingMs(lastDailyCaseAt, nowMs);

  const openCase = async (caseCfg: CaseConfig) => {
    if (opening) return;
    setStatusError(null);

    if (caseCfg.isDaily) {
      if (dailyRemaining > 0) return;
      if (!authenticated) {
        setStatusError('Откройте приложение через @EasyGameesBot для ежедневного кейса.');
        return;
      }
      setOpening(true);
      try {
        const res = await openServerDailyCase();
        onProfileSync(res.profile);
        const found = caseCfg.prizes.find((p) => p.id === res.prizeId) || caseCfg.prizes[0];
        setWonPrizes([found]);
        if (found.priceRub > 0) {
          playWinSound(soundEnabled);
          triggerHaptic('success');
        } else {
          playLoseSound(soundEnabled);
        }
      } catch (err) {
        setStatusError(err instanceof Error ? err.message : 'Не удалось открыть кейс.');
      } finally {
        setOpening(false);
      }
      return;
    }

    const totalCost = caseCfg.priceRub * openQty;
    if (balanceRub < totalCost) {
      setStatusError('Недостаточно средств на балансе. Пополните счёт в TON.');
      return;
    }

    setOpening(true);
    setWonPrizes([]);
    onApplyResult(`Кейс «${caseCfg.name}»`, -totalCost, `${openQty} шт. за ${formatRub(totalCost)}`);
    playClickSound(soundEnabled);

    const winners: GiftPrize[] = Array.from({ length: openQty }, () => rollCasePrize(caseCfg));

    const finishOpen = () => {
      let cashSum = 0;
      for (const prize of winners) {
        if (prize.isCashOnly) {
          cashSum += prize.priceRub;
        } else {
          onWinGift(prize);
        }
      }
      if (cashSum > 0) {
        onApplyResult(`Кейс «${caseCfg.name}»`, cashSum, `Выигрыш деньгами (+${formatRub(cashSum)})`);
      }
      setWonPrizes(winners);
      setOpening(false);
      const best = Math.max(...winners.map((w) => w.priceRub));
      if (best >= caseCfg.priceRub) {
        playWinSound(soundEnabled);
        triggerHaptic('success');
      } else {
        playLoseSound(soundEnabled);
      }
    };

    if (spinMode === 'instant' || openQty > 1) {
      spinTimerRef.current = window.setTimeout(finishOpen, 180);
      return;
    }

    // Smooth single-item horizontal reel with real 3D NFT & TG images
    const strip: GiftPrize[] = Array.from({ length: 34 }, () => {
      const idx = Math.floor(Math.random() * caseCfg.prizes.length);
      return caseCfg.prizes[idx];
    });
    const winningIdx = 26;
    strip[winningIdx] = winners[0];
    setReelItems(strip);
    setReelOffset(0);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setReelOffset(winningIdx * 108 - 110);
      });
    });

    spinTimerRef.current = window.setTimeout(finishOpen, 3200);
  };

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0B2342]">Кейсы EasyGames</h1>
          <p className="text-xs font-medium text-[#506A8E]">
            Реальные подарки Telegram и NFT с актуальным курсом в ₽ и TON
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFE2FC] bg-white px-3 py-1.5 text-xs font-bold text-[#1558BD] tabular-nums shadow-xs">
          <Sparkles className="h-3.5 w-3.5" />
          1 TON ≈ {Math.round(rates.tonRubRate)} ₽
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {CASES_CATALOG.map((caseCfg) => {
          const isDaily = Boolean(caseCfg.isDaily);
          const locked = isDaily && dailyRemaining > 0;
          const giftPrizes = caseCfg.prizes.filter((p) => !p.isCashOnly);
          const featured = giftPrizes.length > 0 ? giftPrizes[giftPrizes.length - 1] : null;
          const previewPrizes = (giftPrizes.length > 0 ? giftPrizes : caseCfg.prizes).slice(0, 4);

          return (
            <button
              key={caseCfg.id}
              type="button"
              onClick={() => {
                setSelectedCase(caseCfg);
                setWonPrizes([]);
                setReelItems([]);
                setOpenQty(1);
                setStatusError(null);
              }}
              className="group relative flex flex-col overflow-hidden rounded-[24px] border border-[#CFE2FC] bg-white text-left shadow-[0_14px_32px_-20px_rgba(11,35,66,0.35)] transition hover:-translate-y-0.5 hover:border-[#60A5FA]"
            >
              {/* Glossy visual cover strip */}
              <div
                className="relative flex h-28 items-center justify-between overflow-hidden px-4"
                style={{
                  background: `linear-gradient(125deg, ${caseCfg.accentFrom}, ${caseCfg.accentTo})`,
                }}
              >
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_30%,rgba(255,255,255,0.28),transparent_58%)]" />
                <div className="relative z-10 min-w-0 pr-2">
                  <span className="inline-block rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white backdrop-blur-xs">
                    {caseCfg.tag}
                  </span>
                  <h3 className="mt-1.5 font-display text-xl font-extrabold text-white drop-shadow-xs">
                    {caseCfg.name}
                  </h3>
                  <p className="line-clamp-1 text-[11px] font-medium text-sky-100">
                    {caseCfg.subtitle}
                  </p>
                </div>

                {featured ? (
                  <div className="relative z-10 flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-white/20 p-1 shadow-lg ring-2 ring-white/40 backdrop-blur-xs transition-transform duration-300 group-hover:scale-105">
                    <GiftEmojiBadge
                      prizeId={featured.id}
                      image={featured.image}
                      icon={featured.icon}
                      emoji={featured.emoji}
                      alt={featured.name}
                      size="lg"
                    />
                  </div>
                ) : (
                  <div className="relative z-10 flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/20 font-display text-3xl font-extrabold text-white shadow-lg ring-2 ring-white/40">
                    ₽
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 p-3.5">
                <div className="flex items-center gap-1.5 overflow-hidden">
                  {previewPrizes.map((p) => (
                    <div
                      key={p.id}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#DCEAFE] bg-[#F5F9FF] p-0.5"
                    >
                      <GiftEmojiBadge
                        prizeId={p.id}
                        image={p.image}
                        icon={p.icon}
                        emoji={p.emoji}
                        alt={p.name}
                        size="sm"
                      />
                    </div>
                  ))}
                </div>

                <div className="shrink-0 text-right">
                  {isDaily ? (
                    locked ? (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-[#EEF5FF] px-2.5 py-1.5 text-[11px] font-extrabold text-[#506A8E] tabular-nums">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDurationMs(dailyRemaining)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-700">
                        <PackageOpen className="h-3.5 w-3.5" />
                        Бесплатно
                      </span>
                    )
                  ) : (
                    <div className="rounded-xl bg-[#EEF5FF] px-3 py-1.5">
                      <p className="text-xs font-extrabold text-[#0B2342] tabular-nums">
                        {formatRub(caseCfg.priceRub)}
                      </p>
                      <p className="text-[10px] font-bold text-[#1558BD] tabular-nums">
                        {formatTon(rubToTon(caseCfg.priceRub, rates.tonRubRate))}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Case opening modal */}
      {selectedCase && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B2342]/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedCase.name}
        >
          <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-[#CFE2FC] bg-[#F5F9FF] shadow-2xl animate-pop-in sm:rounded-[28px]">
            <header className="flex items-center justify-between border-b border-[#D8E7FC] bg-white px-5 py-3.5">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#0B2342]">
                  {selectedCase.name}
                </h2>
                <p className="text-xs font-medium text-[#506A8E]">{selectedCase.subtitle}</p>
              </div>
              <button
                type="button"
                disabled={opening}
                onClick={() => setSelectedCase(null)}
                className="rounded-xl bg-[#EEF4FC] px-3 py-1.5 text-xs font-extrabold text-[#0B2342] hover:bg-[#DCEAFF]"
              >
                Закрыть
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {/* Spin reel */}
              {opening && spinMode === 'slow' && openQty === 1 && reelItems.length > 0 && (
                <div className="relative mb-4 overflow-hidden rounded-2xl border-2 border-[#1D6FE2] bg-white py-3 shadow-inner">
                  <div className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-0.5 -translate-x-1/2 bg-[#F59E0B]" />
                  <div
                    className="flex gap-2 px-4 transition-transform duration-[3000ms] ease-[cubic-bezier(0.12,0.8,0.2,1)]"
                    style={{ transform: `translateX(-${reelOffset}px)` }}
                  >
                    {reelItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex w-[100px] shrink-0 flex-col items-center rounded-xl border border-[#DCEAFE] bg-[#F6FAFF] p-2"
                      >
                        <GiftEmojiBadge
                          prizeId={item.id}
                          image={item.image}
                          icon={item.icon}
                          emoji={item.emoji}
                          alt={item.name}
                          size="lg"
                        />
                        <span className="mt-1 truncate text-[10px] font-bold text-[#0B2342]">
                          {item.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Won prizes showcase */}
              {wonPrizes.length > 0 && (
                <div className="mb-4 rounded-2xl border border-[#93C5FD] bg-white p-4 shadow-sm">
                  <p className="mb-3 text-center text-xs font-extrabold uppercase tracking-wide text-[#1D6FE2]">
                    {wonPrizes.length === 1 ? 'Вы выиграли' : `Выпало предметов: ${wonPrizes.length}`}
                  </p>
                  <div className="flex flex-wrap justify-center gap-3">
                    {wonPrizes.map((w, idx) => {
                      const style = rarityStyles(w.rarity);
                      return (
                        <div
                          key={`${w.id}-${idx}`}
                          className={`flex flex-col items-center rounded-2xl border px-4 py-3 ${style.bgClass} ${style.glowClass}`}
                        >
                          <GiftEmojiBadge
                            prizeId={w.id}
                            image={w.image}
                            icon={w.icon}
                            emoji={w.emoji}
                            alt={w.name}
                            size={wonPrizes.length === 1 ? 'xl' : 'lg'}
                          />
                          <span className="mt-2 text-xs font-extrabold text-[#0B2342]">{w.name}</span>
                          <span className="text-[11px] font-bold text-[#1558BD] tabular-nums">
                            {formatRub(w.priceRub)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {statusError && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  <span>{statusError}</span>
                  {statusError.includes('Пополните') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCase(null);
                        onOpenWallet();
                      }}
                      className="rounded-lg bg-[#0098EA] px-2.5 py-1 text-[11px] font-extrabold text-white"
                    >
                      Пополнить TON
                    </button>
                  )}
                </div>
              )}

              {/* Controls */}
              {!selectedCase.isDaily && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D4E3FA] bg-white p-3.5">
                  <div className="flex items-center gap-1.5">
                    {([1, 2, 3, 5] as const).map((q) => (
                      <button
                        key={q}
                        type="button"
                        disabled={opening}
                        onClick={() => setOpenQty(q)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold tabular-nums transition ${
                          openQty === q
                            ? 'bg-[#1D6FE2] text-white'
                            : 'bg-[#EEF4FC] text-[#0B2342] hover:bg-[#DCEAFF]'
                        }`}
                      >
                        ×{q}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={opening}
                      onClick={() => setSpinMode('slow')}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                        spinMode === 'slow' ? 'bg-[#0B2342] text-white' : 'bg-[#EEF4FC] text-[#0B2342]'
                      }`}
                    >
                      Анимация
                    </button>
                    <button
                      type="button"
                      disabled={opening}
                      onClick={() => setSpinMode('instant')}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                        spinMode === 'instant' ? 'bg-[#0B2342] text-white' : 'bg-[#EEF4FC] text-[#0B2342]'
                      }`}
                    >
                      Быстро
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={
                  opening ||
                  (selectedCase.isDaily && dailyRemaining > 0) ||
                  (!selectedCase.isDaily && balanceRub < selectedCase.priceRub * openQty)
                }
                onClick={() => openCase(selectedCase)}
                className="mb-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1558BD] disabled:bg-[#9FB5CE]"
              >
                <Gift className="h-4 w-4" />
                {selectedCase.isDaily ? (
                  dailyRemaining > 0 ? (
                    <span className="tabular-nums">Через {formatDurationMs(dailyRemaining)}</span>
                  ) : (
                    <span>Открыть бесплатный кейс</span>
                  )
                ) : (
                  <span className="tabular-nums">
                    {opening
                      ? 'Открываем...'
                      : `Открыть ×${openQty} · ${formatRub(selectedCase.priceRub * openQty)} (${formatTon(
                          rubToTon(selectedCase.priceRub * openQty, rates.tonRubRate)
                        )})`}
                  </span>
                )}
              </button>

              {/* Case contents with live NFT trend */}
              <p className="mb-2 text-xs font-extrabold text-[#0B2342]">Содержимое кейса</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {selectedCase.prizes.map((p) => {
                  const style = rarityStyles(p.rarity);
                  const trend = rates.giftTrends[p.id] || 0;
                  return (
                    <div
                      key={p.id}
                      className={`flex flex-col items-center rounded-2xl border p-2.5 text-center ${style.bgClass}`}
                    >
                      <GiftEmojiBadge
                        prizeId={p.id}
                        image={p.image}
                        icon={p.icon}
                        emoji={p.emoji}
                        alt={p.name}
                        size="lg"
                      />
                      <span className="mt-1.5 line-clamp-1 text-xs font-extrabold text-[#0B2342]">
                        {p.name}
                      </span>
                      <span className="text-[11px] font-bold text-[#1558BD] tabular-nums">
                        {formatRub(p.priceRub)}
                      </span>
                      {trend !== 0 && (
                        <span
                          className={`mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-bold tabular-nums ${
                            trend > 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {trend > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                          {trend > 0 ? `+${trend}%` : `${trend}%`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
