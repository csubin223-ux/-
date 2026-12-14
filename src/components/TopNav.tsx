import React from 'react';
import { Volume2, VolumeX, Crosshair, Shield, RotateCcw } from 'lucide-react';
import { GameMode, GameStatus } from '../game/types';
import { sound } from '../game/audio';

interface TopNavProps {
  currentMode: GameMode;
  gameStatus: GameStatus;
  isMuted: boolean;
  onToggleMute: () => void;
  onSelectMode: (mode: GameMode) => void;
  onOpenArmory: () => void;
  onOpenControls: () => void;
  onRestart: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  currentMode,
  gameStatus,
  isMuted,
  onToggleMute,
  onSelectMode,
  onOpenArmory,
  onOpenControls,
  onRestart,
}) => {
  return (
    <header className="h-14 border-b border-slate-800 bg-slate-950/90 backdrop-blur px-4 sm:px-6 flex items-center justify-between z-30 select-none">
      {/* Zone 1: Single text element wordmark */}
      <div className="flex items-center gap-2">
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onRestart();
          }}
          className="text-base sm:text-lg font-bold tracking-wider text-slate-100 font-['Chakra_Petch'] hover:text-amber-400 transition-colors uppercase whitespace-nowrap"
        >
          TACTICAL STRIKE
        </a>
      </div>

      {/* Zone 2: Navigation & Mode Selection */}
      <nav className="hidden md:flex items-center gap-6 text-xs sm:text-sm font-medium">
        <button
          onClick={() => onSelectMode('SURVIVAL')}
          className={`transition-colors whitespace-nowrap ${
            currentMode === 'SURVIVAL' && gameStatus !== 'TITLE'
              ? 'text-amber-400 font-semibold border-b-2 border-amber-400 pb-0.5'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          웨이브 서바이벌
        </button>

        <button
          onClick={() => onSelectMode('RANGE')}
          className={`transition-colors whitespace-nowrap ${
            currentMode === 'RANGE' && gameStatus !== 'TITLE'
              ? 'text-amber-400 font-semibold border-b-2 border-amber-400 pb-0.5'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          사격장 타임어택
        </button>

        <button
          onClick={onOpenArmory}
          className="text-amber-400 hover:text-amber-300 font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5"
        >
          <span>무기 개조 & 무기고 [B]</span>
        </button>

        <button
          onClick={onOpenControls}
          className="text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap"
        >
          조작법 가이드
        </button>
      </nav>

      {/* Zone 3: Primary Actions */}
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          onClick={onToggleMute}
          title={isMuted ? '음소거 해제' : '음소거'}
          className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors"
        >
          {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
        </button>

        <button
          onClick={onRestart}
          className="px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors border border-slate-700 flex items-center gap-1.5 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>재시작</span>
        </button>
      </div>
    </header>
  );
};
