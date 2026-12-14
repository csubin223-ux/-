import React from 'react';
import { GameMode } from '../game/types';
import { Crosshair, Shield, Play, Target, ShoppingBag, HelpCircle } from 'lucide-react';

interface TitleScreenProps {
  onStartGame: (mode: GameMode) => void;
  onOpenArmory: () => void;
  onOpenControls: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartGame,
  onOpenArmory,
  onOpenControls,
}) => {
  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden select-none font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Background with Generated Cover Art and measured contrast scrim */}
      <div className="absolute inset-0 z-0">
        <img
          src="/src/assets/images/gun_arena_cover_1790574285944.jpg"
          alt="Tactical Arena Backdrop"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-35 filter brightness-75 contrast-125"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-slate-950/60" />
      </div>

      {/* Main Hero Card */}
      <div className="relative z-10 max-w-2xl w-full mx-4 p-6 sm:p-8 bg-slate-900/90 border border-slate-800 rounded-3xl shadow-2xl backdrop-blur-md text-center">
        {/* Emblem Badge */}
        <div className="flex justify-center mb-4">
          <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-amber-500/80 shadow-lg shadow-amber-500/20">
            <img
              src="/src/assets/images/tactical_soldier_badge_1790574298131.jpg"
              alt="Special Ops Insignia"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Clean Editorial Title */}
        <div className="text-xs font-bold text-amber-400 tracking-widest uppercase font-['Chakra_Petch'] mb-1">
          2D TOP-DOWN TACTICAL ACTION SHOOTER
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-100 tracking-tight mb-3">
          택티컬 스트라이크: 건 아레나
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto mb-8">
          유튜브 & 엔트리 명작 &lt;IN THE DARK&gt; 스타일 전술 특수부대 슈터!
          실제 <span className="text-amber-400 font-semibold">특수작전 오퍼레이터</span>(보행 모션, 방탄복, FAST 헬멧, 실감나는 양손 총기 파지 및 반동)와 
          <span className="text-sky-400 font-semibold"> 5개 섹터 군사 기지 맵</span>(에어락, 군수 탄약고, 지휘 통제소, 탄도학 랩, 원자로) 완벽 구현!
          <br className="hidden sm:inline" />
          <span className="text-amber-300 font-semibold">[L] 키</span> / 좌클릭 발사, <span className="text-sky-300 font-semibold">[F] 키</span> 손전등 조작.
        </p>

        {/* Primary Game Mode Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <button
            onClick={() => onStartGame('SURVIVAL')}
            className="group relative p-5 bg-gradient-to-br from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-2xl text-left transition-all shadow-lg hover:shadow-amber-500/20 hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold tracking-wider uppercase font-['Chakra_Petch'] text-slate-950">
                MODE 01
              </span>
              <Play className="w-5 h-5 fill-slate-950" />
            </div>
            <div className="text-lg font-bold text-slate-950 mb-1">웨이브 서바이벌</div>
            <div className="text-xs text-slate-900 font-medium">
              사이보그 군단과 타이탄 보스를 처치하고 크레딧을 벌어 무기를 업그레이드하세요.
            </div>
          </button>

          <button
            onClick={() => onStartGame('RANGE')}
            className="group relative p-5 bg-slate-800/80 hover:bg-slate-800 border border-slate-700 hover:border-sky-500 text-slate-100 rounded-2xl text-left transition-all shadow-lg hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold tracking-wider uppercase font-['Chakra_Petch'] text-sky-400">
                MODE 02
              </span>
              <Target className="w-5 h-5 text-sky-400" />
            </div>
            <div className="text-lg font-bold text-slate-100 mb-1">사격장 타임어택</div>
            <div className="text-xs text-slate-400">
              60초 동안 출현하는 과녁 표적을 헤드샷 및 불스아이로 명중시켜 최고 기록에 도전하세요.
            </div>
          </button>
        </div>

        {/* Secondary Sub Actions */}
        <div className="flex items-center justify-center gap-4 pt-2 border-t border-slate-800 text-xs">
          <button
            onClick={onOpenArmory}
            className="text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1.5 py-1"
          >
            <ShoppingBag className="w-4 h-4 text-amber-400" />
            <span>무기고 & 연구소</span>
          </button>
          <span className="text-slate-700">·</span>
          <button
            onClick={onOpenControls}
            className="text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1.5 py-1"
          >
            <HelpCircle className="w-4 h-4 text-sky-400" />
            <span>조작법 가이드</span>
          </button>
        </div>
      </div>
    </div>
  );
};
