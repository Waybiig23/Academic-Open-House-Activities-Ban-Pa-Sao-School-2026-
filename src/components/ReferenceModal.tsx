import React from 'react';
import { X } from 'lucide-react';

interface ReferenceModalProps {
  open: boolean;
  onClose: () => void;
}

export const ReferenceModal: React.FC<ReferenceModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ref-modal-title"
    >
      <div
        className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="ref-modal-title" className="text-base font-bold text-slate-900">
              ภาพอ้างอิงสถานที่จริงและแบบร่างผังงานต้นฉบับ
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ข้อมูลจากภาพถ่ายดาวเทียมโรงเรียนบ้านป่าเสร้าและแบบร่างการจัดโซนกิจกรรมเปิดบ้านวิชาการ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-6">
          <figure className="space-y-2">
            <div className="aspect-[3/4] bg-slate-100 rounded-lg overflow-hidden border border-slate-200">
              <img
                src="./assets/aistudio/954184106_1553136683314956_4527455078742660684_n_d60102d7.jpg"
                alt="แผนที่ดาวเทียมโรงเรียนบ้านป่าเสร้า"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <figcaption className="text-xs text-slate-600">
              01. แผนที่ดาวเทียมบริเวณโรงเรียนบ้านป่าเสร้า อาคารโดมกลาง และอาคารเรียนโดยรอบ
            </figcaption>
          </figure>

          <figure className="space-y-2">
            <div className="aspect-[3/4] bg-slate-100 rounded-lg overflow-hidden border border-slate-200">
              <img
                src="./assets/aistudio/958364677_1644077363577507_6345440263297312493_n_4af3999f.jpg"
                alt="แบบร่างผังกิจกรรมเปิดบ้านวิชาการ"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <figcaption className="text-xs text-slate-600">
              02. แบบร่างผังซุ้มกิจกรรมชั้นเรียน เวทีโดม แขก VIP และซุ้มกลุ่มสาระการเรียนรู้
            </figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
};
