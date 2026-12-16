import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Compass, MapPin, Sparkles, Volume2, VolumeX, X } from 'lucide-react';

interface WelcomeBannerProps {
  visible: boolean;
  onDismiss: () => void;
  onExploreDome: () => void;
  onOpenSchedule: () => void;
}

/**
 * Plays a cheerful marimba/chime fanfare using Web Audio API
 * plus optional Thai welcome speech when supported by the browser.
 */
export function playWelcomeAudio(withVoice = true): boolean {
  let played = false;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const notes = [
        { freq: 523.25, delay: 0.0, dur: 0.22 }, // C5
        { freq: 659.25, delay: 0.11, dur: 0.22 }, // E5
        { freq: 783.99, delay: 0.22, dur: 0.24 }, // G5
        { freq: 1046.5, delay: 0.34, dur: 0.45 }, // C6
        { freq: 783.99, delay: 0.5, dur: 0.18 }, // G5
        { freq: 1046.5, delay: 0.64, dur: 0.65 }, // C6
      ];
      const now = ctx.currentTime;
      notes.forEach(({ freq, delay, dur }) => {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();
        const overGain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + delay);

        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(freq * 2, now + delay);

        gain.gain.setValueAtTime(0.0001, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.16, now + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);

        overGain.gain.setValueAtTime(0.0001, now + delay);
        overGain.gain.exponentialRampToValueAtTime(0.04, now + delay + 0.02);
        overGain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur * 0.7);

        osc.connect(gain);
        overtone.connect(overGain);
        gain.connect(ctx.destination);
        overGain.connect(ctx.destination);

        osc.start(now + delay);
        osc.stop(now + delay + dur + 0.05);
        overtone.start(now + delay);
        overtone.stop(now + delay + dur + 0.05);
      });

      setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 1800);
      played = ctx.state === 'running';
    }
  } catch {
    // Ignore audio errors on restricted environments
  }

  if (withVoice && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(
        'ยินดีต้อนรับเข้าสู่กิจกรรมงานเปิดบ้านวิชาการ ประจำปี 2569 โรงเรียนบ้านป่าเสร้าค่ะ'
      );
      utter.lang = 'th-TH';
      utter.rate = 0.98;
      utter.pitch = 1.06;
      utter.volume = 0.9;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis unavailable
    }
  }

  return played;
}

export const WelcomeBanner: React.FC<WelcomeBannerProps> = ({
  visible,
  onDismiss,
  onExploreDome,
  onOpenSchedule,
}) => {
  const [soundPlayed, setSoundPlayed] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const hasTriedAutoRef = useRef(false);

  // Attempt celebratory chime once when popup opens; mobile browsers may wait for first tap
  useEffect(() => {
    if (!visible) {
      hasTriedAutoRef.current = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      return;
    }

    if (!hasTriedAutoRef.current && !isMuted) {
      hasTriedAutoRef.current = true;
      const timer = setTimeout(() => {
        const ok = playWelcomeAudio(false);
        if (ok) {
          setSoundPlayed(true);
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [visible, isMuted]);

  const handleCloseWithSound = (goToDome: boolean) => {
    if (!soundPlayed && !isMuted) {
      playWelcomeAudio(true);
      setSoundPlayed(true);
    }
    if (goToDome) {
      onExploreDome();
    }
    onDismiss();
  };

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 no-print"
      onClick={() => handleCloseWithSound(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-popup-title"
    >
      <div
        className="relative w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-yellow-300/60 bg-gradient-to-b from-[#0F2C8F] via-[#1D4ED8] to-[#1E3A8A] text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Festive Pennant Bunting SVG along top */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 32"
          preserveAspectRatio="none"
          className="w-full h-6 pointer-events-none"
        >
          <path
            d="M0,3 Q150,18 300,5 T600,3"
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1.8"
          />
          {Array.from({ length: 16 }).map((_, idx) => {
            const x = idx * 38 + 6;
            const colors = ['#FACC15', '#FB7185', '#34D399', '#38BDF8', '#FDE047'];
            const c = colors[idx % colors.length];
            return (
              <polygon
                key={idx}
                points={`${x},6 ${x + 24},6 ${x + 12},26`}
                fill={c}
                opacity="0.95"
              />
            );
          })}
        </svg>

        {/* Top-Right Sound Mute & Close Buttons */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
          <button
            type="button"
            onClick={() => {
              const nextMuted = !isMuted;
              setIsMuted(nextMuted);
              if (nextMuted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                try {
                  window.speechSynthesis.cancel();
                } catch {
                  // ignore
                }
              } else if (!nextMuted) {
                playWelcomeAudio(true);
                setSoundPlayed(true);
              }
            }}
            className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
            aria-label={isMuted ? 'เปิดเสียง' : 'ปิดเสียง'}
            title={isMuted ? 'เปิดเสียง' : 'ปิดเสียง'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => handleCloseWithSound(false)}
            className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
            aria-label="ปิดหน้าต่างต้อนรับ"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="px-6 pt-2 pb-6 text-center flex flex-col items-center">
          {/* Official Banpasao School Crest */}
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white p-2 shadow-lg border-2 border-yellow-300/80 flex items-center justify-center mb-4">
            <img
              src="./assets/aistudio/6B9D3B6C-91D4-40A9-A634-7E32997387E7_da72a965.png"
              alt="ตราประจำโรงเรียนบ้านป่าเสร้า"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-yellow-300 mb-1.5">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>โรงเรียนบ้านป่าเสร้า · งานวิชาการและนิทรรศการนักเรียน</span>
          </div>

          <h2
            id="welcome-popup-title"
            className="text-lg sm:text-2xl font-bold text-white leading-snug text-balance"
          >
            ยินดีต้อนรับเข้าสู่กิจกรรมงานเปิดบ้านวิชาการ ประจำปี 2569
          </h2>

          <p className="text-xs sm:text-sm text-blue-100 mt-2.5 leading-relaxed max-w-md">
            วันอังคารที่ 19 มกราคม 2570 ณ อาคารสุจินดาลีลาวิวัฒน์
            <br />
            สำรวจแผนผัง 2.5 มิติครบทุกโซน กำหนดการ และรายชื่อผู้รับผิดชอบ
          </p>

          {/* Interactive Sound & Schedule Row */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsMuted(false);
                playWelcomeAudio(true);
                setSoundPlayed(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-xs sm:text-sm font-medium text-yellow-200 transition-colors cursor-pointer"
            >
              <Volume2 className="w-4 h-4 shrink-0" />
              <span>ฟังเสียงต้อนรับ</span>
            </button>
            <button
              type="button"
              onClick={() => {
                handleCloseWithSound(false);
                onOpenSchedule();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4 shrink-0 text-yellow-300" />
              <span>ดูกำหนดการกิจกรรม</span>
            </button>
          </div>

          {/* Primary Actions */}
          <div className="mt-5 w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleCloseWithSound(true)}
              className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-bold bg-yellow-400 hover:bg-yellow-300 text-slate-900 rounded-xl shadow-md transition-colors cursor-pointer"
            >
              <MapPin className="w-4 h-4 shrink-0" />
              ไปยังเวทีโดมกลาง
            </button>
            <button
              type="button"
              onClick={() => handleCloseWithSound(false)}
              className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold bg-white/15 hover:bg-white/25 text-white rounded-xl transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4 shrink-0" />
              ดูแผนผังเต็มจอ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
