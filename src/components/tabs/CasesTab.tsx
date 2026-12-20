import React, { useEffect, useRef, useState } from 'react';
import { Clock, Gift, Sparkles, Star, Zap } from 'lucide-react';
import { CASES_CATALOG } from '../../data/catalog';
import {
  formatDurationMs,
  formatRub,
  formatStars,
  getDailyCaseRemainingMs,
  rollCasePrize,
  starsToRub,
  starsToTon,
} from '../../game/rules';
import type { CaseConfig, GiftPrize, MarketRates } from '../../types/game';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GiftEmojiBadge, rarityStyles } from '../GameArtwork';

interface CasesTabProps {
  stars: number;
  rates: MarketRates;
  lastDailyCaseAt: number | null;
  soundEnabled: boolean;
  onOpenCases: (caseConfig: CaseConfig, wonPrizes: GiftPrize[]) => void;
}

const QUANTITIES = [1, 2, 3, 5] as const;

export const CasesTab: React.FC<CasesTabProps> = ({
  stars,
  rates,
  lastDailyCaseAt,
  soundEnabled,
  onOpenCases,
}) => {
  const [now, setNow] = useState(() => Date.now());
  const [spinMode, setSpinMode] = useState<'instant' | 'slow'>('slow');
  const [quantity, setQuantity] = useState<number>(1);
  const [openingCase, setOpeningCase] = useState<CaseConfig | null>(null);
  const [reelItems, setReelItems] = useState<GiftPrize[]>([]);
  const [offsetPx, setOffsetPx] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [wonPrizes, setWonPrizes] = useState<GiftPrize[]>([]);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearInterval(id);
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const dailyRemainMs = getDailyCaseRemainingMs(lastDailyCaseAt, now);

  const startOpen = (cfg: CaseConfig) => {
    if (isSpinning) return;
    const effectiveQty = cfg.isDaily ? 1 : quantity;
    const totalCost = cfg.price * effectiveQty;
    if (cfg.isDaily && dailyRemainMs > 0) return;
    if (!cfg.isDaily && stars < totalCost) return;

    const winners = Array.from({ length: effectiveQty }, () => rollCasePrize(cfg));
    setOpeningCase(cfg);
    setWonPrizes([]);
    playClickSound(soundEnabled);
    triggerHaptic('light');

    const finalize = () => {
      setIsSpinning(false);
      setWonPrizes(winners);
      onOpenCases(cfg, winners);
      const totalValue = winners.reduce((s, w) => s + w.starsValue, 0);
      if (totalValue > 0) {
        playWinSound(soundEnabled);
        triggerHaptic('success');
      } else {
        playLoseSound(soundEnabled);
      }
    };

    if (spinMode === 'instant') {
      finalize();
      return;
    }

    // Slow animated reel displaying the first won item
    const items: GiftPrize[] = [];
    for (let i = 0; i < 34; i++) {
      items.push(cfg.prizes[Math.floor(Math.random() * cfg.prizes.length)]);
    }
    const targetIdx = 26;
    items[targetIdx] = winners[0];

    setReelItems(items);
    setOffsetPx(0);
    setIsSpinning(true);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setOffsetPx(targetIdx * 116 - 140);
      });
    });

    spinTimerRef.current = window.setTimeout(() => {
      spinTimerRef.current = null;
      finalize();
    }, 3200);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header + Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0B2342]">
            Кейсы и NFT подарки
          </h2>
          <p className="mt-1 text-xs font-medium text-[#506A8E] sm:text-sm">
            Реальные подарки Telegram · курс 1 ★ ≈ {rates.starsRubRate.toFixed(2)} ₽ · 1 TON ≈ {Math.round(rates.tonRubRate).toLocaleString('ru-RU')} ₽
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Spin speed toggle */}
          <div className="flex rounded-xl border border-[#D4E3FA] bg-white p-1">
            <button
              type="button"
              disabled={isSpinning}
              onClick={() => setSpinMode('instant')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                spinMode === 'instant' ? 'bg-[#1D6FE2] text-white' : 'text-[#506A8E]'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Моментально</span>
            </button>
            <button
              type="button"
              disabled={isSpinning}
              onClick={() => setSpinMode('slow')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                spinMode === 'slow' ? 'bg-[#0B2342] text-white' : 'text-[#506A8E]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Медленно</span>
            </button>
          </div>

          {/* Quantity selector */}
          <div className="flex rounded-xl border border-[#D4E3FA] bg-white p-1">
            {QUANTITIES.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isSpinning}
                onClick={() => setQuantity(q)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold tabular-nums transition ${
                  quantity === q ? 'bg-[#1D6FE2] text-white' : 'text-[#506A8E]'
                }`}
              >
                ×{q}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active Opening Panel */}
      {openingCase && (
        <section className="overflow-hidden rounded-[26px] border border-[#BFD8FB] bg-white p-4 shadow-lg sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-extrabold text-[#0B2342]">
              {openingCase.name}
              {wonPrizes.length > 1 && <span className="ml-1.5 text-xs font-bold text-[#1D6FE2]">×{wonPrizes.length}</span>}
            </h3>
            {!isSpinning && (
              <button
                type="button"
                onClick={() => {
                  setOpeningCase(null);
                  setWonPrizes([]);
                }}
                className="text-xs font-bold text-[#1D6FE2] hover:underline"
              >
                Скрыть
              </button>
            )}
          </div>

          {spinMode === 'slow' && reelItems.length > 0 && (isSpinning || wonPrizes.length === 1) && (
            <div className="relative overflow-hidden rounded-2xl border border-[#C6DDFB] bg-gradient-to-b from-[#EFF6FF] to-[#DBEAFE] py-3">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 top-0 left-1/2 z-10 w-0.5 -translate-x-1/2 bg-[#F59E0B] shadow-[0_0_12px_#F59E0B]"
              />
              <div
                className="flex gap-2 px-2"
                style={{
                  transform: `translateX(-${offsetPx}px)`,
                  transition: isSpinning ? 'transform 3100ms cubic-bezier(0.08, 0.85, 0.14, 1)' : 'none',
                }}
              >
                {reelItems.map((item, idx) => {
                  const style = rarityStyles(item.rarity);
                  return (
                    <div
                      key={idx}
                      className={`flex h-28 w-[108px] shrink-0 flex-col items-center justify-center rounded-xl border p-2 text-center ${style.bgClass}`}
                    >
                      <GiftEmojiBadge emoji={item.emoji} size="lg" />
                      <span className="mt-1.5 line-clamp-1 text-[10px] font-bold text-[#0B2342]">
                        {item.name}
                      </span>
                      <span className="text-[10px] font-extrabold text-[#92400E] tabular-nums">
                        {item.starsValue} ★
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {wonPrizes.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 animate-pop-in">
              {wonPrizes.map((prize, i) => {
                const style = rarityStyles(prize.rarity);
                return (
                  <div
                    key={`${prize.id}-${i}`}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${style.bgClass} ${style.glowClass}`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <GiftEmojiBadge emoji={prize.emoji} size="lg" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold text-[#506A8E]">{style.label}</p>
                        <p className="truncate font-display text-sm font-extrabold text-[#0B2342]">
                          {prize.name}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="inline-flex items-center gap-1 text-xs font-extrabold text-[#92400E]">
                        <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                        {formatStars(prize.starsValue)}
                      </p>
                      <p className="text-[10px] font-semibold text-[#506A8E]">
                        {formatRub(starsToRub(prize.starsValue, rates.starsRubRate))}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Case Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {CASES_CATALOG.map((cfg) => {
          const effectiveQty = cfg.isDaily ? 1 : quantity;
          const totalCost = cfg.price * effectiveQty;
          const lockedDaily = Boolean(cfg.isDaily && dailyRemainMs > 0);
          const cantAfford = !cfg.isDaily && stars < totalCost;
          const disabled = isSpinning || lockedDaily || cantAfford;
          const maxPrize = Math.max(...cfg.prizes.map((p) => p.starsValue));

          return (
            <article
              key={cfg.id}
              className="frost-card flex flex-col justify-between gap-4 overflow-hidden rounded-[26px] border border-[#CBE0FD] bg-white p-4 shadow-sm sm:p-5"
            >
              {/* Top hero banner inside card */}
              <div
                className="relative flex flex-col gap-3 overflow-hidden rounded-2xl p-4 text-white"
                style={{
                  background: `linear-gradient(135deg, ${cfg.accentFrom}, ${cfg.accentTo})`,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded-lg border border-white/30 bg-white/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide backdrop-blur-xs">
                      {cfg.tag || 'CASE'}
                    </span>
                    <h3 className="mt-2 font-display text-lg font-extrabold">{cfg.name}</h3>
                    <p className="text-xs font-medium text-sky-100/90">{cfg.subtitle}</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-[10px] font-bold text-sky-100/80">Макс. дроп</p>
                    <p className="font-display text-base font-extrabold text-[#FDE047]">
                      {formatStars(maxPrize)} ★
                    </p>
                    {maxPrize > 0 && (
                      <p className="text-[10px] font-semibold text-sky-100/85">
                        {formatRub(starsToRub(maxPrize, rates.starsRubRate))}
                      </p>
                    )}
                  </div>
                </div>

                {/* Real gift previews strip */}
                <div className="flex gap-1.5 overflow-x-auto pt-1 no-scrollbar">
                  {cfg.prizes.map((p) => (
                    <div
                      key={p.id}
                      className="flex min-w-[54px] shrink-0 flex-col items-center rounded-xl border border-white/25 bg-white/15 px-1.5 py-1.5 text-center backdrop-blur-xs"
                    >
                      <GiftEmojiBadge emoji={p.emoji} size="md" />
                      <span className="mt-0.5 text-[9px] font-extrabold tabular-nums text-white">
                        {p.starsValue} ★
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-[#506A8E] tabular-nums">
                  {cfg.isDaily ? (
                    <span className="font-semibold">1 раз в 24 часа</span>
                  ) : (
                    <span>
                      <strong className="text-[#0B2342]">{formatRub(starsToRub(totalCost, rates.starsRubRate))}</strong>{' '}
                      · {starsToTon(totalCost, rates)} TON
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => startOpen(cfg)}
                  className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition ${
                    lockedDaily
                      ? 'bg-[#E6F0FF] text-[#3C5C84]'
                      : cantAfford
                        ? 'bg-[#E5EDF8] text-[#8399B7]'
                        : 'bg-[#1D6FE2] text-white shadow-[0_8px_18px_-8px_rgba(29,111,226,0.7)] hover:bg-[#1558BD] active:scale-[0.98]'
                  }`}
                >
                  {lockedDaily ? (
                    <>
                      <Clock className="h-4 w-4" />
                      <span className="tabular-nums">Через {formatDurationMs(dailyRemainMs)}</span>
                    </>
                  ) : cfg.isDaily ? (
                    <>
                      <Gift className="h-4 w-4" />
                      <span>Открыть</span>
                    </>
                  ) : (
                    <>
                      <span>Открыть {effectiveQty > 1 ? `×${effectiveQty}` : ''}</span>
                      <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                      <span className="tabular-nums">{formatStars(totalCost)}</span>
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
