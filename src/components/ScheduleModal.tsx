import React from 'react';
import { Calendar, Clock, MapPin, Shirt, UserCheck, X } from 'lucide-react';

interface ScheduleModalProps {
  open: boolean;
  onClose: () => void;
}

interface ScheduleRow {
  time: string;
  items: Array<{
    activity: string;
    coordinator: string;
  }>;
}

export const SCHEDULE_DATA: ScheduleRow[] = [
  {
    time: '09.00 น.',
    items: [
      { activity: 'พิธีเปิด', coordinator: 'นายมนูญ ดวงดารา' },
      { activity: 'การแสดงนักเรียนชุมนุมนาฏศิลป์', coordinator: 'นางธมน สังข์สำราญ' },
      { activity: 'การแสดงชุมนุมดนตรีไทย', coordinator: 'นางสาวแสงรัตน์ แก้ววงค์' },
    ],
  },
  {
    time: '10.00 น.',
    items: [
      { activity: 'รับมอบโทรทัศน์จากคุณหมอผุศดี', coordinator: 'นายอนันตชัย คำสายใย' },
      { activity: 'มอบรางวัลการแข่งขันฟุตซอล', coordinator: 'นายสราวุธ กระจ่าง' },
    ],
  },
  {
    time: '10.30 น.',
    items: [
      {
        activity:
          'ประธานในพิธี และแขกผู้มีเกียรติ เยี่ยมชมนิทรรศการผลงานของโรงเรียน ฐานสมรรถนะ และนิทรรศการของกลุ่มสาระ ร้านค้ากาดมั่ว',
        coordinator: 'นางเกษร คำฟู',
      },
      { activity: 'กิจกรรมประกวดร้องเพลง', coordinator: 'นายพรหมมินทร์ อริกุลวิกร' },
    ],
  },
  {
    time: '12.00 น.',
    items: [{ activity: 'รับประทานอาหาร', coordinator: 'นางภัทริน มานิตวิริยกุล' }],
  },
  {
    time: '13.00 น.',
    items: [{ activity: 'แสดงโชว์วงโฟกซองของโรงเรียน', coordinator: 'ว่าที่ ร้อยตรี สิวพล ท้าวอินต๊ะ' }],
  },
  {
    time: '14.00 น.',
    items: [
      { activity: 'การแสดง วงโยธวาทิต', coordinator: 'นายพรหมมินทร์ อริกุลวิกร' },
      { activity: 'แห่ต้นผ้าป่า ถวายต้นผ้าป่า', coordinator: 'นายชินดนัย ณะวรรณติ๊บ' },
    ],
  },
];

export const ScheduleModal: React.FC<ScheduleModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4 no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedule-modal-title"
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Crest & Official Title */}
        <div className="bg-gradient-to-r from-[#0F2C8F] to-[#1D4ED8] text-white px-4 sm:px-6 py-4 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white p-1.5 shrink-0 flex items-center justify-center border border-yellow-300/70">
              <img
                src="./assets/aistudio/6B9D3B6C-91D4-40A9-A634-7E32997387E7_da72a965.png"
                alt="ตราประจำโรงเรียนบ้านป่าเสร้า"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h2 id="schedule-modal-title" className="text-base sm:text-lg font-bold leading-snug">
                กำหนดการกิจกรรม งานเปิดบ้านวิชาการ ประจำปี 2569
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-blue-100 mt-1">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
                  วันอังคารที่ 19 มกราคม 2570
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
                  ณ อาคารสุจินดาลีลาวิวัฒน์ โรงเรียนบ้านป่าเสร้า
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-blue-100 hover:text-white hover:bg-white/15 rounded-lg transition-colors shrink-0 cursor-pointer"
            aria-label="ปิดกำหนดการ"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* Desktop / Tablet Table */}
          <div className="hidden sm:block border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 text-xs font-semibold">
                  <th className="py-3 px-4 w-28">เวลา</th>
                  <th className="py-3 px-4">รายละเอียดกิจกรรม</th>
                  <th className="py-3 px-4 w-56">ผู้ประสานงาน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {SCHEDULE_DATA.map((block) =>
                  block.items.map((item, idx) => (
                    <tr
                      key={`${block.time}-${idx}`}
                      className="hover:bg-blue-50/40 transition-colors"
                    >
                      {idx === 0 && (
                        <td
                          rowSpan={block.items.length}
                          className="py-3 px-4 font-bold text-blue-800 align-top bg-slate-50/50 border-r border-slate-200 whitespace-nowrap tabular-nums"
                        >
                          {block.time}
                        </td>
                      )}
                      <td className="py-3 px-4 text-slate-900 leading-relaxed">
                        {item.activity}
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium whitespace-nowrap">
                        {item.coordinator}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Timeline Cards */}
          <div className="sm:hidden space-y-3">
            {SCHEDULE_DATA.map((block) => (
              <div
                key={block.time}
                className="border border-slate-200 rounded-xl overflow-hidden bg-white"
              >
                <div className="bg-blue-50 px-3.5 py-2 border-b border-blue-100 flex items-center gap-1.5 text-xs font-bold text-blue-900 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-blue-700" />
                  {block.time}
                </div>
                <div className="divide-y divide-slate-100">
                  {block.items.map((item, idx) => (
                    <div key={idx} className="p-3.5 space-y-1">
                      <div className="text-sm font-medium text-slate-900 leading-snug">
                        {item.activity}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <UserCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>ผู้ประสานงาน: {item.coordinator}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Dress Code Section */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
              <Shirt className="w-4 h-4 text-amber-700 shrink-0" />
              <span>การแต่งกาย</span>
            </div>
            <ul className="text-xs sm:text-sm text-amber-900 space-y-1 pl-6 list-disc">
              <li>ให้นักเรียนทุกคนแต่งชุดนักเรียน</li>
              <li>
                ผู้บริหาร คณะครู แต่งกายด้วยเสื้อเชิ้ตแขนยาว (ชายกางเกงขายาวสีดำ, หญิงกระโปรงสีดำ)
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
