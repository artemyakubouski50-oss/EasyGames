import React from 'react';
import { Check, Clock, Gift, Star, Users } from 'lucide-react';
import { GIVEAWAYS_LIST } from '../../data/catalog';
import { formatStars } from '../../game/rules';
import { GameModalShell } from '../GameModalShell';

interface GiveawaysModalProps {
  stars: number;
  joinedIds: string[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onJoin: (id: string, title: string, entryFee: number) => boolean;
  onClose: () => void;
}

export const GiveawaysModal: React.FC<GiveawaysModalProps> = ({
  stars,
  joinedIds,
  soundEnabled,
  onToggleSound,
  onJoin,
  onClose,
}) => {
  return (
    <GameModalShell
      title="Розыгрыши"
      subtitle="6 активных новогодних пулов"
      stars={stars}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-3">
        {GIVEAWAYS_LIST.map((gw) => {
          const joined = joinedIds.includes(gw.id);
          const canAfford = stars >= gw.entryFee;

          return (
            <div
              key={gw.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-4 shadow-xs sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1D6FE2] to-[#0B3B8C] text-white shadow-sm">
                  <Gift className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-extrabold text-[#0B2342] sm:text-base">
                    {gw.title}
                  </h3>
                  <p className="mt-0.5 text-xs font-semibold text-[#1558BD]">
                    Приз: {gw.prizeLabel} · Пул {formatStars(gw.starsPool)} ★
                  </p>
                  <div className="mt-1.5 flex items-center gap-3 text-[11px] font-medium text-[#506A8E] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {formatStars(gw.participants + (joined ? 1 : 0))}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {gw.endsInHours} ч
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={joined || !canAfford}
                onClick={() => onJoin(gw.id, gw.title, gw.entryFee)}
                className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  joined
                    ? 'border border-[#BBDCFF] bg-[#E8F3FF] text-[#1558BD]'
                    : canAfford
                      ? 'bg-[#1D6FE2] text-white shadow-sm hover:bg-[#1558BD] active:scale-95'
                      : 'bg-[#E5EDF8] text-[#8399B7]'
                }`}
              >
                {joined ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Вы участвуете</span>
                  </>
                ) : gw.entryFee === 0 ? (
                  <span>Участвовать бесплатно</span>
                ) : (
                  <>
                    <span>Участвовать</span>
                    <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                    <span className="tabular-nums">{gw.entryFee}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </GameModalShell>
  );
};
