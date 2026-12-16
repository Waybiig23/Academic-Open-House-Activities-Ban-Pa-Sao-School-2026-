import React from 'react';
import { Compass, MapPin, Sparkles, X } from 'lucide-react';

interface WelcomeBannerProps {
  visible: boolean;
  onDismiss: () => void;
  onExploreDome: () => void;
}

export const WelcomeBanner: React.FC<WelcomeBannerProps> = ({
  visible,
  onDismiss,
  onExploreDome,
}) => {
  if (!visible) return null;

  return (
    <div className="relative bg-gradient-to-r from-[#0F2C8F] via-[#1D4ED8] to-[#1E40AF] text-white border-b border-blue-900/30 overflow-hidden no-print">
      {/* Decorative Festive Pennant Bunting SVG along top */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 28"
        preserveAspectRatio="none"
        className="w-full h-5 opacity-90 pointer-events-none"
      >
        <path
          d="M0,2 Q150,18 300,4 T600,4 T900,4 T1200,2"
          fill="none"
          stroke="rgba(255,255,255,0.4)"
          strokeWidth="1.5"
        />
        {Array.from({ length: 30 }).map((_, idx) => {
          const x = idx * 40 + 8;
          const colors = ['#FACC15', '#FB7185', '#34D399', '#38BDF8', '#FDE047'];
          const c = colors[idx % colors.length];
          return (
            <polygon
              key={idx}
              points={`${x},5 ${x + 22},5 ${x + 11},22`}
              fill={c}
              opacity="0.92"
            />
          );
        })}
      </svg>

      <div className="px-4 sm:px-6 pb-4 pt-1 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 max-w-[1600px] mx-auto">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          {/* School Crest Logo */}
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white p-1.5 shadow-md shrink-0 flex items-center justify-center border border-yellow-300/60">
            <img
              src="./assets/aistudio/6B9D3B6C-91D4-40A9-A634-7E32997387E7_da72a965.png"
              alt="ตราประจำโรงเรียนบ้านป่าเสร้า"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-yellow-300 font-semibold">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>โรงเรียนบ้านป่าเสร้า · งานวิชาการและนิทรรศการนักเรียน</span>
            </div>
            <h1 className="text-base sm:text-xl lg:text-2xl font-bold text-white leading-snug mt-0.5 text-balance">
              ยินดีต้อนรับเข้าสู่กิจกรรมงานเปิดบ้านวิชาการ ประจำปี 2569
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 mt-0.5 leading-relaxed">
              สำรวจแผนผัง 2.5 มิติครบทุกโซน ดูจุดแสดงผลงาน บูธร้านค้า และรายชื่อคุณครูผู้รับผิดชอบได้ทันที
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 w-full md:w-auto justify-end">
          <button
            type="button"
            onClick={() => {
              onExploreDome();
              onDismiss();
            }}
            className="flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold bg-yellow-400 hover:bg-yellow-300 text-slate-900 rounded-lg shadow-xs transition-colors whitespace-nowrap cursor-pointer"
          >
            <MapPin className="w-4 h-4" />
            ไปยังเวทีโดมกลาง
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium bg-white/15 hover:bg-white/25 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            ดูแผนผังเต็มจอ
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="p-2 text-blue-100 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
            aria-label="ซ่อนป้ายต้อนรับ"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
