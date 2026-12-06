import React, { useEffect, useRef } from 'react';

interface OtpCodeInputProps {
  value: string;
  onChange: (nextCode: string) => void;
  disabled?: boolean;
  hasError?: boolean;
  autoFocus?: boolean;
}

const DIGIT_COUNT = 6;

export function OtpCodeInput({
  value,
  onChange,
  disabled = false,
  hasError = false,
  autoFocus = true,
}: OtpCodeInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: DIGIT_COUNT }, (_, idx) => value[idx] ?? '');

  useEffect(() => {
    if (autoFocus && !disabled) {
      inputRefs.current[0]?.focus();
    }
  }, [autoFocus, disabled]);

  const updateDigitAt = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      onChange(next.join('').slice(0, DIGIT_COUNT));
      return;
    }

    // Handle multi-digit autofill or paste directly into an input
    if (cleaned.length > 1) {
      const next = [...digits];
      for (let offset = 0; offset < cleaned.length && index + offset < DIGIT_COUNT; offset += 1) {
        next[index + offset] = cleaned[offset];
      }
      const joined = next.join('').slice(0, DIGIT_COUNT);
      onChange(joined);
      const focusIdx = Math.min(index + cleaned.length, DIGIT_COUNT - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned[0];
    onChange(next.join('').slice(0, DIGIT_COUNT));
    if (index < DIGIT_COUNT - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        onChange(next.join(''));
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        onChange(next.join(''));
        inputRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < DIGIT_COUNT - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, DIGIT_COUNT);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    const focusIdx = Math.min(pasted.length, DIGIT_COUNT - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  return (
    <div
      className="grid grid-cols-6 gap-2 sm:gap-2.5"
      role="group"
      aria-label="6-digit one-time verification code"
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${idx + 1} of ${DIGIT_COUNT}`}
          disabled={disabled}
          value={digit}
          onChange={(e) => updateDigitAt(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.currentTarget.select()}
          className={`h-12 sm:h-13 w-full text-center font-mono text-lg sm:text-xl font-bold rounded-[10px] bg-[#0B1A2E] text-[#F1F5F9] border transition-all duration-200 focus:outline-none focus:ring-2 disabled:opacity-50 ${
            hasError
              ? 'border-red-400/70 focus:border-red-400 focus:ring-red-400/25'
              : digit
                ? 'border-[#14B8A6] focus:border-[#22D3EE] focus:ring-[#14B8A6]/30'
                : 'border-[#1E3A5F] focus:border-[#14B8A6] focus:ring-[#14B8A6]/30'
          }`}
        />
      ))}
    </div>
  );
}
