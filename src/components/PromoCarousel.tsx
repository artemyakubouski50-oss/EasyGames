import React, { useEffect, useState } from 'react';
import { ChevronRight, Gift, Sparkles, Star } from 'lucide-react';

interface PromoCarouselProps {
  onOpenGiveaways: () => void;
  onOpenCases: () => void;
  onOpenTasks: () => void;
}

interface Slide {
  id: string;
  kicker: string;
  title: string;
  meta: string;
  gradient: string;
  icon: 'gift' | 'case' | 'star';
  action: () => void;
}

export const PromoCarousel: React.FC<PromoCarouselProps> = ({
  onOpenGiveaways,
  onOpenCases,
  onOpenTasks,
}) => {
  const slides: Slide[] = [
    {
      id: 'giveaway',
      kicker: 'Розыгрыш от EasyGames',
      title: '200 зимних подарков',
      meta: '31 декабря · Призы и топ',
      gradient: 'from-[#0F3575] via-[#1D6FE2] to-[#38BDF8]',
      icon: 'gift',
      action: onOpenGiveaways,
    },
    {
      id: 'free-case',
      kicker: 'Каждый день бесплатно',
      title: 'Бесплатный кейс 2027',
      meta: 'Внутри подарки и звёзды',
      gradient: 'from-[#1558BD] via-[#0EA5E9] to-[#0284C7]',
      icon: 'case',
      action: onOpenCases,
    },
    {
      id: 'tasks',
      kicker: 'Быстрые бонусы',
      title: 'Выполняй задания',
      meta: 'Получай звёзды на баланс',
      gradient: 'from-[#1E3A8A] via-[#2563EB] to-[#3B82F6]',
      icon: 'star',
      action: onOpenTasks,
    },
  ];

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [slides.length]);

  const current = slides[activeIndex];

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={current.action}
        className={`group relative flex w-full items-center justify-between overflow-hidden rounded-[22px] bg-gradient-to-r ${current.gradient} px-5 py-4 text-left text-white shadow-[0_14px_28px_-14px_rgba(21,88,189,0.58)] transition active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D6FE2]`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 -top-8 h-32 w-32 rounded-full bg-white/15 blur-xl"
        />
        <div className="relative z-10 min-w-0 pr-3">
          <p className="text-xs font-semibold text-sky-100">{current.kicker}</p>
          <p className="mt-0.5 font-display text-lg font-extrabold leading-tight tracking-tight sm:text-xl">
            {current.title}
          </p>
          <p className="mt-1 text-xs font-medium text-white/85">{current.meta}</p>
        </div>

        <div className="relative z-10 flex shrink-0 items-center gap-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/30 bg-white/15 backdrop-blur-xs">
            {current.icon === 'gift' && <Gift className="h-6 w-6 text-white" />}
            {current.icon === 'case' && <Sparkles className="h-6 w-6 text-amber-200" />}
            {current.icon === 'star' && <Star className="h-6 w-6 fill-amber-300 text-amber-300" />}
          </div>
          <ChevronRight className="h-5 w-5 text-white/80 transition-transform group-hover:translate-x-0.5" />
        </div>
      </button>

      <div className="flex items-center justify-center gap-1.5" role="tablist" aria-label="Слайды акций">
        {slides.map((slide, idx) => (
          <button
            key={slide.id}
            type="button"
            role="tab"
            aria-selected={idx === activeIndex}
            aria-label={slide.title}
            onClick={() => setActiveIndex(idx)}
            className={`h-1.5 rounded-full transition-all ${
              idx === activeIndex ? 'w-6 bg-[#1D6FE2]' : 'w-2 bg-[#BFDBFE] hover:bg-[#93C5FD]'
            }`}
          />
        ))}
      </div>
    </div>
  );
};
