import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [confirm, setConfirm] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const processingRef = useRef(false);
  const dialogPanelRef = useRef(null);

  useModalFocusTrap(Boolean(confirm), dialogPanelRef);

  const requestConfirm = useCallback((message, onConfirm, options = {}) => {
    setConfirm({
      message,
      onConfirm,
      title: options.title || 'Confirm Action',
      confirmText: options.confirmText || 'Confirm',
      cancelText: options.cancelText || 'Cancel',
      variant: options.variant || 'danger'
    });
  }, []);

  const handleClose = useCallback(() => {
    if (processingRef.current) return;
    setConfirm(null);
  }, []);

  const handleConfirm = useCallback(async () => {
    if (!confirm || processingRef.current) return;
    processingRef.current = true;
    setIsProcessing(true);
    try {
      await confirm.onConfirm();
      setConfirm(null);
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  }, [confirm]);

  useEffect(() => {
    if (!confirm) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirm, handleClose]);

  const confirmBtnClass = confirm?.variant === 'primary'
    ? 'bg-blue-600 hover:bg-blue-700 text-white'
    : 'bg-red-600 hover:bg-red-700 text-white';

  return (
    <ConfirmContext.Provider value={{ requestConfirm }}>
      {children}
      {confirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
        >
          <div
            ref={dialogPanelRef}
            tabIndex={-1}
            className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 sm:p-6 transition-all focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="confirm-dialog-title" className="text-lg font-bold text-gray-900 mb-2">
              {confirm.title}
            </h3>
            <p className="text-gray-600 mb-6 text-sm leading-relaxed">{confirm.message}</p>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3">
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleClose}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-100 disabled:opacity-50"
              >
                {confirm.cancelText}
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleConfirm}
                className={`w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl text-sm font-bold transition-colors disabled:opacity-60 ${confirmBtnClass}`}
              >
                {isProcessing ? 'Please wait...' : confirm.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  return useContext(ConfirmContext);
}
