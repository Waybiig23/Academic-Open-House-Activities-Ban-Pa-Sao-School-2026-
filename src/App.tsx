import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Download,
  FileJson,
  ImageDown,
  List,
  Lock,
  Map as MapIcon,
  Plus,
  Printer,
  Redo2,
  Search,
  Sparkles,
  Store,
  Tent,
  Undo2,
  Unlock,
  X,
} from 'lucide-react';
import { CampusMap25D } from './components/CampusMap25D';
import { CreatorAuthModal } from './components/CreatorAuthModal';
import { PointInspector } from './components/PointInspector';
import { ScheduleModal } from './components/ScheduleModal';
import { WelcomeBanner } from './components/WelcomeBanner';
import { INITIAL_CAMPUS_POINTS, ZONES } from './data/campusData';
import { exportCampusMapToPng } from './utils/exportMapPng';
import {
  CampusPoint,
  DomeVisibility,
  MapInteractionMode,
  ZoneId,
} from './types/campus';

const STORAGE_KEY = 'banpasao_openhouse_map_v9';

export default function App() {
  const [points, setPoints] = useState<CampusPoint[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as CampusPoint[];
        }
      }
    } catch {
      // Fallback to default data
    }
    return INITIAL_CAMPUS_POINTS;
  });

  const [historyPast, setHistoryPast] = useState<CampusPoint[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<CampusPoint[][]>([]);

  const [selectedId, setSelectedId] = useState<string | null>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 1024 ? 'dome-stage' : null
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activeZone, setActiveZone] = useState<ZoneId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [domeVisibility, setDomeVisibility] = useState<DomeVisibility>('translucent');
  const [yawDeg, setYawDeg] = useState<number>(325);
  const [pitchDeg, setPitchDeg] = useState<number>(44);
  const [interactionMode, setInteractionMode] = useState<MapInteractionMode>('pan');
  const [showLabels, setShowLabels] = useState(true);

  // Visitor Mode by default; Creator Mode unlocks via passcode PS2026
  const [isCreatorMode, setIsCreatorMode] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  const [showSchedule, setShowSchedule] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const exportSvgRef = useRef<SVGSVGElement | null>(null);

  // Mobile / Tablet tab switcher ('map' | 'info')
  const [mobilePanel, setMobilePanel] = useState<'map' | 'info'>('map');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(points));
    } catch {
      // Ignore storage quota errors
    }
  }, [points]);

  const pushHistorySnapshot = (snapshot: CampusPoint[]) => {
    setHistoryPast((prev) => [...prev.slice(-39), snapshot]);
    setHistoryFuture([]);
  };

  const handleUndo = () => {
    if (!isCreatorMode || historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((prev) => prev.slice(0, -1));
    setHistoryFuture((prev) => [points, ...prev.slice(0, 39)]);
    setPoints(previous);
  };

  const handleRedo = () => {
    if (!isCreatorMode || historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((prev) => prev.slice(1));
    setHistoryPast((prev) => [...prev.slice(-39), points]);
    setPoints(next);
  };

  const filteredPoints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return points.filter((pt) => {
      const zoneOk = activeZone === 'all' || pt.zoneId === activeZone;
      if (!zoneOk) return false;
      if (!q) return true;
      return (
        pt.code.toLowerCase().includes(q) ||
        pt.name.toLowerCase().includes(q) ||
        pt.responsible.toLowerCase().includes(q) ||
        pt.coordinators.toLowerCase().includes(q) ||
        pt.activityTitle.toLowerCase().includes(q) ||
        pt.description.toLowerCase().includes(q)
      );
    });
  }, [points, activeZone, searchQuery]);

  const matchedIds = useMemo(() => {
    if (!searchQuery.trim()) return null;
    return new Set(filteredPoints.map((p) => p.id));
  }, [filteredPoints, searchQuery]);

  const selectedPoint = useMemo(
    () => (selectedId ? points.find((p) => p.id === selectedId) ?? null : null),
    [points, selectedId]
  );

  const handleUpdatePoint = (updated: CampusPoint) => {
    if (!isCreatorMode) return;
    pushHistorySnapshot(points);
    setPoints((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleBeginDragTransform = () => {
    if (!isCreatorMode) return;
    pushHistorySnapshot(points);
  };

  const handleUpdatePointGeometry = (
    id: string,
    patch: Partial<CampusPoint['geometry']>
  ) => {
    if (!isCreatorMode) return;
    setPoints((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, geometry: { ...p.geometry, ...patch } } : p
      )
    );
  };

  const handleAddTent = () => {
    if (!isCreatorMode) return;
    pushHistorySnapshot(points);
    const existingTents = points.filter((p) => p.category === 'tent');
    const num = existingTents.length + 1;
    const newId = `tent-${Date.now()}`;
    const newTent: CampusPoint = {
      id: newId,
      code: `เต็นท์ ${num}`,
      name: `เต็นท์ที่ ${num} (คลุมบูธกิจกรรม)`,
      zoneId: 'east-tents',
      category: 'tent',
      responsible: 'ระบุผู้ดูแลเต็นท์',
      coordinators: 'ทีมงานสถานที่',
      activityTitle: 'เต็นท์ขนาดใหญ่คลุมบูธกิจกรรม',
      description: 'สามารถกดย้ายตำแหน่ง ยืดขยายขนาด และเพิ่มบูธเข้าไปด้านในเต็นท์ได้',
      schedule: '08:00 – 15:30 น.',
      highlights: ['เต็นท์โครงเหล็กโปร่งแสงคลุมบูธด้านใน'],
      geometry: {
        x: 51.0,
        y: 54.5,
        w: 8.2,
        d: 8.5,
        z0: 0,
        z1: 3.4,
        roofType: 'tent',
      },
    };
    setPoints((prev) => [...prev, newTent]);
    setSelectedId(newId);
    setInteractionMode('arrange');
  };

  const handleAddBoothInTent = (explicitTentId?: string) => {
    if (!isCreatorMode) return;
    pushHistorySnapshot(points);
    const selected = points.find((p) => p.id === selectedId);
    const targetTent =
      (explicitTentId && points.find((p) => p.id === explicitTentId)) ||
      (selected?.category === 'tent' ? selected : null) ||
      (selected?.parentTentId ? points.find((p) => p.id === selected.parentTentId) : null) ||
      points.find((p) => p.category === 'tent') ||
      null;

    const existingBoothsInTent = targetTent
      ? points.filter((p) => p.parentTentId === targetTent.id)
      : [];
    const offsetIndex = existingBoothsInTent.length;
    const newId = `booth-${Date.now()}`;

    const bx = targetTent ? targetTent.geometry.x + 1.2 : 52.3;
    const by = targetTent
      ? Math.min(
          targetTent.geometry.y + targetTent.geometry.d - 4.0,
          targetTent.geometry.y + 1.0 + offsetIndex * 4.2
        )
      : 48;

    const newBooth: CampusPoint = {
      id: newId,
      code: `บูธใหม่ ${offsetIndex + 1}`,
      name: targetTent
        ? `บูธกิจกรรมใหม่ (ใน${targetTent.code})`
        : 'บูธกิจกรรมใหม่',
      zoneId: 'east-tents',
      category: 'indoor-booth',
      parentTentId: targetTent?.id,
      responsible: 'ระบุชื่อครูผู้รับผิดชอบ',
      coordinators: 'ตัวแทนนักเรียน',
      activityTitle: 'กิจกรรมฐานการเรียนรู้ใหม่',
      description: 'บูธจัดแสดงภายในเต็นท์ สามารถลากปรับตำแหน่งและแก้ไขชื่อได้ทันที',
      schedule: '09:00 – 14:30 น.',
      highlights: ['กิจกรรมฐานการเรียนรู้'],
      geometry: {
        x: bx,
        y: by,
        w: targetTent ? Math.max(3.5, targetTent.geometry.w - 2.6) : 5.4,
        d: 3.5,
        z0: 0,
        z1: 1.8,
        roofType: 'indoor-booth',
      },
    };
    setPoints((prev) => [...prev, newBooth]);
    setSelectedId(newId);
    setInteractionMode('arrange');
  };

  const handleAddShop = () => {
    if (!isCreatorMode) return;
    pushHistorySnapshot(points);
    const existingShops = points.filter((p) => p.category === 'shop');
    const newId = `shop-${Date.now()}`;
    const newShop: CampusPoint = {
      id: newId,
      code: `ร้านใหม่ ${existingShops.length + 1}`,
      name: `บูธร้านค้าเพิ่มเติม #${existingShops.length + 1}`,
      zoneId: 'west-shops',
      category: 'shop',
      responsible: 'ระบุชื่อครู / ผู้ดูแลร้านค้า',
      coordinators: 'นักเรียนประจำร้าน',
      activityTitle: 'จำหน่ายอาหารว่าง / เครื่องดื่ม / สินค้าทำมือ',
      description: 'ซุ้มร้านค้าสีแดงอมชมพู สามารถลากย้ายตำแหน่งและปรับขนาดได้บนผัง 2.5 มิติ',
      schedule: '08:30 – 15:00 น.',
      highlights: ['สินค้านักเรียนและของว่าง'],
      geometry: {
        x: 18.8,
        y: 52.0,
        w: 3.6,
        d: 3.2,
        z0: 0,
        z1: 2.2,
        roofType: 'shop',
      },
    };
    setPoints((prev) => [...prev, newShop]);
    setSelectedId(newId);
    setInteractionMode('arrange');
  };

  const handleDeletePoint = (id: string) => {
    if (!isCreatorMode) return;
    pushHistorySnapshot(points);
    setPoints((prev) =>
      prev
        .filter((p) => p.id !== id)
        .map((p) => (p.parentTentId === id ? { ...p, parentTentId: undefined } : p))
    );
    if (selectedId === id) {
      setSelectedId(null);
    }
  };

  const handleResetAllData = () => {
    if (!isCreatorMode) return;
    pushHistorySnapshot(points);
    setPoints(INITIAL_CAMPUS_POINTS);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const handleZoneNav = (zone: ZoneId | 'all') => {
    setActiveZone(zone);
    if (zone !== 'all') {
      const firstInZone = points.find((p) => p.zoneId === zone);
      if (firstInZone && (!selectedPoint || selectedPoint.zoneId !== zone)) {
        setSelectedId(null);
      }
    }
  };

  const handleToggleCreatorButton = () => {
    if (isCreatorMode) {
      setIsCreatorMode(false);
      if (interactionMode === 'arrange') {
        setInteractionMode('pan');
      }
    } else {
      setShowAuthModal(true);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'รหัสจุด',
      'ชื่อจุดกิจกรรม',
      'ประเภท',
      'โซน',
      'ผู้รับผิดชอบหลัก',
      'ผู้ประสานงาน',
      'ช่วงเวลา',
      'ขนาด (กว้างxลึกxสูง ม.)',
      'กิจกรรมประจำจุด',
      'รายละเอียด',
    ];

    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

    const rows = filteredPoints.map((pt) =>
      [
        pt.code,
        pt.name,
        pt.category,
        ZONES[pt.zoneId].name,
        pt.responsible,
        pt.coordinators,
        pt.schedule,
        `${pt.geometry.w}x${pt.geometry.d}x${pt.geometry.z1}`,
        pt.activityTitle,
        pt.description,
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'open-house-2569-banpasao.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const jsonContent = JSON.stringify(points, null, 2);
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'campus-layout-2569.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportPng = async () => {
    if (!exportSvgRef.current || isExportingPng) return;
    setIsExportingPng(true);
    try {
      await exportCampusMapToPng(exportSvgRef.current);
    } finally {
      setIsExportingPng(false);
    }
  };

  return (
    <div className="h-dvh flex flex-col bg-[#F6F8FA] text-slate-900 overflow-hidden">
      {/* Top Bar (Strict 3-zone contract) */}
      <header className="bg-white border-b border-slate-200 px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-3 sm:gap-8 shrink-0 no-print">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleZoneNav('all');
            setSelectedId(null);
          }}
          className="flex items-center gap-2 sm:gap-2.5 min-w-0"
        >
          <img
            src="./assets/aistudio/6B9D3B6C-91D4-40A9-A634-7E32997387E7_da72a965.png"
            alt="ตราโรงเรียนบ้านป่าเสร้า"
            referrerPolicy="no-referrer"
            className="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0"
          />
          <span className="text-sm sm:text-lg font-bold tracking-tight text-slate-900 truncate">
            เปิดบ้านวิชาการ รร.บ้านป่าเสร้า 2569
          </span>
        </a>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => handleZoneNav('all')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeZone === 'all'
                ? 'border-blue-700 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            ภาพรวมทั้งหมด
          </button>
          <button
            type="button"
            onClick={() => handleZoneNav('dome')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeZone === 'dome'
                ? 'border-blue-700 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            โดมกลางและเวที
          </button>
          <button
            type="button"
            onClick={() => handleZoneNav('west-shops')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeZone === 'west-shops'
                ? 'border-blue-700 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            ร้านค้า ป.1–ม.3
          </button>
          <button
            type="button"
            onClick={() => handleZoneNav('east-tents')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeZone === 'east-tents'
                ? 'border-blue-700 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            เต็นท์ 1–3 & บูธ
          </button>
          <button
            type="button"
            onClick={() => handleZoneNav('south-courtyard')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeZone === 'south-courtyard'
                ? 'border-blue-700 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            ลานกิจกรรมและประตู
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleToggleCreatorButton}
            className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCreatorMode
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'bg-blue-700 text-white hover:bg-blue-800'
            }`}
          >
            {isCreatorMode ? (
              <>
                <Unlock className="w-3.5 h-3.5" />
                โหมดผู้สร้างสรรค์ (ปลดล็อก)
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                โหมดผู้สร้างสรรค์
              </>
            )}
          </button>
        </div>
      </header>

      {/* Festive Welcome Banner 2569 */}
      <WelcomeBanner
        visible={showWelcome}
        onDismiss={() => setShowWelcome(false)}
        onExploreDome={() => {
          setActiveZone('dome');
          setSelectedId('dome-stage');
          setMobilePanel('map');
        }}
        onOpenSchedule={() => setShowSchedule(true)}
      />

      {/* Workspace Filter, Visitor/Creator Mode & Actions Toolbar */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0 no-print">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาจุด, เต็นท์, ร้านค้า, ครู..."
              className="w-full pl-9 pr-8 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-transparent"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="ล้างคำค้นหา"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex lg:hidden items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => handleZoneNav('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                activeZone === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              ทั้งหมด
            </button>
            {(Object.keys(ZONES) as ZoneId[]).map((zid) => (
              <button
                key={zid}
                type="button"
                onClick={() => handleZoneNav(zid)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  activeZone === zid ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {ZONES[zid].shortName}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowSchedule(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-amber-700" />
            กำหนดการกิจกรรม
          </button>

          {!showWelcome && (
            <button
              type="button"
              onClick={() => setShowWelcome(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-blue-50 text-blue-800 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              คำต้อนรับ
            </button>
          )}
        </div>

        {/* Right Toolbar: Creator Mode Gate + Unlocked Tools + Export */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {isCreatorMode && (
            <>
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyPast.length === 0}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  historyPast.length > 0
                    ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50 cursor-pointer'
                    : 'bg-slate-50 border-slate-200 text-slate-300 cursor-not-allowed'
                }`}
              >
                <Undo2 className="w-3.5 h-3.5" />
                ย้อนกลับ{historyPast.length > 0 ? ` (${historyPast.length})` : ''}
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyFuture.length === 0}
                className={`p-1.5 text-xs font-medium rounded-lg border transition-colors shrink-0 ${
                  historyFuture.length > 0
                    ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50 cursor-pointer'
                    : 'bg-slate-50 border-slate-200 text-slate-300 cursor-not-allowed'
                }`}
                aria-label="ทำซ้ำ"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleAddTent}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-teal-50 border border-teal-200 text-teal-800 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Tent className="w-3.5 h-3.5" />
                + เต็นท์
              </button>

              <button
                type="button"
                onClick={() => handleAddBoothInTent()}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                + บูธ
              </button>

              <button
                type="button"
                onClick={handleAddShop}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                + ร้านค้า
              </button>

              <button
                type="button"
                onClick={handleExportJson}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="ดาวน์โหลดไฟล์ JSON เพื่ออัปเดตขึ้น GitHub"
              >
                <FileJson className="w-3.5 h-3.5" />
                JSON
              </button>
            </>
          )}

          {isCreatorMode && (
            <button
              type="button"
              onClick={handleToggleCreatorButton}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              ล็อกกลับเป็นโหมดผู้เยี่ยมชม
            </button>
          )}

          <button
            type="button"
            onClick={handleExportPng}
            disabled={isExportingPng}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-blue-50 border border-blue-200 text-blue-800 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            title="ส่งออกรูปภาพแผนผังทั้งหมดพร้อมชื่องานและโลโก้โรงเรียนเป็นไฟล์ PNG"
          >
            <ImageDown className="w-3.5 h-3.5" />
            {isExportingPng ? 'กำลังสร้าง...' : 'ส่งออก PNG'}
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            พิมพ์
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Panel Switcher */}
      <div className="flex lg:hidden bg-white border-b border-slate-200 px-4 py-2 gap-2 shrink-0 no-print">
        <button
          type="button"
          onClick={() => setMobilePanel('map')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            mobilePanel === 'map'
              ? 'bg-blue-700 text-white'
              : 'bg-slate-100 text-slate-700'
          }`}
        >
          <MapIcon className="w-4 h-4" />
          แผนผัง 2.5 มิติ
        </button>
        <button
          type="button"
          onClick={() => setMobilePanel('info')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            mobilePanel === 'info'
              ? 'bg-blue-700 text-white'
              : 'bg-slate-100 text-slate-700'
          }`}
        >
          <List className="w-4 h-4" />
          {selectedPoint ? `รายละเอียด: ${selectedPoint.code}` : `รายชื่อจุด (${filteredPoints.length})`}
        </button>
      </div>

      {/* Main Responsive Two-Zone Workspace */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0 relative overflow-hidden">
        <section
          className={`flex-1 min-h-0 relative ${
            mobilePanel === 'map' ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'
          }`}
        >
          <CampusMap25D
            points={points}
            selectedId={selectedId}
            hoveredId={hoveredId}
            activeZone={activeZone}
            matchedIds={matchedIds}
            domeVisibility={domeVisibility}
            yawDeg={yawDeg}
            pitchDeg={pitchDeg}
            interactionMode={interactionMode}
            isCreatorMode={isCreatorMode}
            showLabels={showLabels}
            onSelectPoint={(id) => {
              setSelectedId(id);
            }}
            onHoverPoint={setHoveredId}
            onChangeDomeVisibility={setDomeVisibility}
            onChangeCamera={(y, p) => {
              setYawDeg(y);
              setPitchDeg(p);
            }}
            onChangeInteractionMode={(m) => {
              if (m === 'arrange' && !isCreatorMode) {
                setShowAuthModal(true);
                return;
              }
              setInteractionMode(m);
            }}
            onToggleLabels={() => setShowLabels((v) => !v)}
            onBeginDragTransform={handleBeginDragTransform}
            onUpdatePointGeometry={handleUpdatePointGeometry}
            exportSvgRef={exportSvgRef}
          />

          {/* Mobile Quick Selected Card Bar at Bottom of Map (dismissible) */}
          {selectedPoint && mobilePanel === 'map' && (
            <div className="lg:hidden bg-white border-t border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2.5 shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-blue-700 truncate">
                  {selectedPoint.code} · {ZONES[selectedPoint.zoneId].shortName}
                </div>
                <div className="text-sm font-bold text-slate-900 truncate">
                  {selectedPoint.name}
                </div>
                <div className="text-xs text-slate-500 truncate">
                  ผู้รับผิดชอบ: {selectedPoint.responsible}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobilePanel('info')}
                  className="px-3 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg whitespace-nowrap cursor-pointer"
                >
                  ดูรายละเอียด
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                  aria-label="ซ่อนแถบรายละเอียด"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </section>

        <aside
          className={`w-full lg:w-[400px] xl:w-[430px] border-t lg:border-t-0 lg:border-l border-slate-200 bg-white shrink-0 overflow-hidden ${
            mobilePanel === 'info' ? 'flex-1 flex flex-col' : 'hidden lg:flex lg:flex-col'
          }`}
        >
          <PointInspector
            allPoints={points}
            points={filteredPoints}
            selectedPoint={selectedPoint}
            activeZone={activeZone}
            isCreatorMode={isCreatorMode}
            onSelectPoint={(id) => {
              setSelectedId(id);
            }}
            onHoverPoint={setHoveredId}
            onUpdatePoint={handleUpdatePoint}
            onBeginGeometryEdit={handleBeginDragTransform}
            onUpdatePointGeometry={handleUpdatePointGeometry}
            onAddTent={handleAddTent}
            onAddBoothInTent={handleAddBoothInTent}
            onAddShop={handleAddShop}
            onDeletePoint={handleDeletePoint}
            onResetAllData={handleResetAllData}
          />
        </aside>
      </main>

      <ScheduleModal open={showSchedule} onClose={() => setShowSchedule(false)} />

      <CreatorAuthModal
        open={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={() => {
          setIsCreatorMode(true);
          setInteractionMode('arrange');
        }}
      />
    </div>
  );
}
