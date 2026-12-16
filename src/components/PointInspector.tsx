import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Edit3,
  List,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  Store,
  Tent,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ZONES } from '../data/campusData';
import { CampusPoint, PointCategory, RoofType, ZoneId } from '../types/campus';

interface PointInspectorProps {
  allPoints: CampusPoint[];
  points: CampusPoint[];
  selectedPoint: CampusPoint | null;
  activeZone: ZoneId | 'all';
  isCreatorMode: boolean;
  onSelectPoint: (id: string | null) => void;
  onHoverPoint: (id: string | null) => void;
  onUpdatePoint: (updated: CampusPoint) => void;
  onBeginGeometryEdit: () => void;
  onUpdatePointGeometry: (id: string, patch: Partial<CampusPoint['geometry']>) => void;
  onAddTent: () => void;
  onAddBoothInTent: (tentId?: string) => void;
  onAddShop: () => void;
  onDeletePoint: (id: string) => void;
  onResetAllData: () => void;
}

const CATEGORY_LABELS: Record<PointCategory, string> = {
  stage: 'เวทีการแสดง',
  tent: 'เต็นท์คลุมบูธ',
  'indoor-booth': 'บูธภายในเต็นท์',
  shop: 'บูธร้านค้า',
  booth: 'ซุ้ม / ฐานกิจกรรม',
  seating: 'พื้นที่รับชม / รับรอง',
  building: 'อาคารสถานที่',
  entrance: 'ประตู / จุดลงทะเบียน',
  plaza: 'ลานกิจกรรมกลาง',
};

const ROOF_OPTIONS: Array<{ value: RoofType; label: string }> = [
  { value: 'tent', label: 'เต็นท์ใหญ่คลุมบูธ (โปร่งแสงสีเขียวมิ้นต์)' },
  { value: 'indoor-booth', label: 'บูธวิชาการภายในเต็นท์ (สีเขียวมรกต)' },
  { value: 'shop', label: 'บูธร้านค้า (กันสาดลายแถบสีแดงอมชมพู)' },
  { value: 'awning', label: 'ซุ้มกิจกรรมกลางแจ้ง' },
  { value: 'gable-ns', label: 'อาคารทรงจั่ว (แนวเหนือ–ใต้)' },
  { value: 'gable-ew', label: 'อาคารทรงจั่ว (แนวตะวันออก–ตก)' },
  { value: 'stage', label: 'เวทียกระดับ + ฉากหลัง' },
  { value: 'seating', label: 'โซนเก้าอี้รับชม' },
  { value: 'gate', label: 'ซุ้มประตูทางเข้า' },
  { value: 'flat', label: 'แท่น / บูธหลังคาเรียบ' },
  { value: 'plaza', label: 'ลานพื้นกิจกรรม' },
];

export const PointInspector: React.FC<PointInspectorProps> = ({
  allPoints,
  points,
  selectedPoint,
  activeZone,
  isCreatorMode,
  onSelectPoint,
  onHoverPoint,
  onUpdatePoint,
  onBeginGeometryEdit,
  onUpdatePointGeometry,
  onAddTent,
  onAddBoothInTent,
  onAddShop,
  onDeletePoint,
  onResetAllData,
}) => {
  const [editing, setEditing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [draftName, setDraftName] = useState('');
  const [draftCode, setDraftCode] = useState('');
  const [draftZone, setDraftZone] = useState<ZoneId>('dome');
  const [draftResponsible, setDraftResponsible] = useState('');
  const [draftCoordinators, setDraftCoordinators] = useState('');
  const [draftActivity, setDraftActivity] = useState('');
  const [draftSchedule, setDraftSchedule] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftHighlights, setDraftHighlights] = useState('');

  useEffect(() => {
    setConfirmDelete(false);
    if (!isCreatorMode) {
      setEditing(false);
    }
    if (selectedPoint) {
      setDraftName(selectedPoint.name);
      setDraftCode(selectedPoint.code);
      setDraftZone(selectedPoint.zoneId);
      setDraftResponsible(selectedPoint.responsible);
      setDraftCoordinators(selectedPoint.coordinators);
      setDraftActivity(selectedPoint.activityTitle);
      setDraftSchedule(selectedPoint.schedule);
      setDraftDesc(selectedPoint.description);
      setDraftHighlights(selectedPoint.highlights.join('\n'));
    } else {
      setEditing(false);
    }
  }, [selectedPoint?.id, isCreatorMode]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPoint || !isCreatorMode) return;
    const cleanedHighlights = draftHighlights
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    onUpdatePoint({
      ...selectedPoint,
      name: draftName.trim() || selectedPoint.name,
      code: draftCode.trim() || selectedPoint.code,
      zoneId: draftZone,
      responsible: draftResponsible.trim() || 'ยังไม่ระบุผู้รับผิดชอบ',
      coordinators: draftCoordinators.trim(),
      activityTitle: draftActivity.trim(),
      schedule: draftSchedule.trim(),
      description: draftDesc.trim(),
      highlights: cleanedHighlights,
    });
    setEditing(false);
  };

  if (!selectedPoint) {
    const groupedZones = (Object.keys(ZONES) as ZoneId[]).filter(
      (z) => activeZone === 'all' || z === activeZone
    );

    return (
      <div className="flex flex-col h-full bg-white">
        <div className="px-5 py-4 border-b border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                สารบัญจุดกิจกรรมและผู้รับผิดชอบ
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                แตะจุดบนผัง 2.5 มิติ หรือเลือกจากรายการ ({points.length} จุด)
              </p>
            </div>
            <List className="w-4 h-4 text-slate-400 shrink-0" />
          </div>

          {isCreatorMode && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onAddTent}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-teal-50 text-teal-800 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Tent className="w-3.5 h-3.5" />
                + เพิ่มเต็นท์
              </button>
              <button
                type="button"
                onClick={() => onAddBoothInTent()}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                + บูธในเต็นท์
              </button>
              <button
                type="button"
                onClick={onAddShop}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-rose-50 text-rose-800 hover:bg-rose-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                + เพิ่มร้านค้า
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {groupedZones.map((zoneId) => {
            const zone = ZONES[zoneId];
            const zonePoints = points.filter((p) => p.zoneId === zoneId);
            if (zonePoints.length === 0) return null;

            return (
              <section key={zoneId} className="px-5 py-4">
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: zone.roofColor }}
                  />
                  <h3 className="text-sm font-semibold text-slate-900">
                    {zone.name}
                  </h3>
                  <span className="text-xs text-slate-400 tabular-nums ml-auto">
                    {zonePoints.length} จุด
                  </span>
                </div>
                <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                  {zone.description}
                </p>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {zonePoints.map((pt) => {
                    const isIndoor = pt.category === 'indoor-booth';
                    return (
                      <button
                        key={pt.id}
                        type="button"
                        onClick={() => onSelectPoint(pt.id)}
                        onMouseEnter={() => onHoverPoint(pt.id)}
                        onMouseLeave={() => onHoverPoint(null)}
                        className={`w-full text-left py-2.5 pr-3.5 bg-white hover:bg-slate-50 transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                          isIndoor ? 'pl-7 bg-slate-50/40' : 'pl-3.5'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span
                              className={`font-semibold ${
                                pt.category === 'tent'
                                  ? 'text-teal-800'
                                  : pt.category === 'shop'
                                    ? 'text-rose-700'
                                    : 'text-slate-900'
                              }`}
                            >
                              {pt.code}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{CATEGORY_LABELS[pt.category]}</span>
                          </div>
                          <div className="text-sm font-medium text-slate-800 truncate mt-0.5">
                            {pt.name}
                          </div>
                          <div className="text-xs text-slate-500 truncate mt-0.5">
                            ผู้รับผิดชอบ: {pt.responsible}
                          </div>
                        </div>
                        <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {points.length === 0 && (
            <div className="px-5 py-12 text-center text-sm text-slate-500">
              ไม่พบจุดกิจกรรมหรือผู้รับผิดชอบที่ตรงกับคำค้นหา
            </div>
          )}
        </div>

        {isCreatorMode && (
          <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">โหมดผู้สร้างสรรค์ · บันทึกอัตโนมัติ</span>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-1 text-slate-600 hover:text-slate-900 font-medium cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                คืนค่าผังเริ่มต้น
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetAllData();
                    setConfirmReset(false);
                  }}
                  className="px-2.5 py-1 bg-red-600 text-white rounded font-medium hover:bg-red-700 cursor-pointer whitespace-nowrap"
                >
                  ยืนยันคืนค่า
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  ยกเลิก
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const zone = ZONES[selectedPoint.zoneId];
  const g = selectedPoint.geometry;

  const childBooths =
    selectedPoint.category === 'tent'
      ? allPoints.filter((p) => p.parentTentId === selectedPoint.id)
      : [];
  const parentTent = selectedPoint.parentTentId
    ? allPoints.find((p) => p.id === selectedPoint.parentTentId) ?? null
    : null;

  return (
    <div className="flex flex-col h-full bg-white">
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onSelectPoint(null)}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          ดูจุดทั้งหมด
        </button>

        {isCreatorMode && (
          <div className="flex items-center gap-2">
            {!editing ? (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                แก้ไข / ลบจุดนี้
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                ปิดโหมดแก้ไข
              </button>
            )}
          </div>
        )}
      </div>

      {isCreatorMode && editing ? (
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="pb-4 border-b border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-blue-700">
                ปรับตำแหน่งและขนาดจริง (เมตร)
              </div>
              <span className="text-[11px] text-slate-500">ลากย้ายบนผังได้โดยตรง</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="flex justify-between text-xs text-slate-600 mb-1">
                  <span>ตำแหน่ง X</span>
                  <span className="tabular-nums font-medium">{g.x.toFixed(1)} ม.</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={76}
                  step={0.5}
                  value={g.x}
                  onPointerDown={onBeginGeometryEdit}
                  onChange={(e) =>
                    onUpdatePointGeometry(selectedPoint.id, { x: Number(e.target.value) })
                  }
                  className="w-full accent-blue-700 cursor-pointer"
                />
              </div>
              <div>
                <label className="flex justify-between text-xs text-slate-600 mb-1">
                  <span>ตำแหน่ง Y</span>
                  <span className="tabular-nums font-medium">{g.y.toFixed(1)} ม.</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={76}
                  step={0.5}
                  value={g.y}
                  onPointerDown={onBeginGeometryEdit}
                  onChange={(e) =>
                    onUpdatePointGeometry(selectedPoint.id, { y: Number(e.target.value) })
                  }
                  className="w-full accent-blue-700 cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="flex justify-between text-xs text-slate-600 mb-1">
                  <span>กว้าง</span>
                  <span className="tabular-nums font-medium">{g.w.toFixed(1)} ม.</span>
                </label>
                <input
                  type="range"
                  min={2}
                  max={55}
                  step={0.5}
                  value={g.w}
                  onPointerDown={onBeginGeometryEdit}
                  onChange={(e) =>
                    onUpdatePointGeometry(selectedPoint.id, { w: Number(e.target.value) })
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
              <div>
                <label className="flex justify-between text-xs text-slate-600 mb-1">
                  <span>ลึก</span>
                  <span className="tabular-nums font-medium">{g.d.toFixed(1)} ม.</span>
                </label>
                <input
                  type="range"
                  min={2}
                  max={55}
                  step={0.5}
                  value={g.d}
                  onPointerDown={onBeginGeometryEdit}
                  onChange={(e) =>
                    onUpdatePointGeometry(selectedPoint.id, { d: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>
              <div>
                <label className="flex justify-between text-xs text-slate-600 mb-1">
                  <span>สูง</span>
                  <span className="tabular-nums font-medium">{g.z1.toFixed(1)} ม.</span>
                </label>
                <input
                  type="range"
                  min={0.5}
                  max={12}
                  step={0.5}
                  value={g.z1}
                  onPointerDown={onBeginGeometryEdit}
                  onChange={(e) =>
                    onUpdatePointGeometry(selectedPoint.id, { z1: Number(e.target.value) })
                  }
                  className="w-full accent-amber-600 cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ลักษณะโครงสร้าง 2.5 มิติ
              </label>
              <select
                value={g.roofType}
                onChange={(e) => {
                  onBeginGeometryEdit();
                  onUpdatePointGeometry(selectedPoint.id, {
                    roofType: e.target.value as RoofType,
                  });
                }}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
              >
                {ROOF_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="text-xs font-semibold text-slate-700">
            ข้อมูลจุดกิจกรรมและผู้รับผิดชอบ
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ป้ายสั้นบนผัง
              </label>
              <input
                type="text"
                value={draftCode}
                onChange={(e) => setDraftCode(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                โซนกิจกรรม
              </label>
              <select
                value={draftZone}
                onChange={(e) => setDraftZone(e.target.value as ZoneId)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
              >
                {(Object.keys(ZONES) as ZoneId[]).map((zid) => (
                  <option key={zid} value={zid}>
                    {ZONES[zid].shortName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ชื่อจุด / เต็นท์ / ร้านค้า
            </label>
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ผู้รับผิดชอบหลัก
            </label>
            <input
              type="text"
              value={draftResponsible}
              onChange={(e) => setDraftResponsible(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ผู้ประสานงาน / ทีมปฏิบัติงาน
            </label>
            <input
              type="text"
              value={draftCoordinators}
              onChange={(e) => setDraftCoordinators(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชื่อกิจกรรมประจำจุด
              </label>
              <input
                type="text"
                value={draftActivity}
                onChange={(e) => setDraftActivity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ช่วงเวลา
              </label>
              <input
                type="text"
                value={draftSchedule}
                onChange={(e) => setDraftSchedule(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              จุดนี้คืออะไร (คำอธิบาย)
            </label>
            <textarea
              rows={3}
              value={draftDesc}
              onChange={(e) => setDraftDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              รายการไฮไลต์ (บรรทัดละ 1 รายการ)
            </label>
            <textarea
              rows={3}
              value={draftHighlights}
              onChange={(e) => setDraftHighlights(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="submit"
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              บันทึกข้อความ
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-1.5 px-3 py-2.5 text-slate-600 hover:text-red-600 hover:bg-red-50 border border-slate-200 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                title="ลบจุดนี้"
              >
                <Trash2 className="w-4 h-4" />
                ลบจุด
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onDeletePoint(selectedPoint.id)}
                className="px-3 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                ยืนยันลบจุด
              </button>
            )}
          </div>
        </form>
      ) : (
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: zone.roofColor }}
              />
              <span className="font-medium text-slate-700">{zone.shortName}</span>
              <span aria-hidden="true">·</span>
              <span>{CATEGORY_LABELS[selectedPoint.category]}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {g.w.toFixed(1)} × {g.d.toFixed(1)} ม.
              </span>
            </div>

            <h2 className="text-xl font-bold text-slate-900 leading-snug text-balance">
              {selectedPoint.name}
            </h2>

            {parentTent && (
              <button
                type="button"
                onClick={() => onSelectPoint(parentTent.id)}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 hover:underline cursor-pointer"
              >
                <Tent className="w-3.5 h-3.5" />
                ตั้งอยู่ภายใน: {parentTent.code} ({parentTent.name})
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-start gap-3">
              <UserCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs text-slate-500">ผู้รับผิดชอบหลัก</div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">
                  {selectedPoint.responsible}
                </div>
              </div>
            </div>

            {selectedPoint.coordinators && (
              <div className="flex items-start gap-3">
                <Users className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs text-slate-500">ผู้ประสานงาน / ทีมปฏิบัติงาน</div>
                  <div className="text-sm text-slate-700 mt-0.5">
                    {selectedPoint.coordinators}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs text-slate-500">ช่วงเวลาจัดกิจกรรม</div>
                <div className="text-sm text-slate-700 tabular-nums mt-0.5">
                  {selectedPoint.schedule}
                </div>
              </div>
            </div>
          </div>

          {selectedPoint.category === 'tent' && (
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-teal-800">
                  บูธภายในเต็นท์นี้ ({childBooths.length} บูธ)
                </div>
                {isCreatorMode && (
                  <button
                    type="button"
                    onClick={() => onAddBoothInTent(selectedPoint.id)}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    เพิ่มบูธในเต็นท์นี้
                  </button>
                )}
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {childBooths.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onSelectPoint(b.id)}
                    className="w-full text-left px-3 py-2 bg-white hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-emerald-800">{b.code}</div>
                      <div className="text-xs text-slate-600 truncate">
                        ผู้รับผิดชอบ: {b.responsible}
                      </div>
                    </div>
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
                {childBooths.length === 0 && (
                  <div className="px-3 py-3 text-xs text-slate-500 text-center">
                    ยังไม่มีบูธในเต็นท์นี้
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 space-y-2">
            <div className="text-xs font-semibold text-slate-500">
              จุดนี้คืออะไร / กิจกรรมประจำจุด
            </div>
            {selectedPoint.activityTitle && (
              <div className="text-sm font-semibold text-slate-900">
                {selectedPoint.activityTitle}
              </div>
            )}
            <p className="text-sm text-slate-600 leading-relaxed">
              {selectedPoint.description}
            </p>
          </div>

          {selectedPoint.highlights.length > 0 && (
            <div className="pt-4 border-t border-slate-200">
              <div className="text-xs font-semibold text-slate-500 mb-2.5">
                รายละเอียดและกิจกรรมเด่น
              </div>
              <ul className="space-y-2">
                {selectedPoint.highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <span className="text-xs font-semibold text-slate-400 tabular-nums mt-0.5">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200">
            <div className="text-xs font-semibold text-slate-500 mb-1">
              ข้อมูลโซนที่ตั้ง
            </div>
            <div className="text-sm font-medium text-slate-800">{zone.name}</div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{zone.description}</p>
          </div>
        </div>
      )}
    </div>
  );
};
