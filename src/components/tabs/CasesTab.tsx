import React, { useEffect, useState } from 'react';
import { Box, Clock, Gift, Star } from 'lucide-react';
import { CASES_CATALOG } from '../../data/catalog';
import {
  formatDurationMs,
  formatStars,
  getDailyCaseRemainingMs,
  rollCasePrize,
} from '../../game/rules';
import type { CaseConfig, GiftPrize } from '../../types/game';
import { playClickSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GiftIcon, rarityStyles } from '../GameArtwork';

interface CasesTabProps {
  stars: number;
  lastDailyCaseAt: number | null;
  soundEnabled: boolean;
  onOpenCase: (caseConfig: CaseConfig, wonPrize: GiftPrize) => void;
}

export const CasesTab: React.FC<CasesTabProps> = ({
  stars,
  lastDailyCaseAt,
  soundEnabled,
  onOpenCase,
}) => {
  const [now, setNow] = useState(() => Date.now());
  const [openingCase, setOpeningCase] = useState<CaseConfig | null>(null);
  const [reelItems, setReelItems] = useState<GiftPrize[]>([]);
  const [offsetPx, setOffsetPx] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [wonPrize, setWonPrize] = useState<GiftPrize | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const dailyRemainMs = getDailyCaseRemainingMs(lastDailyCaseAt, now);

  const startOpen = (cfg: CaseConfig) => {
    if (isSpinning) return;
    if (cfg.isDaily && dailyRemainMs > 0) return;
    if (!cfg.isDaily && stars < cfg.price) return;

    const winner = rollCasePrize(cfg);
    const items: GiftPrize[] = [];
    for (let i = 0; i < 32; i++) {
      items.push(cfg.prizes[Math.floor(Math.random() * cfg.prizes.length)]);
    }
    const targetIdx = 24;
    items[targetIdx] = winner;

    setOpeningCase(cfg);
    setReelItems(items);
    setWonPrize(null);
    setOffsetPx(0);
    setIsSpinning(true);
    playClickSound(soundEnabled);
    triggerHaptic('light');

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        // Each reel slot is 104px wide + 8px gap = 112px
        setOffsetPx(targetIdx * 112 - 140);
      });
    });

    window.setTimeout(() => {
      setIsSpinning(false);
      setWonPrize(winner);
      onOpenCase(cfg, winner);
      playWinSound(soundEnabled);
      triggerHaptic('success');
    }, 2350);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0B2342]">
          Кейсы EasyGames
        </h2>
        <p className="mt-1 text-xs font-medium text-[#506A8E] sm:text-sm">
          Бесплатный новогодний кейс каждые 24 часа и зимние коллекции подарков
        </p>
      </div>

      {openingCase && (
        <section className="overflow-hidden rounded-[26px] border border-[#BFD8FB] bg-white p-4 shadow-md sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-extrabold text-[#0B2342]">
              {openingCase.name}
            </h3>
            {!isSpinning && (
              <button
                type="button"
                onClick={() => setOpeningCase(null)}
                className="text-xs font-bold text-[#1D6FE2] hover:underline"
              >
                Скрыть
              </button>
            )}
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-[#C6DDFB] bg-[#EEF5FF] py-3">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 top-0 left-1/2 z-10 w-0.5 -translate-x-1/2 bg-[#F59E0B] shadow-[0_0_10px_#F59E0B]"
            />
            <div
              className="flex gap-2 px-2"
              style={{
                transform: `translateX(-${offsetPx}px)`,
                transition: isSpinning ? 'transform 2250ms cubic-bezier(0.12, 0.85, 0.16, 1)' : 'none',
              }}
            >
              {reelItems.map((item, idx) => {
                const style = rarityStyles(item.rarity);
                return (
                  <div
                    key={idx}
                    className={`flex h-28 w-[104px] shrink-0 flex-col items-center justify-center rounded-xl border p-2 text-center ${style.bgClass}`}
                  >
                    <GiftIcon icon={item.icon} className={`h-8 w-8 ${style.colorClass}`} />
                    <span className="mt-1.5 line-clamp-1 text-[11px] font-bold text-[#0B2342]">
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

          {wonPrize && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFE2FC] bg-[#F4F9FF] p-3.5 animate-pop-in">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#1D6FE2] text-white">
                  <GiftIcon icon={wonPrize.icon} className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#1558BD]">Вы выиграли</p>
                  <p className="font-display text-base font-extrabold text-[#0B2342]">
                    {wonPrize.name}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-sm font-extrabold text-[#92400E] tabular-nums">
                <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
                {formatStars(wonPrize.starsValue)}
              </span>
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {CASES_CATALOG.map((cfg) => {
          const lockedDaily = Boolean(cfg.isDaily && dailyRemainMs > 0);
          const cantAfford = !cfg.isDaily && stars < cfg.price;
          const disabled = isSpinning || lockedDaily || cantAfford;

          return (
            <article
              key={cfg.id}
              className="frost-card flex flex-col justify-between gap-4 overflow-hidden rounded-[24px] p-4"
            >
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-white shadow-md"
                  style={{
                    background: `linear-gradient(135deg, ${cfg.accentFrom}, ${cfg.accentTo})`,
                  }}
                >
                  {cfg.isDaily ? <Gift className="h-8 w-8" /> : <Box className="h-8 w-8" />}
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-base font-extrabold text-[#0B2342]">
                    {cfg.name}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-[#506A8E]">{cfg.subtitle}</p>
                  <p className="mt-1 text-[11px] font-bold text-[#1558BD] tabular-nums">
                    До {formatStars(Math.max(...cfg.prizes.map((p) => p.starsValue)))} ★
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={disabled}
                onClick={() => startOpen(cfg)}
                className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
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
                  <span>Открыть бесплатно</span>
                ) : (
                  <>
                    <span>Открыть за</span>
                    <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                    <span className="tabular-nums">{cfg.price}</span>
                  </>
                )}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
};
