'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X, XCircle } from 'lucide-react';

export interface ToastState {
  type: 'success' | 'error' | 'info';
  message: string;
}

/**
 * Notificación flotante no bloqueante para reemplazar alert() nativo.
 */
export function ToastBanner({
  toast,
  onClose,
}: {
  toast: ToastState | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, 4500);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;

  const styles =
    toast.type === 'success'
      ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200'
      : toast.type === 'error'
        ? 'bg-rose-950/95 border-rose-500/40 text-rose-200'
        : 'bg-[#1A1D25]/95 border-sky-500/40 text-sky-200';

  const Icon =
    toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? XCircle : Info;

  return (
    <div className="fixed bottom-5 right-5 z-[80] max-w-sm w-full px-4 sm:px-0 pointer-events-none">
      <div
        className={`pointer-events-auto flex items-start gap-2.5 p-3.5 rounded-2xl border shadow-2xl backdrop-blur-md text-xs font-semibold animate-in fade-in slide-in-from-bottom-3 duration-200 ${styles}`}
      >
        <Icon className="w-4 h-4 shrink-0 mt-0.5" />
        <span className="flex-1 leading-relaxed">{toast.message}</span>
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 rounded-md hover:bg-white/10 transition shrink-0"
          aria-label="Cerrar notificación"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

/**
 * Modal de confirmación / solicitud de texto para reemplazar confirm() y prompt() nativos.
 */
export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'primary',
  loading = false,
  inputLabel,
  inputPlaceholder,
  inputMinLength = 0,
  onCancel,
  onConfirm,
}: {
  isOpen: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger';
  loading?: boolean;
  inputLabel?: string;
  inputPlaceholder?: string;
  inputMinLength?: number;
  onCancel: () => void;
  onConfirm: (inputValue?: string) => void;
}) {
  const [inputValue, setInputValue] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setInputValue('');
      setInputError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (inputLabel && inputMinLength > 0 && inputValue.trim().length < inputMinLength) {
      setInputError(`Ingresa al menos ${inputMinLength} caracteres para continuar.`);
      return;
    }
    onConfirm(inputLabel ? inputValue.trim() : undefined);
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#1A1D25] border border-white/10 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 text-slate-100 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                variant === 'danger'
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
            <h3 className="text-sm sm:text-base font-bold text-white">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {description && <p className="text-xs text-slate-300 leading-relaxed">{description}</p>}

        {inputLabel && (
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-300">{inputLabel}</label>
            <textarea
              rows={3}
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (inputError) setInputError(null);
              }}
              placeholder={inputPlaceholder}
              className="w-full px-3 py-2 bg-[#14161E] border border-white/10 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/50"
            />
            {inputError && <p className="text-[11px] font-semibold text-rose-400">{inputError}</p>}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs border border-white/10 transition disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={loading}
            className={`px-4 py-2 rounded-xl font-bold text-xs transition flex items-center gap-1.5 disabled:opacity-50 ${
              variant === 'danger'
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-gradient-to-r from-upt-gold to-amber-400 hover:brightness-110 text-slate-950'
            }`}
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
