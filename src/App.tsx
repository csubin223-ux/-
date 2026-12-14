/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/engine';
import { GameMode, GameStatus, Player, Weapon, UpgradeOption, AttachmentSlot } from './game/types';
import { INITIAL_PLAYER, INITIAL_WEAPONS, UPGRADES, getModifiedWeaponStats } from './game/weapons';
import { sound } from './game/audio';
import { TopNav } from './components/TopNav';
import { HUD } from './components/HUD';
import { TitleScreen } from './components/TitleScreen';
import { ArmoryModal } from './components/ArmoryModal';
import { ControlsGuide } from './components/ControlsGuide';
import { GameOverModal } from './components/GameOverModal';
import { VirtualControls } from './components/VirtualControls';
import { ShoppingBag, ArrowRight } from 'lucide-react';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // States
  const [gameMode, setGameMode] = useState<GameMode>('SURVIVAL');
  const [gameStatus, setGameStatus] = useState<GameStatus>('TITLE');
  const [player, setPlayer] = useState<Player>(INITIAL_PLAYER);
  const [weapons, setWeapons] = useState<Weapon[]>(INITIAL_WEAPONS);
  const [upgrades, setUpgrades] = useState<UpgradeOption[]>(UPGRADES);
  const [activeWeaponIndex, setActiveWeaponIndex] = useState(0);

  const [currentWave, setCurrentWave] = useState(1);
  const [totalWaveEnemies, setTotalWaveEnemies] = useState(12);
  const [waveRemaining, setWaveRemaining] = useState(12);

  const [rangeTimeLeft, setRangeTimeLeft] = useState(60);
  const [isMuted, setIsMuted] = useState<boolean>(sound.getMuted());

  // Modals
  const [isArmoryOpen, setIsArmoryOpen] = useState(false);
  const [isControlsOpen, setIsControlsOpen] = useState(false);
  const [gameOverSummary, setGameOverSummary] = useState<{
    score: number;
    kills: number;
    wave: number;
    accuracy: number;
    headshots: number;
  } | null>(null);

  // Initialize engine
  useEffect(() => {
    if (!canvasRef.current) return;

    const engine = new GameEngine(canvasRef.current, {
      onPlayerChange: (p) => setPlayer({ ...p }),
      onWeaponsChange: (wps, activeIdx) => {
        setWeapons([...wps]);
        setActiveWeaponIndex(activeIdx);
      },
      onStatusChange: (status) => setGameStatus(status),
      onWaveChange: (wave, total, remaining) => {
        setCurrentWave(wave);
        setTotalWaveEnemies(total);
        setWaveRemaining(remaining);
      },
      onRangeTimerChange: (timeLeft) => {
        setRangeTimeLeft(timeLeft);
      },
      onGameOver: (summary) => {
        setGameOverSummary(summary);
      },
      onOpenArmory: () => {
        setIsArmoryOpen(true);
      },
    });

    engine.setWeapons(weapons, activeWeaponIndex);
    engineRef.current = engine;

    // Handle window resize
    const handleResize = () => {
      if (!canvasRef.current || !engineRef.current) return;
      const rect = canvasRef.current.parentElement?.getBoundingClientRect();
      if (rect) {
        engineRef.current.resize(rect.width, rect.height);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    engine.startLoop();

    return () => {
      window.removeEventListener('resize', handleResize);
      engine.stopLoop();
    };
  }, []);

  const handleStartGame = (mode: GameMode) => {
    setGameMode(mode);
    setGameOverSummary(null);
    setIsArmoryOpen(false);

    if (engineRef.current) {
      engineRef.current.setWeapons(weapons, activeWeaponIndex);
      if (mode === 'SURVIVAL') {
        engineRef.current.startSurvival(1);
      } else {
        engineRef.current.startRangeMode();
      }
    }
  };

  const handleRestart = () => {
    handleStartGame(gameMode);
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    sound.setMuted(nextMuted);
  };

  const handleSelectWeapon = (index: number) => {
    if (engineRef.current) {
      engineRef.current.switchWeapon(index);
    }
  };

  const handleReload = () => {
    if (engineRef.current) {
      engineRef.current.reload();
    }
  };

  const handleDash = () => {
    if (engineRef.current) {
      engineRef.current.dash();
    }
  };

  const handleToggleAim = () => {
    if (engineRef.current) {
      engineRef.current.player.isAiming = !engineRef.current.player.isAiming;
      sound.playAdsZoom(!!engineRef.current.player.isAiming);
      setPlayer({ ...engineRef.current.player });
    }
  };

  const handleUnlockWeapon = (weaponId: string) => {
    setWeapons((prev) => {
      const next = prev.map((w) => {
        if (w.id === weaponId && player.credits >= w.cost) {
          player.credits -= w.cost;
          return { ...w, unlocked: true };
        }
        return w;
      });
      if (engineRef.current) {
        engineRef.current.weapons = JSON.parse(JSON.stringify(next));
      }
      return next;
    });
  };

  const handleUpgradeWeapon = (weaponId: string) => {
    setWeapons((prev) => {
      const next = prev.map((w) => {
        const cost = w.upgradeLevel * 200 + 100;
        if (w.id === weaponId && player.credits >= cost && w.upgradeLevel < 5) {
          player.credits -= cost;
          return {
            ...w,
            upgradeLevel: w.upgradeLevel + 1,
            damage: Math.floor(w.damage * 1.2),
            magSize: w.magSize + Math.max(2, Math.floor(w.magSize * 0.2)),
            currentMag: w.magSize + Math.max(2, Math.floor(w.magSize * 0.2)),
            reloadTime: Math.max(600, Math.floor(w.reloadTime * 0.88)),
          };
        }
        return w;
      });
      if (engineRef.current) {
        engineRef.current.weapons = JSON.parse(JSON.stringify(next));
      }
      return next;
    });
  };

  const handleEquipAttachment = (
    weaponId: string,
    slot: AttachmentSlot,
    attachmentId: string,
    cost: number = 0
  ) => {
    if (cost > 0 && player.credits < cost) return;

    if (cost > 0) {
      player.credits -= cost;
    }
    const currentUnlocked = player.unlockedAttachments || [];
    if (!currentUnlocked.includes(attachmentId)) {
      player.unlockedAttachments = [...currentUnlocked, attachmentId];
    }

    setWeapons((prev) => {
      const next = prev.map((w) => {
        if (w.id === weaponId) {
          const updated = {
            ...w,
            attachments: {
              ...(w.attachments || {}),
              [slot]: attachmentId,
            },
          };
          const stats = getModifiedWeaponStats(updated);
          updated.currentMag = Math.min(stats.magSize, updated.currentMag);
          return updated;
        }
        return w;
      });
      if (engineRef.current) {
        engineRef.current.weapons = JSON.parse(JSON.stringify(next));
        engineRef.current.player = { ...player };
      }
      return next;
    });

    setPlayer({ ...player });
  };

  const handleApplyPerk = (upgradeId: string) => {
    setUpgrades((prev) => {
      const next = prev.map((u) => {
        if (u.id === upgradeId && player.credits >= u.cost && u.level < u.maxLevel) {
          player.credits -= u.cost;
          u.apply(player, weapons);
          if (engineRef.current) {
            engineRef.current.player = { ...player };
            engineRef.current.weapons = JSON.parse(JSON.stringify(weapons));
          }
          return { ...u, level: u.level + 1, cost: Math.floor(u.cost * 1.35) };
        }
        return u;
      });
      return next;
    });
  };

  const handleNextWave = () => {
    setIsArmoryOpen(false);
    if (engineRef.current) {
      engineRef.current.nextWave();
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* Top Bar Navigation */}
      <TopNav
        currentMode={gameMode}
        gameStatus={gameStatus}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onSelectMode={(mode) => handleStartGame(mode)}
        onOpenArmory={() => setIsArmoryOpen(true)}
        onOpenControls={() => setIsControlsOpen(true)}
        onRestart={handleRestart}
      />

      {/* Main Game Surface / Viewport */}
      <div className="relative flex-1 w-full h-full overflow-hidden bg-slate-950">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block cursor-crosshair"
        />

        {/* Title Screen Overlay */}
        {gameStatus === 'TITLE' && (
          <TitleScreen
            onStartGame={handleStartGame}
            onOpenArmory={() => setIsArmoryOpen(true)}
            onOpenControls={() => setIsControlsOpen(true)}
          />
        )}

        {/* Combat HUD Overlay */}
        {gameStatus === 'PLAYING' && (
          <>
            <HUD
              player={player}
              weapons={weapons}
              activeWeaponIndex={activeWeaponIndex}
              isReloading={engineRef.current?.isReloading ?? false}
              reloadStartTime={engineRef.current?.reloadStartTime ?? 0}
              currentWave={currentWave}
              waveRemaining={waveRemaining}
              totalWaveEnemies={totalWaveEnemies}
              mode={gameMode}
              rangeTimeLeft={rangeTimeLeft}
              overdriveTimer={engineRef.current?.overdriveTimer ?? 0}
              onSelectWeapon={handleSelectWeapon}
              onReload={handleReload}
              onDash={handleDash}
              onOpenGunsmith={() => setIsArmoryOpen(true)}
              onToggleAim={handleToggleAim}
            />

            {/* Mobile Touch Virtual Controls */}
            <VirtualControls
              onMove={(dx, dy) => {
                if (engineRef.current) {
                  engineRef.current.player.x += dx * engineRef.current.player.speed;
                  engineRef.current.player.y += dy * engineRef.current.player.speed;
                }
              }}
              onDash={handleDash}
              onReload={handleReload}
              onShootStart={() => {
                if (engineRef.current) {
                  engineRef.current.isMouseDown = true;
                }
              }}
              onShootEnd={() => {
                if (engineRef.current) {
                  engineRef.current.isMouseDown = false;
                }
              }}
              onToggleAim={handleToggleAim}
              isAiming={!!player.isAiming}
            />
          </>
        )}

        {/* Wave Clear Respite Banner */}
        {gameStatus === 'WAVE_CLEAR' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 max-w-md w-full text-center shadow-2xl space-y-4">
              <div className="text-xs font-bold text-emerald-400 uppercase tracking-widest font-['Chakra_Petch']">
                WAVE CLEAR!
              </div>
              <h3 className="text-2xl font-bold text-slate-100">
                웨이브 {currentWave} 완벽 소탕!
              </h3>
              <p className="text-xs sm:text-sm text-slate-400">
                보너스 크레딧이 지급되었습니다! 다음 웨이브 진입 시 모든 총기의 장탄수와 예비 탄약이 100% 가득 재장전되며 실드가 완전히 복구됩니다.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  onClick={handleNextWave}
                  className="flex-1 py-3 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 shadow-lg"
                >
                  <span>다음 웨이브 시작</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsArmoryOpen(true)}
                  className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl text-sm transition-colors border border-slate-700 flex items-center justify-center gap-2"
                >
                  <ShoppingBag className="w-4 h-4 text-amber-400" />
                  <span>무기고 방문</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over / Victory Modal */}
        {(gameStatus === 'GAME_OVER' || gameStatus === 'VICTORY') && gameOverSummary && (
          <GameOverModal
            isOpen={true}
            isVictory={gameStatus === 'VICTORY'}
            mode={gameMode}
            summary={gameOverSummary}
            onRestart={handleRestart}
            onOpenArmory={() => setIsArmoryOpen(true)}
          />
        )}

        {/* Armory & Upgrade Modal */}
        <ArmoryModal
          isOpen={isArmoryOpen}
          player={player}
          weapons={weapons}
          upgrades={upgrades}
          onClose={() => setIsArmoryOpen(false)}
          onUnlockWeapon={handleUnlockWeapon}
          onUpgradeWeapon={handleUpgradeWeapon}
          onEquipAttachment={handleEquipAttachment}
          onApplyPerk={handleApplyPerk}
          onNextWave={handleNextWave}
          isWaveClear={gameStatus === 'WAVE_CLEAR'}
        />

        {/* Controls Guide Modal */}
        <ControlsGuide
          isOpen={isControlsOpen}
          onClose={() => setIsControlsOpen(false)}
        />
      </div>
    </div>
  );
}
