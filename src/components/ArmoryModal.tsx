import React, { useState, useRef, useEffect } from 'react';
import { Weapon, UpgradeOption, Player, AttachmentSlot } from '../game/types';
import { AVAILABLE_ATTACHMENTS, getModifiedWeaponStats } from '../game/weapons';
import { sound } from '../game/audio';
import {
  Shield,
  Zap,
  Crosshair,
  ArrowRight,
  Lock,
  Check,
  Sparkles,
  Wrench,
  Eye,
  Sliders,
  Radio,
  Layers,
  ChevronRight,
  Target,
  RotateCcw,
  Volume2,
  Maximize2,
  Play,
  Flame,
  Compass,
  RefreshCw,
  X,
} from 'lucide-react';

interface ArmoryModalProps {
  isOpen: boolean;
  player: Player;
  weapons: Weapon[];
  upgrades: UpgradeOption[];
  onClose: () => void;
  onUnlockWeapon: (weaponId: string) => void;
  onUpgradeWeapon: (weaponId: string) => void;
  onEquipAttachment: (weaponId: string, slot: AttachmentSlot, attachmentId: string, cost?: number) => void;
  onApplyPerk: (upgradeId: string) => void;
  onNextWave?: () => void;
  isWaveClear?: boolean;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  isOpen,
  player,
  weapons,
  upgrades,
  onClose,
  onUnlockWeapon,
  onUpgradeWeapon,
  onEquipAttachment,
  onApplyPerk,
  onNextWave,
  isWaveClear = false,
}) => {
  // Tabs: Gunsmith Workbench (default), Weapons Armory, Tactical Perks
  const [activeTab, setActiveTab] = useState<'gunsmith' | 'weapons' | 'perks'>('gunsmith');
  const unlockedWeapons = weapons.filter((w) => w.unlocked);
  const [selectedWeaponId, setSelectedWeaponId] = useState<string>(
    unlockedWeapons[0]?.id || 'pistol'
  );
  const [selectedSlot, setSelectedSlot] = useState<AttachmentSlot>('optic');

  // Test Fire Interactive Range State
  const [isTestFiring, setIsTestFiring] = useState(false);
  const [testMagAmmo, setTestMagAmmo] = useState(30);
  const [testTargetHits, setTestTargetHits] = useState<{ id: number; x: number; y: number; isBullseye: boolean }[]>([]);
  const [isTestAiming, setIsTestAiming] = useState(false);
  const [isTestReloading, setIsTestReloading] = useState(false);
  const [testRecoilKick, setTestRecoilKick] = useState(0);
  const testCanvasRef = useRef<HTMLCanvasElement>(null);

  // Sync selected weapon if active unlocked weapon changes
  useEffect(() => {
    if (!unlockedWeapons.some((w) => w.id === selectedWeaponId) && unlockedWeapons.length > 0) {
      setSelectedWeaponId(unlockedWeapons[0].id);
    }
  }, [weapons]);

  if (!isOpen) return null;

  const currentCustomWeapon =
    weapons.find((w) => w.id === selectedWeaponId) || unlockedWeapons[0] || weapons[0];

  const currentStats = currentCustomWeapon
    ? getModifiedWeaponStats(currentCustomWeapon)
    : null;

  const playerUnlockedAtts = player.unlockedAttachments || [
    'optic_none',
    'muzzle_none',
    'grip_none',
    'mag_none',
  ];

  const slotAttachments = AVAILABLE_ATTACHMENTS.filter((a) => a.slot === selectedSlot);

  const slotMeta: { [key in AttachmentSlot]: { label: string; icon: string; code: string; desc: string } } = {
    optic: {
      label: '조준경 & 배율기 (Optics & Magnifier)',
      icon: '🔭',
      code: 'SLOT-01 // OPT',
      desc: '이오텍 EXPS3 + G33 배율기, 마이크로 레드 도트, ACOG 4배율, 8x 저격 스코프',
    },
    muzzle: {
      label: '총구 소음기 & 컴펜세이터 (Muzzle Devices)',
      icon: '💥',
      code: 'SLOT-02 // MUZ',
      desc: 'AAC 전술 소음기 (소음 사격 및 총구 화염 은폐), 대구경 컴펜세이터, 강선 연장 배럴',
    },
    underbarrel: {
      label: '하부 레일 & 전술 모듈 (Tactical Rail & Grip)',
      icon: '🎯',
      code: 'SLOT-03 // RAIL',
      desc: 'AN/PEQ-15 전술 레이저, 슈어파이어 M600 라이트, KAC 수직 손잡이, 맥풀 AFG 앵글 손잡이',
    },
    magazine: {
      label: '탄창 및 탄약 (Magazine & Feed System)',
      icon: '🔋',
      code: 'SLOT-04 // MAG',
      desc: '표준 30발 PMAG, 45발 대용량 확장 탄창, 60발 고화력 쾌속 드럼 탄창',
    },
  };

  // Presets definition
  const applyPreset = (presetType: 'cqb' | 'marksman' | 'heavy' | 'default') => {
    sound.playAttachmentEquip();
    if (!currentCustomWeapon) return;

    let targetOptic = 'optic_none';
    let targetMuzzle = 'muzzle_none';
    let targetGrip = 'grip_none';
    let targetMag = 'mag_none';

    if (presetType === 'cqb') {
      // CQB Stealth Infiltration: EOTech / G33 + Suppressor + PEQ-15 Laser
      targetOptic = playerUnlockedAtts.includes('optic_g33_hybrid')
        ? 'optic_g33_hybrid'
        : playerUnlockedAtts.includes('optic_holo')
        ? 'optic_holo'
        : 'optic_reddot';
      targetMuzzle = playerUnlockedAtts.includes('muzzle_suppressor')
        ? 'muzzle_suppressor'
        : 'muzzle_none';
      targetGrip = playerUnlockedAtts.includes('grip_laser')
        ? 'grip_laser'
        : playerUnlockedAtts.includes('grip_angled')
        ? 'grip_angled'
        : 'grip_none';
      targetMag = playerUnlockedAtts.includes('mag_extended') ? 'mag_extended' : 'mag_none';
    } else if (presetType === 'marksman') {
      // DMR Long-range Precision: ACOG / Sniper + Extender / Compensator + Vertical Grip
      targetOptic = playerUnlockedAtts.includes('optic_sniper')
        ? 'optic_sniper'
        : playerUnlockedAtts.includes('optic_acog')
        ? 'optic_acog'
        : 'optic_holo';
      targetMuzzle = playerUnlockedAtts.includes('muzzle_extender')
        ? 'muzzle_extender'
        : playerUnlockedAtts.includes('muzzle_comp')
        ? 'muzzle_comp'
        : 'muzzle_none';
      targetGrip = playerUnlockedAtts.includes('grip_vertical') ? 'grip_vertical' : 'grip_none';
      targetMag = 'mag_none';
    } else if (presetType === 'heavy') {
      // Heavy Suppression: Drum Mag + Compensator + Vertical Grip + Holo
      targetOptic = playerUnlockedAtts.includes('optic_holo') ? 'optic_holo' : 'optic_reddot';
      targetMuzzle = playerUnlockedAtts.includes('muzzle_comp') ? 'muzzle_comp' : 'muzzle_none';
      targetGrip = playerUnlockedAtts.includes('grip_vertical') ? 'grip_vertical' : 'grip_none';
      targetMag = playerUnlockedAtts.includes('mag_drum')
        ? 'mag_drum'
        : playerUnlockedAtts.includes('mag_extended')
        ? 'mag_extended'
        : 'mag_none';
    }

    onEquipAttachment(currentCustomWeapon.id, 'optic', targetOptic, 0);
    onEquipAttachment(currentCustomWeapon.id, 'muzzle', targetMuzzle, 0);
    onEquipAttachment(currentCustomWeapon.id, 'underbarrel', targetGrip, 0);
    onEquipAttachment(currentCustomWeapon.id, 'magazine', targetMag, 0);
  };

  // Test Fire execution
  const handleTestShoot = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isTestReloading || !currentCustomWeapon || !currentStats) return;

    if (testMagAmmo <= 0) {
      handleTestReload();
      return;
    }

    setTestMagAmmo((prev) => Math.max(0, prev - 1));
    setTestRecoilKick(currentStats.recoil * 0.9);
    setTimeout(() => setTestRecoilKick(0), 90);

    // Play appropriate gunshot
    sound.playShoot(currentCustomWeapon.type, !!currentStats.hasSilencer);

    // Calculate hit coordinates on target
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Center target coordinates
    const targetCenterX = rect.width / 2;
    const targetCenterY = rect.height / 2;
    const distFromCenter = Math.hypot(clickX - targetCenterX, clickY - targetCenterY);
    const isBullseye = distFromCenter < 28;

    sound.playHit(isBullseye);

    setTestTargetHits((prev) => [
      ...prev.slice(-18),
      {
        id: Date.now() + Math.random(),
        x: clickX,
        y: clickY,
        isBullseye,
      },
    ]);
  };

  const handleTestReload = () => {
    if (isTestReloading || !currentStats) return;
    setIsTestReloading(true);
    sound.playReload();
    setTimeout(() => {
      setTestMagAmmo(currentStats.magSize);
      setIsTestReloading(false);
    }, currentStats.reloadTime);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-2 sm:p-4 select-none font-['Plus_Jakarta_Sans',sans-serif]">
      <div className="bg-[#0b0f17] border border-slate-800 rounded-3xl w-full max-w-6xl max-h-[96vh] flex flex-col shadow-[0_0_60px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* TOP BRANDING BAR: PL▲NETS X ▲RMS DE▲LER */}
        <div className="px-5 py-3.5 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#06090e] via-[#0d131f] to-[#06090e]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 font-bold font-['Chakra_Petch'] shadow-[0_0_15px_rgba(245,158,11,0.2)]">
              ▲
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-extrabold tracking-widest text-slate-100 font-['Chakra_Petch']">
                  PL▲NETS <span className="text-amber-500">✕</span> ▲RMS DE▲LER
                </span>
                <span className="px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[9px] font-mono font-bold">
                  VER 2.5 CQB
                </span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono tracking-wider flex items-center gap-2 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-emerald-400 font-bold uppercase">OWN THE DARK</span>
                <span>— TACTICAL GUNSMITH WORKBENCH</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="bg-[#0f172a]/90 border border-slate-700/80 rounded-xl px-3.5 py-1.5 flex items-center gap-2 shadow-inner">
              <span className="text-[10px] text-slate-400 uppercase font-mono">보유 자산</span>
              <span className="font-mono text-base sm:text-lg font-extrabold text-amber-400 tabular-nums">
                ${player.credits.toLocaleString()}
              </span>
            </div>

            <button
              onClick={isWaveClear && onNextWave ? onNextWave : onClose}
              className="px-4 py-2 text-xs sm:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-all flex items-center gap-2 shadow-lg shadow-amber-400/20 active:scale-95 cursor-pointer"
            >
              <span>{isWaveClear ? '다음 웨이브 투입' : '전투로 복귀'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* TOP TABS NAVIGATION */}
        <div className="flex border-b border-slate-800 bg-[#080d15] px-6 pt-2.5 gap-2 overflow-x-auto scrollbar-none">
          <button
            onClick={() => {
              setActiveTab('gunsmith');
              sound.playAttachmentEquip();
            }}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl transition-all flex items-center gap-2 border-t-2 ${
              activeTab === 'gunsmith'
                ? 'bg-[#0f172a] text-amber-400 border-amber-400 shadow-md'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wrench className="w-4 h-4 text-amber-400" />
            <span>총기 개조 작업대 (GUNSMITH WORKBENCH)</span>
            <span className="px-1.5 py-0.2 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-mono">
              MAIN
            </span>
          </button>

          <button
            onClick={() => setActiveTab('weapons')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl transition-all flex items-center gap-2 border-t-2 ${
              activeTab === 'weapons'
                ? 'bg-[#0f172a] text-amber-400 border-amber-400 shadow-md'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>전술 무기 보관소 ({unlockedWeapons.length}/{weapons.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('perks')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl transition-all flex items-center gap-2 border-t-2 ${
              activeTab === 'perks'
                ? 'bg-[#0f172a] text-amber-400 border-amber-400 shadow-md'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>특수 전술 퍽 강화 ({upgrades.length})</span>
          </button>
        </div>

        {/* MODAL MAIN CONTENT BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-gradient-to-b from-[#0b0f17] via-[#090d15] to-[#05070a] space-y-5">
          {/* TAB 1: GUNSMITH WORKBENCH (YOUTUBE ARMS DEALER STYLE) */}
          {activeTab === 'gunsmith' && (
            <div className="space-y-5">
              {/* WEAPON RACK SELECTOR STRIP */}
              <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 scrollbar-thin">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-amber-500 uppercase tracking-widest font-mono whitespace-nowrap pl-1">
                    총기 거치대:
                  </span>
                  {unlockedWeapons.map((w) => (
                    <button
                      key={w.id}
                      onClick={() => {
                        setSelectedWeaponId(w.id);
                        sound.playAttachmentEquip();
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 border cursor-pointer ${
                        w.id === currentCustomWeapon.id
                          ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                          : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                      }`}
                    >
                      <span>{w.name}</span>
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded font-mono ${
                          w.id === currentCustomWeapon.id
                            ? 'bg-slate-950 text-amber-400 font-bold'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        Lv.{w.upgradeLevel}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Quick Presets Dropdown / Buttons */}
                <div className="flex items-center gap-1.5 pl-2 border-l border-slate-800/80">
                  <span className="text-[10px] text-slate-400 font-mono hidden lg:inline">작전 세팅:</span>
                  <button
                    onClick={() => applyPreset('cqb')}
                    className="px-2 py-1 rounded-lg bg-sky-950/80 hover:bg-sky-900/90 text-sky-300 border border-sky-800 text-[10px] font-bold flex items-center gap-1 transition-all active:scale-95"
                    title="소음기 + 홀로/배율기 + 레이저"
                  >
                    <span>⚡ CQB 침투</span>
                  </button>
                  <button
                    onClick={() => applyPreset('marksman')}
                    className="px-2 py-1 rounded-lg bg-purple-950/80 hover:bg-purple-900/90 text-purple-300 border border-purple-800 text-[10px] font-bold flex items-center gap-1 transition-all active:scale-95"
                    title="ACOG/저격 + 배럴 연장"
                  >
                    <span>🎯 DMR 지정사수</span>
                  </button>
                  <button
                    onClick={() => applyPreset('heavy')}
                    className="px-2 py-1 rounded-lg bg-amber-950/80 hover:bg-amber-900/90 text-amber-300 border border-amber-800 text-[10px] font-bold flex items-center gap-1 transition-all active:scale-95"
                    title="드럼 탄창 + 수직 손잡이"
                  >
                    <span>💥 고화력 제압</span>
                  </button>
                </div>
              </div>

              {/* CENTRAL ARMOURER'S WORKBENCH MAT WITH VECTOR RIFLE & INTERACTIVE HOTSPOT PINS */}
              <div className="relative rounded-2xl border border-slate-800 bg-[#070b12] p-4 sm:p-6 shadow-2xl overflow-hidden min-h-[300px] flex flex-col justify-between">
                {/* Background Workbench Texture & Caliber Scale Ruler */}
                <div className="absolute inset-0 pointer-events-none opacity-20 bg-[linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] bg-[size:32px_32px]" />
                
                {/* Top Corner Technical Caliber Tag */}
                <div className="relative z-10 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] text-amber-500 font-mono uppercase tracking-widest font-extrabold flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      <span>{currentCustomWeapon.nameEn}</span>
                      <span className="text-slate-500">//</span>
                      <span className="text-slate-400 font-normal">5.56x45mm NATO // MODULAR WEAPON PLATFORM</span>
                    </div>
                    <h3 className="text-lg sm:text-2xl font-black text-slate-100 tracking-wide mt-0.5">
                      {currentCustomWeapon.name}
                    </h3>
                  </div>

                  {/* Mode / Test Fire Button */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setIsTestFiring(!isTestFiring);
                        if (!isTestFiring && currentStats) {
                          setTestMagAmmo(currentStats.magSize);
                          sound.playAttachmentEquip();
                        }
                      }}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border shadow-lg active:scale-95 ${
                        isTestFiring
                          ? 'bg-rose-500 text-white border-rose-400 shadow-rose-500/20'
                          : 'bg-amber-400 text-slate-950 border-amber-300 hover:bg-amber-300 shadow-amber-400/20'
                      }`}
                    >
                      <Target className="w-4 h-4" />
                      <span>{isTestFiring ? '사격장 닫기' : '🎯 즉시 시험 사격 (TEST FIRE)'}</span>
                    </button>
                  </div>
                </div>

                {/* THE RIFLE SCHEMATIC CANVAS / PROFILE WITH LIVE MOUNTED ATTACHMENTS */}
                {!isTestFiring ? (
                  <div className="relative z-10 py-6 sm:py-8 flex flex-col items-center justify-center">
                    {/* Visual Vector Representation of the Rifle */}
                    <div className="relative w-full max-w-2xl h-44 sm:h-52 flex items-center justify-center">
                      <svg
                        viewBox="0 0 600 200"
                        className="w-full h-full max-h-52 drop-shadow-[0_10px_25px_rgba(0,0,0,0.8)]"
                      >
                        <defs>
                          <linearGradient id="gunMetal" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#334155" />
                            <stop offset="50%" stopColor="#1e293b" />
                            <stop offset="100%" stopColor="#0f172a" />
                          </linearGradient>
                          <linearGradient id="tanPolymer" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#78350f" />
                            <stop offset="100%" stopColor="#451a03" />
                          </linearGradient>
                          <linearGradient id="laserBeam" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="rgba(239,68,68,0.9)" />
                            <stop offset="100%" stopColor="rgba(239,68,68,0.05)" />
                          </linearGradient>
                        </defs>

                        {/* Receiver & Stock Body */}
                        {/* Buffer Tube & Stock (Magpul CTR Style) */}
                        <rect x="80" y="86" width="90" height="12" rx="3" fill="#1e293b" />
                        <path
                          d="M 60,70 L 140,75 L 130,120 L 70,140 L 50,110 Z"
                          fill="#0f172a"
                          stroke="#475569"
                          strokeWidth="2"
                        />
                        <rect x="65" y="85" width="20" height="40" rx="3" fill="#1e293b" />

                        {/* Lower & Upper Receiver */}
                        <path
                          d="M 160,75 L 290,75 L 290,110 L 250,115 L 240,150 L 210,150 L 215,115 L 160,115 Z"
                          fill="url(#gunMetal)"
                          stroke="#475569"
                          strokeWidth="2"
                        />
                        {/* Pistol Grip */}
                        <path
                          d="M 190,115 L 215,115 L 195,175 L 165,175 L 175,125 Z"
                          fill="#0f172a"
                          stroke="#334155"
                          strokeWidth="2"
                        />
                        {/* Trigger Guard & Trigger */}
                        <path d="M 215,120 C 235,140 240,135 245,120" fill="none" stroke="#64748b" strokeWidth="2" />
                        <path d="M 230,120 Q 235,130 225,135" fill="none" stroke="#f59e0b" strokeWidth="2.5" />

                        {/* Handguard (Picatinny Quad Rail) */}
                        <rect
                          x="290"
                          y="78"
                          width="160"
                          height="28"
                          rx="4"
                          fill="#1e293b"
                          stroke="#475569"
                          strokeWidth="2"
                        />
                        {/* Rail cooling slots */}
                        <line x1="305" y1="88" x2="335" y2="88" stroke="#0f172a" strokeWidth="3" />
                        <line x1="350" y1="88" x2="380" y2="88" stroke="#0f172a" strokeWidth="3" />
                        <line x1="395" y1="88" x2="425" y2="88" stroke="#0f172a" strokeWidth="3" />

                        {/* Barrel */}
                        <rect x="450" y="88" width="70" height="8" fill="#475569" />

                        {/* DYNAMIC ATTACHMENT: MUZZLE */}
                        {currentCustomWeapon.attachments?.muzzle === 'muzzle_suppressor' ? (
                          // AAC Tactical Suppressor
                          <g>
                            <rect
                              x="500"
                              y="80"
                              width="90"
                              height="24"
                              rx="3"
                              fill="#090d16"
                              stroke="#64748b"
                              strokeWidth="2"
                            />
                            <line x1="510" y1="82" x2="510" y2="102" stroke="#334155" strokeWidth="2" />
                            <line x1="518" y1="82" x2="518" y2="102" stroke="#334155" strokeWidth="2" />
                            <text x="530" y="96" fill="#64748b" fontSize="8" fontFamily="monospace">
                              AAC QD 5.56
                            </text>
                          </g>
                        ) : currentCustomWeapon.attachments?.muzzle === 'muzzle_comp' ? (
                          // Heavy Compensator
                          <g>
                            <rect x="510" y="84" width="30" height="16" rx="2" fill="#1e293b" stroke="#94a3b8" />
                            <line x1="518" y1="84" x2="518" y2="92" stroke="#f59e0b" strokeWidth="2" />
                            <line x1="526" y1="84" x2="526" y2="92" stroke="#f59e0b" strokeWidth="2" />
                          </g>
                        ) : currentCustomWeapon.attachments?.muzzle === 'muzzle_extender' ? (
                          // Extended Match Barrel
                          <g>
                            <rect x="450" y="86" width="110" height="12" fill="#334155" stroke="#64748b" />
                            <rect x="560" y="84" width="18" height="16" fill="#0f172a" />
                          </g>
                        ) : (
                          // Standard A2 Birdcage Flash Hider
                          <rect x="520" y="86" width="16" height="12" rx="2" fill="#334155" stroke="#64748b" />
                        )}

                        {/* DYNAMIC ATTACHMENT: OPTIC */}
                        {currentCustomWeapon.attachments?.optic === 'optic_holo_g33' ||
                        currentCustomWeapon.attachments?.optic === 'optic_g33_hybrid' ? (
                          // EOTech EXPS3 + G33 Magnifier Combo (Exact YouTube Match)
                          <g>
                            {/* G33 Magnifier behind EOTech */}
                            <rect x="185" y="52" width="32" height="22" rx="3" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
                            <rect x="180" y="55" width="6" height="16" rx="1" fill="#38bdf8" />
                            {/* EOTech EXPS3 Holo */}
                            <path
                              d="M 225,50 L 265,50 L 270,74 L 220,74 Z"
                              fill="#1e293b"
                              stroke="#e2e8f0"
                              strokeWidth="2"
                            />
                            <rect x="230" y="54" width="28" height="14" rx="2" fill="#0284c7" opacity="0.8" />
                            <circle cx="244" cy="61" r="2" fill="#ef4444" />
                            <text x="228" y="70" fill="#f8fafc" fontSize="7" fontWeight="bold">
                              EOTech
                            </text>
                          </g>
                        ) : currentCustomWeapon.attachments?.optic === 'optic_holo' ? (
                          // EOTech XPS3 Holo Sight
                          <g>
                            <path
                              d="M 220,48 L 265,48 L 270,74 L 215,74 Z"
                              fill="#1e293b"
                              stroke="#e2e8f0"
                              strokeWidth="2"
                            />
                            <rect x="225" y="52" width="32" height="16" rx="2" fill="#0284c7" opacity="0.8" />
                            <circle cx="241" cy="60" r="2.5" fill="#ef4444" />
                          </g>
                        ) : currentCustomWeapon.attachments?.optic === 'optic_reddot' ? (
                          // Micro Red Dot
                          <g>
                            <rect x="235" y="56" width="30" height="18" rx="3" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
                            <circle cx="250" cy="65" r="2" fill="#ef4444" />
                          </g>
                        ) : currentCustomWeapon.attachments?.optic === 'optic_acog' ? (
                          // Trijicon ACOG 4x
                          <g>
                            <path
                              d="M 210,50 L 275,46 L 270,74 L 215,74 Z"
                              fill="#0f172a"
                              stroke="#a855f7"
                              strokeWidth="2"
                            />
                            <line x1="220" y1="46" x2="265" y2="44" stroke="#ef4444" strokeWidth="2.5" />
                          </g>
                        ) : currentCustomWeapon.attachments?.optic === 'optic_sniper' ? (
                          // 8x Vortex Sniper Scope
                          <g>
                            <rect x="180" y="50" width="105" height="16" rx="3" fill="#090d16" stroke="#94a3b8" strokeWidth="2" />
                            <rect x="175" y="46" width="15" height="24" rx="2" fill="#1e293b" stroke="#38bdf8" />
                            <rect x="275" y="46" width="15" height="24" rx="2" fill="#1e293b" stroke="#38bdf8" />
                          </g>
                        ) : (
                          // Standard Flat-Top Rail / Iron Sights
                          <g>
                            <rect x="170" y="70" width="120" height="5" fill="#475569" />
                            <polygon points="175,70 180,60 185,70" fill="#334155" />
                            <polygon points="435,78 440,65 445,78" fill="#334155" />
                          </g>
                        )}

                        {/* DYNAMIC ATTACHMENT: TOP/SIDE RAIL (PEQ-15 Laser or SureFire Light) */}
                        {currentCustomWeapon.attachments?.underbarrel === 'grip_laser' ? (
                          <g>
                            {/* PEQ-15 Laser Designator Box on forward top rail */}
                            <rect x="375" y="66" width="45" height="12" rx="2" fill="#78350f" stroke="#f59e0b" strokeWidth="1.5" />
                            <circle cx="415" cy="72" r="2.5" fill="#ef4444" />
                            {/* Simulated Red Laser Projection Beam */}
                            <line x1="420" y1="72" x2="600" y2="72" stroke="url(#laserBeam)" strokeWidth="3" />
                            <circle cx="595" cy="72" r="3" fill="#ef4444" className="animate-ping" />
                          </g>
                        ) : currentCustomWeapon.attachments?.underbarrel === 'grip_surefire' ? (
                          <g>
                            {/* SureFire Scout Light on Side Rail */}
                            <rect x="370" y="68" width="55" height="10" rx="2" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
                            <circle cx="423" cy="73" r="3" fill="#facc15" />
                          </g>
                        ) : null}

                        {/* DYNAMIC ATTACHMENT: UNDERBARREL (Foregrip) */}
                        {currentCustomWeapon.attachments?.underbarrel === 'grip_vertical' ? (
                          // KAC Vertical Foregrip
                          <g>
                            <rect x="340" y="106" width="16" height="42" rx="3" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
                            <line x1="340" y1="116" x2="356" y2="116" stroke="#334155" strokeWidth="2" />
                            <line x1="340" y1="126" x2="356" y2="126" stroke="#334155" strokeWidth="2" />
                            <line x1="340" y1="136" x2="356" y2="136" stroke="#334155" strokeWidth="2" />
                          </g>
                        ) : currentCustomWeapon.attachments?.underbarrel === 'grip_angled' ? (
                          // Magpul AFG Angled Grip
                          <polygon
                            points="330,106 385,106 375,135 345,135"
                            fill="#0f172a"
                            stroke="#64748b"
                            strokeWidth="2"
                          />
                        ) : null}

                        {/* DYNAMIC ATTACHMENT: MAGAZINE */}
                        {currentCustomWeapon.attachments?.magazine === 'mag_drum' ? (
                          // 60-Round Tactical C-Drum Magazine
                          <g>
                            <circle cx="260" cy="155" r="34" fill="#0f172a" stroke="#e2e8f0" strokeWidth="2.5" />
                            <circle cx="260" cy="155" r="18" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
                            <rect x="245" y="112" width="28" height="24" fill="#0f172a" stroke="#64748b" />
                            <text x="245" y="160" fill="#f59e0b" fontSize="10" fontWeight="bold">
                              60 RD
                            </text>
                          </g>
                        ) : currentCustomWeapon.attachments?.magazine === 'mag_extended' ? (
                          // 45-Round Extended PMAG
                          <path
                            d="M 245,115 L 272,115 L 290,195 L 255,195 Z"
                            fill="#0f172a"
                            stroke="#38bdf8"
                            strokeWidth="2"
                          />
                        ) : (
                          // Standard 30-Round PMAG Waffle Pattern
                          <g>
                            <path
                              d="M 245,115 L 272,115 L 285,175 L 255,175 Z"
                              fill="#0f172a"
                              stroke="#64748b"
                              strokeWidth="2"
                            />
                            {/* Waffle ribs */}
                            <line x1="250" y1="130" x2="272" y2="130" stroke="#334155" strokeWidth="2" />
                            <line x1="253" y1="145" x2="275" y2="145" stroke="#334155" strokeWidth="2" />
                            <line x1="256" y1="160" x2="278" y2="160" stroke="#334155" strokeWidth="2" />
                          </g>
                        )}
                      </svg>
                    </div>

                    {/* INTERACTIVE FLOATING CALLOUT HOTSPOT PINS DIRECTLY ON WORKBENCH */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full mt-3 pt-3 border-t border-slate-800/80">
                      {(['optic', 'muzzle', 'underbarrel', 'magazine'] as AttachmentSlot[]).map((slotKey) => {
                        const currentId = currentCustomWeapon.attachments?.[slotKey];
                        const att = AVAILABLE_ATTACHMENTS.find((a) => a.id === currentId);
                        const isCurrentSlot = selectedSlot === slotKey;

                        return (
                          <div
                            key={slotKey}
                            onClick={() => {
                              setSelectedSlot(slotKey);
                              sound.playAttachmentEquip();
                            }}
                            className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                              isCurrentSlot
                                ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.25)] ring-1 ring-amber-400'
                                : 'bg-[#0f172a]/70 border-slate-800 hover:border-slate-700 hover:bg-[#1e293b]/60'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="font-mono font-bold text-slate-400 flex items-center gap-1.5">
                                <span>{slotMeta[slotKey].icon}</span>
                                <span>{slotMeta[slotKey].code}</span>
                              </span>
                              {isCurrentSlot ? (
                                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                              ) : (
                                <ChevronRight className="w-3 h-3 text-slate-600" />
                              )}
                            </div>
                            <div className="text-xs font-bold text-slate-100 mt-1 truncate">
                              {att ? att.name : '기본 순정 장착'}
                            </div>
                            <div className="text-[10px] text-amber-400 font-mono mt-0.5">
                              {att?.zoomFactor && att.zoomFactor > 1
                                ? `줌 ${att.zoomFactor}x`
                                : att?.hasSilencer
                                ? '소음 사격 은폐'
                                : att?.hasLaser
                                ? '적색 레이저 투사'
                                : att?.magSizeBonus
                                ? `+${att.magSizeBonus}발 탄창`
                                : '표준 성능'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* LIVE TEST FIRE SHOOTING ALLEY / RANGE INTERACTION */
                  <div className="relative z-10 py-4 flex flex-col items-center">
                    <div className="text-xs font-bold text-amber-400 flex items-center gap-2 mb-2 font-mono">
                      <Target className="w-4 h-4 text-amber-400 animate-spin" />
                      <span>실시간 시험 사격장 (CLICK TARGET TO SHOOT)</span>
                    </div>

                    <div
                      onClick={handleTestShoot}
                      style={{
                        transform: `translateY(${testRecoilKick}px)`,
                        transition: 'transform 0.08s ease-out',
                      }}
                      className="relative w-full max-w-lg h-56 rounded-2xl bg-[#030712] border-2 border-slate-700 flex items-center justify-center cursor-crosshair overflow-hidden shadow-inner group"
                    >
                      {/* Paper Target Rings */}
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="w-48 h-48 rounded-full border border-slate-700/60 flex items-center justify-center">
                          <div className="w-36 h-36 rounded-full border border-slate-600/70 flex items-center justify-center">
                            <div className="w-24 h-24 rounded-full border border-slate-500/80 flex items-center justify-center">
                              <div className="w-12 h-12 rounded-full bg-rose-600/30 border-2 border-rose-500 flex items-center justify-center">
                                <div className="w-4 h-4 rounded-full bg-rose-500 shadow-[0_0_10px_#ef4444]" />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Laser pointer beam dot if laser equipped */}
                      {currentStats?.hasLaser && (
                        <div className="absolute w-3 h-3 rounded-full bg-rose-500 shadow-[0_0_15px_#ef4444] animate-pulse pointer-events-none" />
                      )}

                      {/* Bullet Impact Holes */}
                      {testTargetHits.map((hit) => (
                        <div
                          key={hit.id}
                          style={{ left: hit.x - 4, top: hit.y - 4 }}
                          className={`absolute w-2 h-2 rounded-full pointer-events-none ${
                            hit.isBullseye ? 'bg-amber-400 ring-2 ring-amber-300' : 'bg-slate-300'
                          }`}
                        />
                      ))}

                      {/* Floating Reticle if Aiming */}
                      <div className="absolute bottom-2 left-3 text-[10px] text-slate-400 font-mono pointer-events-none">
                        <span>적중 탄흔: {testTargetHits.length}발</span>
                      </div>
                    </div>

                    {/* Test Ammo & Reload bar */}
                    <div className="flex items-center gap-4 mt-3">
                      <div className="font-mono text-sm font-bold text-slate-200">
                        탄약: <span className="text-amber-400 text-lg">{testMagAmmo}</span> / {currentStats?.magSize}발
                      </div>
                      <button
                        onClick={handleTestReload}
                        disabled={isTestReloading}
                        className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-1.5 transition-colors"
                      >
                        <RotateCcw className={`w-3.5 h-3.5 ${isTestReloading ? 'animate-spin' : ''}`} />
                        <span>{isTestReloading ? '재장전 중...' : '재장전 (R)'}</span>
                      </button>
                      <button
                        onClick={() => setTestTargetHits([])}
                        className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 text-xs font-semibold border border-slate-800"
                      >
                        탄흔 지우기
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* ATTACHMENT SLOTS CARDS & REAL-TIME STAT TELEMETRY SPLIT */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* LEFT (7 COLS): ATTACHMENT SELECTION CARDS FOR CURRENT SLOT */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                    <div>
                      <h4 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                        <span className="text-base">{slotMeta[selectedSlot].icon}</span>
                        <span>{slotMeta[selectedSlot].label}</span>
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">{slotMeta[selectedSlot].desc}</p>
                    </div>

                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-amber-400 font-bold border border-slate-700">
                      {selectedSlot.toUpperCase()}
                    </span>
                  </div>

                  {/* Slot selector tabs row */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['optic', 'muzzle', 'underbarrel', 'magazine'] as AttachmentSlot[]).map((slotKey) => (
                      <button
                        key={slotKey}
                        onClick={() => {
                          setSelectedSlot(slotKey);
                          sound.playAttachmentEquip();
                        }}
                        className={`py-1.5 px-2 rounded-xl text-xs font-semibold transition-all border text-center cursor-pointer ${
                          selectedSlot === slotKey
                            ? 'bg-amber-400 text-slate-950 border-amber-400 font-bold shadow-md'
                            : 'bg-[#0f172a]/60 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        <span className="block text-xs mb-0.5">{slotMeta[slotKey].icon}</span>
                        <span>
                          {slotKey === 'optic'
                            ? '조준경'
                            : slotKey === 'muzzle'
                            ? '총구'
                            : slotKey === 'underbarrel'
                            ? '전술레일'
                            : '탄창'}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Attachment Cards Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {slotAttachments.map((att) => {
                      const isEquipped = currentCustomWeapon.attachments?.[selectedSlot] === att.id;
                      const isUnlocked = playerUnlockedAtts.includes(att.id) || att.cost === 0;
                      const canAfford = player.credits >= att.cost;

                      return (
                        <div
                          key={att.id}
                          className={`border rounded-2xl p-3.5 transition-all flex flex-col justify-between ${
                            isEquipped
                              ? 'bg-amber-400/10 border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.15)] ring-1 ring-amber-400/50'
                              : isUnlocked
                              ? 'bg-[#0f172a]/80 border-slate-800 hover:border-slate-700'
                              : 'bg-[#0b0f17]/60 border-slate-900 opacity-80'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between">
                              <div>
                                <span className="text-[9px] font-mono text-amber-500 uppercase tracking-wider font-bold">
                                  {att.nameEn}
                                </span>
                                <h5 className="text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-1.5 mt-0.5">
                                  <span>{att.name}</span>
                                  {isEquipped && (
                                    <span className="px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[9px] font-mono font-bold">
                                      장착 중
                                    </span>
                                  )}
                                </h5>
                              </div>

                              <span className="font-mono text-xs font-bold text-amber-400">
                                {att.cost === 0 ? '기본 제공' : `$${att.cost}`}
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed min-h-[30px]">
                              {att.description}
                            </p>

                            {/* Stat Buff Badges */}
                            <div className="flex flex-wrap gap-1 mt-2">
                              {att.zoomFactor && att.zoomFactor > 1 && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-950/80 border border-purple-800 text-purple-300 font-mono font-semibold">
                                  🔭 줌 {att.zoomFactor}x
                                </span>
                              )}
                              {att.spreadMult && att.spreadMult < 1 && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-800 text-emerald-300 font-mono font-semibold">
                                  🎯 집탄 -{Math.round((1 - att.spreadMult) * 100)}%
                                </span>
                              )}
                              {att.recoilMult && att.recoilMult < 1 && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-800 text-emerald-300 font-mono font-semibold">
                                  ⚡ 반동 -{Math.round((1 - att.recoilMult) * 100)}%
                                </span>
                              )}
                              {att.damageBonus && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-800 text-amber-300 font-mono font-semibold">
                                  💥 피해 +{att.damageBonus}
                                </span>
                              )}
                              {att.magSizeBonus && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-950/80 border border-sky-800 text-sky-300 font-mono font-semibold">
                                  🔋 탄창 +{att.magSizeBonus}발
                                </span>
                              )}
                              {att.hasSilencer && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 font-mono font-semibold">
                                  🔇 소음 은폐
                                </span>
                              )}
                              {att.hasLaser && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-950/80 border border-rose-800 text-rose-300 font-mono font-semibold">
                                  🔴 레이저
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Equip / Unlock Button */}
                          <div className="mt-3 pt-2 border-t border-slate-800/80">
                            {isEquipped ? (
                              <button
                                disabled
                                className="w-full py-1.5 px-3 rounded-xl text-xs font-bold bg-emerald-950/50 text-emerald-400 border border-emerald-800/60 cursor-default flex items-center justify-center gap-1.5"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>장착 완료</span>
                              </button>
                            ) : isUnlocked ? (
                              <button
                                onClick={() => {
                                  onEquipAttachment(currentCustomWeapon.id, selectedSlot, att.id, 0);
                                  sound.playAttachmentEquip();
                                }}
                                className="w-full py-1.5 px-3 rounded-xl text-xs font-bold transition-all bg-sky-500 hover:bg-sky-400 text-slate-950 shadow-md flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                              >
                                <Wrench className="w-3.5 h-3.5" />
                                <span>이 총기에 즉시 장착</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  if (canAfford) {
                                    onEquipAttachment(currentCustomWeapon.id, selectedSlot, att.id, att.cost);
                                    sound.playPickup('credit');
                                    sound.playAttachmentEquip();
                                  }
                                }}
                                disabled={!canAfford}
                                className={`w-full py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                  canAfford
                                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md active:scale-95'
                                    : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                                }`}
                              >
                                <Lock className="w-3.5 h-3.5" />
                                <span>해금 및 장착 (${att.cost})</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* RIGHT (5 COLS): MODIFIED WEAPON STATS TELEMETRY */}
                <div className="lg:col-span-5 bg-[#0f172a]/90 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col justify-between shadow-xl">
                  <div>
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                      <div>
                        <span className="text-[10px] font-mono text-amber-500 font-bold uppercase tracking-wider block">
                          TELEMETRY ANALYSIS
                        </span>
                        <h4 className="text-sm font-bold text-slate-100">
                          {currentCustomWeapon.name} 성능 지표
                        </h4>
                      </div>
                      <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
                        실시간 부착물 반영
                      </span>
                    </div>

                    {/* Stat Progress Bars */}
                    <div className="space-y-3.5 mt-3.5 text-xs">
                      {/* Damage */}
                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="text-slate-400">단발 피해량 (DAMAGE)</span>
                          <span className="font-mono font-bold text-amber-400">
                            {currentStats?.damage || currentCustomWeapon.damage}
                            {currentStats && currentStats.damage > currentCustomWeapon.damage && (
                              <span className="text-emerald-400 ml-1">
                                (+{currentStats.damage - currentCustomWeapon.damage})
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-400 transition-all duration-200"
                            style={{
                              width: `${Math.min(
                                100,
                                ((currentStats?.damage || currentCustomWeapon.damage) / 280) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* Mag Size */}
                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="text-slate-400">장탄수 (MAG CAPACITY)</span>
                          <span className="font-mono font-bold text-sky-400">
                            {currentStats?.magSize || currentCustomWeapon.magSize}발
                            {currentCustomWeapon.hasChamber && <span className="text-emerald-400"> +1 (약실)</span>}
                          </span>
                        </div>
                        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-sky-400 transition-all duration-200"
                            style={{
                              width: `${Math.min(
                                100,
                                ((currentStats?.magSize || currentCustomWeapon.magSize) / 80) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* Recoil Control */}
                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="text-slate-400">반동 제어 (RECOIL MITIGATION)</span>
                          <span className="font-mono font-bold text-emerald-400">
                            {Math.max(15, Math.min(100, Math.floor(100 - (currentStats?.recoil || 5) * 5)))}점
                          </span>
                        </div>
                        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 transition-all duration-200"
                            style={{
                              width: `${Math.max(
                                15,
                                Math.min(100, 100 - (currentStats?.recoil || 5) * 5)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* Optical Zoom */}
                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="text-slate-400">조준경 배율 (ADS MAGNIFICATION)</span>
                          <span className="font-mono font-bold text-purple-400">
                            {currentStats?.zoomFactor ? `${currentStats.zoomFactor.toFixed(1)}x` : '1.0x'}
                          </span>
                        </div>
                        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-purple-400 transition-all duration-200"
                            style={{
                              width: `${Math.min(
                                100,
                                ((currentStats?.zoomFactor || 1) / 3.0) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* Bullet Velocity */}
                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="text-slate-400">탄속 & 사거리 (VELOCITY)</span>
                          <span className="font-mono font-bold text-slate-300">
                            {currentStats?.bulletSpeed || currentCustomWeapon.bulletSpeed} m/s
                          </span>
                        </div>
                        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-400 transition-all duration-200"
                            style={{
                              width: `${Math.min(
                                100,
                                ((currentStats?.bulletSpeed || currentCustomWeapon.bulletSpeed) / 45) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Special Feature Badges */}
                    <div className="pt-4 border-t border-slate-800/80 flex flex-wrap gap-1.5 mt-4">
                      {currentStats?.hasSilencer && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-sky-950/80 border border-sky-800 text-sky-300 font-semibold flex items-center gap-1">
                          <span>🔇</span>
                          <span>소음 사격 및 총구 화염 은폐</span>
                        </span>
                      )}
                      {currentStats?.hasLaser && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-rose-950/80 border border-rose-800 text-rose-300 font-semibold flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                          <span>AN/PEQ-15 적색 레이저 포인터</span>
                        </span>
                      )}
                      {currentCustomWeapon.hasChamber && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 font-semibold">
                          약실 +1 챔버 탄환
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Reset to Stock Button */}
                  <div className="pt-3 border-t border-slate-800/80 mt-4 flex items-center justify-between">
                    <button
                      onClick={() => applyPreset('default')}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>순정 상태로 초기화</span>
                    </button>
                    <span className="text-[10px] font-mono text-slate-500">
                      ID: {currentCustomWeapon.id.toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: WEAPONS ARMORY (PURCHASE & UPGRADE) */}
          {activeTab === 'weapons' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {weapons.map((w) => {
                const isUnlocked = w.unlocked;
                const canAffordUnlock = player.credits >= w.cost;
                const upgradeCost = w.upgradeLevel * 200 + 100;
                const canAffordUpgrade = player.credits >= upgradeCost;

                return (
                  <div
                    key={w.id}
                    className={`border rounded-2xl p-4 transition-all flex flex-col justify-between ${
                      isUnlocked
                        ? 'bg-[#0f172a]/70 border-slate-800 hover:border-slate-700'
                        : 'bg-[#080d15]/60 border-slate-900 opacity-80'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="text-[10px] font-mono text-amber-500 uppercase tracking-wider font-bold">
                            {w.nameEn}
                          </span>
                          <h4 className="text-base font-bold text-slate-100 flex items-center gap-2 mt-0.5">
                            <span>{w.name}</span>
                            {isUnlocked && (
                              <span className="px-1.5 py-0.2 rounded bg-slate-800 text-amber-400 text-xs font-mono">
                                Lv.{w.upgradeLevel}
                              </span>
                            )}
                          </h4>
                        </div>
                        <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-slate-800/80 text-sky-400 font-bold border border-slate-700">
                          {w.type}
                        </span>
                      </div>

                      <p className="text-xs text-slate-400 mt-2 leading-relaxed">{w.description}</p>

                      {/* Weapon Spec Stats */}
                      <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-800/80 text-[11px] font-mono">
                        <div className="flex justify-between text-slate-400">
                          <span>단발 피해:</span>
                          <span className="text-slate-200 font-bold">{w.damage}</span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>기본 탄창:</span>
                          <span className="text-slate-200 font-bold">{w.magSize}발</span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>발사 주기:</span>
                          <span className="text-slate-200 font-bold">{w.fireRate}ms</span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>재장전:</span>
                          <span className="text-slate-200 font-bold">{(w.reloadTime / 1000).toFixed(1)}s</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80">
                      {isUnlocked ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setSelectedWeaponId(w.id);
                              setActiveTab('gunsmith');
                              sound.playAttachmentEquip();
                            }}
                            className="flex-1 py-2 px-3 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-all flex items-center justify-center gap-1.5 shadow-md cursor-pointer active:scale-95"
                          >
                            <Wrench className="w-3.5 h-3.5" />
                            <span>개조소로 이동</span>
                          </button>
                          <button
                            onClick={() => {
                              if (canAffordUpgrade && w.upgradeLevel < 5) {
                                onUpgradeWeapon(w.id);
                                sound.playPickup('ammo');
                              }
                            }}
                            disabled={!canAffordUpgrade || w.upgradeLevel >= 5}
                            className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                              w.upgradeLevel >= 5
                                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                : canAffordUpgrade
                                ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 shadow-md'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                            }`}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{w.upgradeLevel >= 5 ? '최고 레벨' : `Lv.${w.upgradeLevel + 1} ($${upgradeCost})`}</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            if (canAffordUnlock) {
                              onUnlockWeapon(w.id);
                              sound.playPickup('credit');
                            }
                          }}
                          disabled={!canAffordUnlock}
                          className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                            canAffordUnlock
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-md'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                          }`}
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>총기 해금 (${w.cost} 크레딧)</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: TACTICAL PERKS */}
          {activeTab === 'perks' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {upgrades.map((u) => {
                const canAfford = player.credits >= u.cost;
                const isMax = u.level >= u.maxLevel;

                return (
                  <div
                    key={u.id}
                    className="border border-slate-800 rounded-2xl p-4 bg-[#0f172a]/70 hover:border-slate-700 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <h4 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                          <span>{u.title}</span>
                          <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-amber-400 font-mono">
                            Lv.{u.level}/{u.maxLevel}
                          </span>
                        </h4>
                        <span className="font-mono text-xs font-bold text-amber-400">
                          {isMax ? 'MAX' : `$${u.cost}`}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-2 leading-relaxed">{u.description}</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80">
                      <button
                        onClick={() => {
                          if (canAfford && !isMax) {
                            onApplyPerk(u.id);
                            sound.playPickup('shield');
                          }
                        }}
                        disabled={!canAfford || isMax}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                          isMax
                            ? 'bg-slate-800 text-slate-500 cursor-default'
                            : canAfford
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-md active:scale-95'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                        }`}
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>{isMax ? '최고 레벨 도달' : `특수 퍽 업그레이드 ($${u.cost})`}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
