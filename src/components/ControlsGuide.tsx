import React from 'react';
import { X, Keyboard, MousePointer, Shield, Zap } from 'lucide-react';

interface ControlsGuideProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ControlsGuide: React.FC<ControlsGuideProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 select-none">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl font-['Plus_Jakarta_Sans',sans-serif]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
          <div className="flex items-center gap-2">
            <Keyboard className="w-5 h-5 text-amber-400" />
            <h3 className="text-lg font-bold text-slate-100">전술 조작법 안내</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-100 p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
            <span className="text-slate-300 font-medium">전후좌우 이동</span>
            <div className="flex items-center gap-1">
              <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-mono text-amber-400 font-bold">
                W
              </kbd>
              <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-mono text-amber-400 font-bold">
                A
              </kbd>
              <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-mono text-amber-400 font-bold">
                S
              </kbd>
              <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-mono text-amber-400 font-bold">
                D
              </kbd>
              <span className="text-xs text-slate-500 ml-1">또는 방향키</span>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
            <div>
              <span className="text-slate-300 font-medium block">총 발사 (연사)</span>
              <span className="text-[11px] text-slate-500">누르고 있으면 지속 발사</span>
            </div>
            <div className="flex items-center gap-1.5">
              <kbd className="px-2.5 py-1 bg-amber-500/20 border border-amber-500/50 rounded text-xs font-mono text-amber-400 font-bold">
                L 키
              </kbd>
              <span className="text-xs text-slate-500">또는</span>
              <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-mono text-slate-300 font-bold">
                마우스 좌클릭
              </kbd>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
            <span className="text-slate-300 font-medium">탄약 재장전</span>
            <kbd className="px-2.5 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-mono text-amber-400 font-bold">
              R
            </kbd>
          </div>

          <div className="flex items-center justify-between p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
            <div>
              <span className="text-slate-300 font-medium block">정밀 조준 (ADS) & 조준경 배율 확대</span>
              <span className="text-[11px] text-slate-500">조준경 시야 확대, 탄퍼짐 대폭 감소, 전술 피크</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="px-2 py-1 bg-amber-500/20 border border-amber-500/50 rounded text-xs font-mono text-amber-400 font-bold">
                마우스 우클릭
              </kbd>
              <span className="text-xs text-slate-500">또는</span>
              <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-mono text-amber-400 font-bold">
                C / Z
              </kbd>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
            <div>
              <span className="text-slate-300 font-medium block">전술 구르기 / 대시 (무적 회피)</span>
              <span className="text-[11px] text-slate-500">총알을 피하며 고속 돌파합니다</span>
            </div>
            <kbd className="px-2.5 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-mono text-amber-400 font-bold">
              SPACE
            </kbd>
          </div>

          <div className="flex items-center justify-between p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
            <div>
              <span className="text-slate-300 font-medium block">전술 손전등 (플래시) ON / OFF</span>
              <span className="text-[11px] text-slate-500">어둠 속을 밝히며 전방 시야를 확보합니다</span>
            </div>
            <kbd className="px-2.5 py-1 bg-sky-500/20 border border-sky-500/50 rounded text-xs font-mono text-sky-400 font-bold">
              F 키
            </kbd>
          </div>

          <div className="flex items-center justify-between p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
            <span className="text-slate-300 font-medium">무기 교체</span>
            <div className="flex items-center gap-1">
              <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-mono text-amber-400 font-bold">
                1
              </kbd>
              <span className="text-xs text-slate-500">~</span>
              <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-mono text-amber-400 font-bold">
                0, -, =
              </kbd>
              <span className="text-xs text-slate-500 ml-1">/ Q, E / 마우스 휠</span>
            </div>
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-6 w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs transition-colors"
        >
          확인 완료
        </button>
      </div>
    </div>
  );
};
