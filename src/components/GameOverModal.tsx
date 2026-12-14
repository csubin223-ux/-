import React from 'react';
import { GameMode } from '../game/types';
import { RotateCcw, ShoppingBag, Award, Target, Skull, Flame } from 'lucide-react';

interface GameOverModalProps {
  isOpen: boolean;
  isVictory: boolean;
  mode: GameMode;
  summary: {
    score: number;
    kills: number;
    wave: number;
    accuracy: number;
    headshots: number;
  };
  onRestart: () => void;
  onOpenArmory: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  isOpen,
  isVictory,
  mode,
  summary,
  onRestart,
  onOpenArmory,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 select-none">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl text-center font-['Plus_Jakarta_Sans',sans-serif]">
        {/* Title */}
        <div className="text-xs font-semibold text-amber-500 uppercase tracking-widest font-['Chakra_Petch'] mb-1">
          {isVictory ? 'MISSION COMPLETED' : 'TACTICAL DEFEAT'}
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold text-slate-100 mb-2">
          {isVictory ? '작전 성공!' : '작전 실패 (전사)'}
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mb-6">
          {mode === 'SURVIVAL'
            ? `웨이브 ${summary.wave}까지 생존하며 용맹하게 전투를 치렀습니다.`
            : '사격장 타임어택 훈련이 종료되었습니다. 최종 점수와 명중률을 확인하세요.'}
        </p>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-left">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              <span>최종 점수</span>
            </div>
            <div className="text-xl font-bold font-mono text-slate-100 tabular-nums">
              {summary.score.toLocaleString()}
            </div>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-left">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
              <Target className="w-3.5 h-3.5 text-sky-400" />
              <span>명중률</span>
            </div>
            <div className="text-xl font-bold font-mono text-sky-400 tabular-nums">
              {summary.accuracy}%
            </div>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-left">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
              <Skull className="w-3.5 h-3.5 text-rose-400" />
              <span>격파/타격 수</span>
            </div>
            <div className="text-xl font-bold font-mono text-slate-100 tabular-nums">
              {summary.kills}
            </div>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-left">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <span>헤드샷/정밀타격</span>
            </div>
            <div className="text-xl font-bold font-mono text-amber-400 tabular-nums">
              {summary.headshots}
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={onRestart}
            className="flex-1 py-3 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 shadow-lg"
          >
            <RotateCcw className="w-4 h-4" />
            <span>다시 도전하기</span>
          </button>

          <button
            onClick={onOpenArmory}
            className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl text-sm transition-colors border border-slate-700 flex items-center justify-center gap-2"
          >
            <ShoppingBag className="w-4 h-4 text-amber-400" />
            <span>무기고 방문</span>
          </button>
        </div>
      </div>
    </div>
  );
};
