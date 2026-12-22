import React, { useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap, useGSAP, useReducedMotion } from '../../lib/motion';

gsap.registerPlugin(ScrollTrigger);

interface SplitRevealTextProps {
  text: string;
  as?: 'h2' | 'h3' | 'p';
  className?: string;
}

export const SplitRevealText: React.FC<SplitRevealTextProps> = ({
  text,
  as = 'h2',
  className = '',
}) => {
  const wrapRef = useRef<HTMLHeadingElement | null>(null);
  const reducedMotion = useReducedMotion();
  const words = text.split(' ');

  useGSAP(
    () => {
      if (reducedMotion || !wrapRef.current) return;
      const wordEls = gsap.utils.toArray<HTMLElement>('.vsplit-word', wrapRef.current);
      if (!wordEls.length) return;

      gsap.fromTo(
        wordEls,
        {
          yPercent: 68,
          opacity: 0.15,
        },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.56,
          stagger: 0.04,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: wrapRef.current,
            start: 'top 88%',
            once: true,
          },
        }
      );
    },
    { scope: wrapRef, dependencies: [text, reducedMotion] }
  );

  const Tag = as;

  return (
    <Tag ref={wrapRef} className={`vsplit-text ${className}`}>
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <span className="vsplit-mask">
            <span className="vsplit-word">{word}</span>
          </span>
          {idx < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </Tag>
  );
};
