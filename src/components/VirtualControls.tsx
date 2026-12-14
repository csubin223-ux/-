import React, { useRef, useState, useEffect } from 'react';
import { RotateCw, Zap, Crosshair, Eye } from 'lucide-react';

interface VirtualControlsProps {
  onMove: (dx: number, dy: number) => void;
  onDash: () => void;
  onReload: () => void;
  onShootStart: () => void;
  onShootEnd: () => void;
  onToggleAim?: () => void;
  isAiming?: boolean;
}

export const VirtualControls: React.FC<VirtualControlsProps> = ({
  onMove,
  onDash,
  onReload,
  onShootStart,
  onShootEnd,
  onToggleAim,
  isAiming = false,
}) => {
  const [isTouch, setIsTouch] = useState(false);
  const joystickRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const centerPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  if (!isTouch) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!joystickRef.current || !knobRef.current) return;
    const rect = joystickRef.current.getBoundingClientRect();
    centerPos.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    isDragging.current = true;
    handleTouchMove(e);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging.current || !knobRef.current) return;
    const touch = e.touches[0];
    const dx = touch.clientX - centerPos.current.x;
    const dy = touch.clientY - centerPos.current.y;
    const dist = Math.hypot(dx, dy);
    const maxRadius = 40;

    let moveX = dx;
    let moveY = dy;
    if (dist > maxRadius) {
      moveX = (dx / dist) * maxRadius;
      moveY = (dy / dist) * maxRadius;
    }

    knobRef.current.style.transform = `translate(${moveX}px, ${moveY}px)`;
    onMove(moveX / maxRadius, moveY / maxRadius);
  };

  const handleTouchEnd = () => {
    isDragging.current = false;
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)';
    }
    onMove(0, 0);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden flex flex-col justify-end p-4 select-none">
      <div className="flex items-end justify-between w-full pointer-events-none">
        {/* Left: Virtual Joystick for Movement */}
        <div
          ref={joystickRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="pointer-events-auto w-28 h-28 rounded-full bg-slate-900/70 border-2 border-slate-700/80 flex items-center justify-center backdrop-blur-sm touch-none"
        >
          <div
            ref={knobRef}
            className="w-12 h-12 rounded-full bg-amber-500/90 shadow-md transition-transform duration-75 pointer-events-none"
          />
        </div>

        {/* Right: Action Buttons (Fire, Dash, Reload) */}
        <div className="pointer-events-auto flex flex-col items-end gap-3 touch-none">
          <div className="flex items-center gap-2">
            {onToggleAim && (
              <button
                onClick={onToggleAim}
                className={`w-12 h-12 rounded-full border flex flex-col items-center justify-center shadow-lg active:scale-95 transition-colors ${
                  isAiming
                    ? 'bg-amber-500 border-amber-300 text-slate-950 font-bold'
                    : 'bg-slate-800/80 border-slate-700 text-amber-400'
                }`}
                title="정밀 조준 (ADS Zoom)"
              >
                <Eye className="w-4 h-4" />
                <span className="text-[8px] font-bold">ADS</span>
              </button>
            )}
            <button
              onClick={onReload}
              className="w-12 h-12 rounded-full bg-slate-800/80 border border-slate-700 text-amber-400 flex items-center justify-center shadow-lg active:scale-95"
            >
              <RotateCw className="w-5 h-5" />
            </button>
            <button
              onClick={onDash}
              className="w-12 h-12 rounded-full bg-sky-600/80 border border-sky-500 text-white flex items-center justify-center shadow-lg active:scale-95"
            >
              <Zap className="w-5 h-5" />
            </button>
          </div>

          <button
            onTouchStart={onShootStart}
            onTouchEnd={onShootEnd}
            className="w-20 h-20 rounded-full bg-rose-600/90 border-2 border-rose-400 text-white flex flex-col items-center justify-center shadow-xl active:scale-95"
          >
            <Crosshair className="w-8 h-8" />
            <span className="text-[10px] font-bold mt-0.5">사격</span>
          </button>
        </div>
      </div>
    </div>
  );
};
