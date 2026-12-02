import { AlertTriangle, CheckCircle2, Clock, MinusCircle, XCircle } from 'lucide-react';
import { CheckOutcome, VerificationOutcome } from '../types/survey';

interface StatusIndicatorProps {
  status: VerificationOutcome | CheckOutcome;
  size?: 'sm' | 'md';
}

export function StatusIndicator({ status, size = 'sm' }: StatusIndicatorProps) {
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-4.5 h-4.5';
  const textSize = size === 'sm' ? 'text-xs' : 'text-sm';

  switch (status) {
    case 'VERIFIED':
    case 'PASS':
      return (
        <span className={`inline-flex items-center gap-1.5 font-semibold tracking-tight text-emerald-700 whitespace-nowrap ${textSize}`}>
          <CheckCircle2 className={`${iconSize} shrink-0 text-emerald-600`} aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'HOLD':
    case 'WARN':
      return (
        <span className={`inline-flex items-center gap-1.5 font-semibold tracking-tight text-amber-700 whitespace-nowrap ${textSize}`}>
          <Clock className={`${iconSize} shrink-0 text-amber-600`} aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'NOT AVAILABLE':
      return (
        <span className={`inline-flex items-center gap-1.5 font-semibold tracking-tight text-slate-600 whitespace-nowrap ${textSize}`}>
          <MinusCircle className={`${iconSize} shrink-0 text-slate-500`} aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'FLAGGED':
    case 'FAIL':
      return (
        <span className={`inline-flex items-center gap-1.5 font-semibold tracking-tight text-red-700 whitespace-nowrap ${textSize}`}>
          {status === 'FLAGGED' ? (
            <AlertTriangle className={`${iconSize} shrink-0 text-red-600`} aria-hidden="true" />
          ) : (
            <XCircle className={`${iconSize} shrink-0 text-red-600`} aria-hidden="true" />
          )}
          <span>{status}</span>
        </span>
      );
  }
}
