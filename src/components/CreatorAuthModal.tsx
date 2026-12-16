import React, { useEffect, useRef, useState } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';

interface CreatorAuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const CREATOR_PASSCODE = 'PS2026';

export const CreatorAuthModal: React.FC<CreatorAuthModalProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setCode('');
      setError('');
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim().toUpperCase() === CREATOR_PASSCODE) {
      onSuccess();
      onClose();
    } else {
      setError('รหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบรหัสผู้สร้างสรรค์อีกครั้ง');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="creator-auth-title"
    >
      <div
        className="bg-white border border-slate-200 rounded-xl max-w-md w-full shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-blue-700" />
            <h2 id="creator-auth-title" className="text-base font-bold text-slate-900">
              เข้าสู่โหมดผู้สร้างสรรค์ (ผู้จัดงาน)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            สำหรับคณะครูและทีมผู้จัดงานโรงเรียนบ้านป่าเสร้า เพื่อแก้ไขข้อมูลจุดกิจกรรม ย้ายตำแหน่ง ยืดขยายขนาด หรือเพิ่มเต็นท์และร้านค้าใหม่
          </p>

          <div>
            <label
              htmlFor="creator-passcode-input"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              รหัสผ่านผู้สร้างสรรค์
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                id="creator-passcode-input"
                type="password"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (error) setError('');
                }}
                placeholder="กรอกรหัสผ่าน..."
                autoComplete="off"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                required
              />
            </div>
            {error && (
              <p className="text-xs text-red-600 font-medium mt-1.5">{error}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              ยืนยันเข้าสู่โหมดผู้สร้างสรรค์
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
