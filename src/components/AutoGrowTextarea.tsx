import React, { useEffect, useRef } from 'react';

interface AutoGrowTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  maxHeightPx?: number;
  onSubmitEnter?: () => void;
}

export function AutoGrowTextarea({
  value,
  onChange,
  maxHeightPx = 136,
  onSubmitEnter,
  className = '',
  onKeyDown,
  ...rest
}: AutoGrowTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    const next = Math.min(el.scrollHeight, maxHeightPx);
    el.style.height = `${Math.max(next, 40)}px`;
    el.style.overflowY = el.scrollHeight > maxHeightPx ? 'auto' : 'hidden';
  }, [value, maxHeightPx]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || !onSubmitEnter) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      const isFinePointer =
        typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches;
      if (isFinePointer) {
        e.preventDefault();
        onSubmitEnter();
      }
    }
  };

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={onChange}
      onKeyDown={handleKeyDown}
      className={`resize-none leading-snug ${className}`}
      {...rest}
    />
  );
}
