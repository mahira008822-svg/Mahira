import { useState } from 'react';
import { Check, Copy, Phone, PhoneForwarded } from 'lucide-react';
import { buildTelHrefSafe } from '../lib/recoveryAndOtp';

interface SmartCallButtonProps {
  phone: string;
  label: string;
  onCallLogged?: (summary: string) => void;
}

export function SmartCallButton({
  phone,
  label,
  onCallLogged,
}: SmartCallButtonProps) {
  const [callState, setCallState] = useState<'idle' | 'ready'>('idle');
  const [copied, setCopied] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  const telHref = buildTelHrefSafe(phone);

  const copyPhoneToClipboard = async () => {
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(phone);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok) {
      try {
        const el = document.createElement('textarea');
        el.value = phone;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        ok = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        ok = false;
      }
    }

    setCopied(ok);
    return ok;
  };

  const handleTriggerCall = async () => {
    const didCopy = await copyPhoneToClipboard();
    setCallState('ready');
    const msg = didCopy
      ? `Dialer link (tel:) ready and ${phone} copied to clipboard.`
      : `Dialer link (tel:) ready for ${phone}.`;
    setStatusNote(msg);
    onCallLogged?.(`Call fallback triggered for ${label} (${phone}) — ${msg}`);
  };

  return (
    <div className="border border-slate-200 rounded-lg bg-slate-50/80 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-900 truncate">{label}</p>
          <p className="text-xs font-mono tabular-nums text-slate-600">{phone}</p>
        </div>

        <button
          type="button"
          onClick={handleTriggerCall}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Phone className="w-3.5 h-3.5" />
          Call {label}
        </button>
      </div>

      {callState === 'ready' ? (
        <div
          role="status"
          aria-live="polite"
          className="pt-2 border-t border-slate-200/80 space-y-2"
        >
          <p className="text-xs text-slate-700">{statusNote}</p>
          <div className="flex items-center gap-2 flex-wrap">
            <a
              href={telHref}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors whitespace-nowrap"
            >
              <PhoneForwarded className="w-3.5 h-3.5" />
              Open Phone Dialer ({phone})
            </a>

            <button
              type="button"
              onClick={async () => {
                await copyPhoneToClipboard();
                setStatusNote(`Copied ${phone} to clipboard.`);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  Copied Number
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Number
                </>
              )}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
