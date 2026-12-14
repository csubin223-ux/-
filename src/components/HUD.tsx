import React from 'react';
import { Player, Weapon, GameMode } from '../game/types';
import { Shield, Zap, Sparkles, Crosshair, Wrench, Eye, Target } from 'lucide-react';
import { AVAILABLE_ATTACHMENTS } from '../game/weapons';

interface HUDProps {
  player: Player;
  weapons: Weapon[];
  activeWeaponIndex: number;
  isReloading: boolean;
  reloadStartTime: number;
  currentWave: number;
  waveRemaining: number;
  totalWaveEnemies: number;
  mode: GameMode;
  rangeTimeLeft: number;
  overdriveTimer: number;
  onSelectWeapon: (index: number) => void;
  onReload: () => void;
  onDash: () => void;
  onOpenGunsmith?: () => void;
  onToggleAim?: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  player,
  weapons,
  activeWeaponIndex,
  isReloading,
  reloadStartTime,
  currentWave,
  waveRemaining,
  totalWaveEnemies,
  mode,
  rangeTimeLeft,
  overdriveTimer,
  onSelectWeapon,
  onReload,
  onDash,
  onOpenGunsmith,
  onToggleAim,
}) => {
  const activeWeapon = weapons[activeWeaponIndex];

  // Resolve current equipped attachments
  const opticAtt = AVAILABLE_ATTACHMENTS.find((a) => a.id === activeWeapon?.attachments?.optic);
  const muzzleAtt = AVAILABLE_ATTACHMENTS.find((a) => a.id === activeWeapon?.attachments?.muzzle);
  const gripAtt = AVAILABLE_ATTACHMENTS.find((a) => a.id === activeWeapon?.attachments?.underbarrel);
  const magAtt = AVAILABLE_ATTACHMENTS.find((a) => a.id === activeWeapon?.attachments?.magazine);

  // Calculate reload progress
  const now = performance.now();
  const reloadProgress =
    isReloading && activeWeapon
      ? Math.min(100, Math.floor(((now - reloadStartTime) / activeWeapon.reloadTime) * 100))
      : 0;

  const hpRatio = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const shieldRatio = player.maxShield > 0 ? Math.max(0, Math.min(100, (player.shield / player.maxShield) * 100)) : 0;
  const dashReady = player.dashCooldownTimer <= 0 && !player.isDashing;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5 select-none font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Top HUD Bar */}
      <div className="flex items-start justify-between">
        {/* Left: Player Vitality Status */}
        <div className="bg-slate-950/85 backdrop-blur border border-slate-800 rounded-xl p-3 w-56 sm:w-64 space-y-2 pointer-events-auto shadow-lg">
          {/* Health Bar */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-1">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                체력 (HP)
              </span>
              <span className="tabular-nums font-mono text-emerald-400">
                {Math.ceil(player.hp)} / {player.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800">
              <div
                className={`h-full transition-all duration-150 ${
                  hpRatio < 30 ? 'bg-rose-500' : hpRatio < 60 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${hpRatio}%` }}
              />
            </div>
          </div>

          {/* Shield Bar */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-1">
              <span className="flex items-center gap-1.5">
                <Shield className="w-3 h-3 text-sky-400" />
                방어막 (SHIELD)
              </span>
              <span className="tabular-nums font-mono text-sky-400">
                {Math.ceil(player.shield)} / {player.maxShield}
              </span>
            </div>
            <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800">
              <div
                className="h-full bg-sky-400 transition-all duration-150"
                style={{ width: `${shieldRatio}%` }}
              />
            </div>
          </div>

          {/* Dash Ability Indicator */}
          <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[11px]">
            <button
              onClick={onDash}
              className={`flex items-center gap-1 font-semibold transition-colors pointer-events-auto ${
                dashReady ? 'text-amber-400 hover:text-amber-300' : 'text-slate-500'
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>전술 대시 (SPACE)</span>
            </button>
            <span className="font-mono text-slate-400">
              {dashReady ? (
                <span className="text-emerald-400 font-bold">READY</span>
              ) : (
                `${(player.dashCooldownTimer / 1000).toFixed(1)}s`
              )}
            </span>
          </div>
        </div>

        {/* Center: Mission / Wave Objective */}
        <div className="bg-slate-950/85 backdrop-blur border border-slate-800 rounded-xl px-4 py-2.5 text-center shadow-lg">
          {mode === 'SURVIVAL' ? (
            <div>
              <div className="text-[11px] font-semibold text-amber-500 tracking-wider uppercase font-['Chakra_Petch']">
                웨이브 {currentWave} 진행 중
              </div>
              <div className="text-sm sm:text-base font-bold text-slate-100 font-mono tabular-nums">
                남은 적: <span className="text-rose-400">{waveRemaining}</span> / {totalWaveEnemies}
              </div>
            </div>
          ) : (
            <div>
              <div className="text-[11px] font-semibold text-sky-400 tracking-wider uppercase font-['Chakra_Petch']">
                사격장 타임어택
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono text-amber-400 tabular-nums">
                {rangeTimeLeft}초 남음
              </div>
            </div>
          )}

          {/* Overdrive Notification */}
          {overdriveTimer > 0 && (
            <div className="mt-1 flex items-center justify-center gap-1 text-[11px] font-bold text-amber-400 animate-pulse">
              <Sparkles className="w-3 h-3" />
              <span>오버드라이브 활성 ({(overdriveTimer / 1000).toFixed(1)}s)</span>
            </div>
          )}
        </div>

        {/* Right: Score, Kills & Credits */}
        <div className="bg-slate-950/85 backdrop-blur border border-slate-800 rounded-xl p-3 min-w-[130px] sm:min-w-[150px] text-right space-y-1 shadow-lg pointer-events-auto">
          <div className="text-[11px] text-slate-400 font-medium">점수 (SCORE)</div>
          <div className="text-base sm:text-lg font-bold font-mono text-slate-100 tabular-nums">
            {player.score.toLocaleString()}
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/80">
            <span className="text-slate-400">보유 크레딧:</span>
            <span className="font-mono font-bold text-amber-400 tabular-nums">
              ${player.credits.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">격파 수:</span>
            <span className="font-mono text-slate-200 tabular-nums">{player.kills}</span>
          </div>
        </div>
      </div>

      {/* Bottom HUD: Active Weapon, Ammo & Weapon Hotbar */}
      <div className="flex flex-col items-center gap-3">
        {/* Active Weapon Ammo & Status */}
        {activeWeapon && (
          <div className="bg-slate-950/90 backdrop-blur border border-slate-800 rounded-2xl px-5 py-3 flex items-center gap-5 sm:gap-6 shadow-2xl pointer-events-auto">
            {/* Weapon Name & Type */}
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-amber-400 font-semibold uppercase tracking-wider font-['Chakra_Petch']">
                  {activeWeapon.nameEn}
                </div>
                {onOpenGunsmith && (
                  <button
                    onClick={onOpenGunsmith}
                    className="px-2 py-0.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 text-[10px] font-bold flex items-center gap-1 transition-all active:scale-95"
                    title="총기 개조소 열기 (단축키 B)"
                  >
                    <Wrench className="w-3 h-3 text-amber-400" />
                    <span>개조소 [B]</span>
                  </button>
                )}
              </div>

              <div className="text-base sm:text-lg font-bold text-slate-100 flex items-center gap-2 mt-0.5">
                <span>{activeWeapon.name}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">
                  Lv.{activeWeapon.upgradeLevel}
                </span>
              </div>

              {/* Mounted Attachments Badges */}
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                {opticAtt && opticAtt.id !== 'optic_none' && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-purple-950/70 border border-purple-800/80 text-purple-300 font-mono flex items-center gap-1">
                    <span>🔭</span>
                    <span>{opticAtt.name} ({opticAtt.zoomFactor}x)</span>
                  </span>
                )}
                {muzzleAtt && muzzleAtt.id !== 'muzzle_none' && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-sky-950/70 border border-sky-800/80 text-sky-300 font-mono flex items-center gap-1">
                    <span>💥</span>
                    <span>{muzzleAtt.name}</span>
                  </span>
                )}
                {gripAtt && gripAtt.id !== 'grip_none' && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-rose-950/70 border border-rose-800/80 text-rose-300 font-mono flex items-center gap-1">
                    <span>🎯</span>
                    <span>{gripAtt.name}</span>
                  </span>
                )}
                {magAtt && magAtt.id !== 'mag_none' && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-800/80 text-emerald-300 font-mono flex items-center gap-1">
                    <span>🔋</span>
                    <span>{magAtt.name}</span>
                  </span>
                )}
              </div>

              <div className="text-[10px] text-slate-400 font-medium mt-1.5 flex flex-wrap items-center gap-2.5">
                <span>
                  <span className="text-amber-400 font-bold">[L]</span> 키 / 좌클릭 발사
                </span>
                <button
                  onClick={onToggleAim}
                  className={`flex items-center gap-1 transition-colors px-1.5 py-0.5 rounded ${
                    player.isAiming ? 'text-amber-300 bg-amber-950/60 font-bold' : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="조준경 정밀 조준 토글 (우클릭 또는 C / Z)"
                >
                  <Eye className="w-3 h-3 text-amber-400" />
                  <span>
                    <strong className="text-amber-400">[우클릭/C]</strong>{' '}
                    {player.isAiming ? '조준경 조준 중' : '정밀 조준 (ADS)'}
                  </span>
                </button>
                <span>
                  <span className="text-sky-400 font-bold">[F]</span> 손전등 {player.flashlightOn ? 'ON' : 'OFF'}
                </span>
                {activeWeapon.hasChamber && (
                  <span className="text-emerald-400 font-mono text-[10px] bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-800">
                    약실 +1 ({activeWeapon.inChamber ? '장전됨' : '공이'})
                  </span>
                )}
              </div>
            </div>

            {/* Ammo Display */}
            <div className="text-right">
              {isReloading ? (
                <div className="flex items-center gap-2">
                  <div className="text-xs font-semibold text-amber-400 animate-pulse">
                    재장전 중... {reloadProgress}%
                  </div>
                  <div className="w-16 h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all duration-75"
                      style={{ width: `${reloadProgress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-baseline gap-1.5 font-mono">
                  <span
                    className={`text-2xl sm:text-3xl font-bold tabular-nums ${
                      activeWeapon.currentMag === 0
                        ? 'text-rose-500 animate-bounce'
                        : activeWeapon.currentMag <= Math.floor(activeWeapon.magSize * 0.25)
                        ? 'text-amber-400'
                        : 'text-slate-100'
                    }`}
                  >
                    {activeWeapon.currentMag}
                  </span>
                  <span className="text-sm text-slate-500 font-medium">/</span>
                  <span className="text-sm font-semibold text-slate-400 tabular-nums">
                    {activeWeapon.reserveAmmo}
                  </span>
                </div>
              )}

              {/* Reload Button / Prompt */}
              {!isReloading && activeWeapon.currentMag < (activeWeapon.hasChamber ? activeWeapon.magSize + 1 : activeWeapon.magSize) && (
                <button
                  onClick={onReload}
                  className="text-[10px] text-amber-400/80 hover:text-amber-300 font-semibold transition-colors mt-0.5 block ml-auto"
                >
                  [R] 키로 재장전
                </button>
              )}
            </div>
          </div>
        )}

        {/* Weapons Hotbar */}
        <div className="flex items-center gap-1 sm:gap-1.5 bg-slate-950/85 backdrop-blur border border-slate-800/80 rounded-xl p-1.5 pointer-events-auto shadow-lg overflow-x-auto max-w-full">
          {weapons.map((w, idx) => {
            const isActive = idx === activeWeaponIndex;
            return (
              <button
                key={w.id}
                onClick={() => w.unlocked && onSelectWeapon(idx)}
                disabled={!w.unlocked}
                className={`relative px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 whitespace-nowrap ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-md'
                    : w.unlocked
                    ? 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-slate-100'
                    : 'bg-slate-950/50 text-slate-600 border border-dashed border-slate-800 cursor-not-allowed'
                }`}
              >
                <span className={`font-mono text-[10px] ${isActive ? 'text-slate-900' : 'text-slate-500'}`}>
                  {idx === 9 ? '0' : idx === 10 ? '-' : idx === 11 ? '=' : idx + 1}
                </span>
                <span>{w.name.split(' ')[0]}</span>
                {!w.unlocked && <span className="text-[10px] text-amber-500/70 font-mono">${w.cost}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
