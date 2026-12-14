import {
  Bullet,
  DamageNumber,
  Enemy,
  GameMode,
  GameStatus,
  Obstacle,
  Particle,
  Pickup,
  Player,
  ShellCasing,
  Target,
  Weapon,
  AttachmentSlot,
} from './types';
import { sound } from './audio';
import { getModifiedWeaponStats } from './weapons';

export interface GameEngineCallbacks {
  onPlayerChange: (player: Player) => void;
  onWeaponsChange: (weapons: Weapon[], activeIndex: number) => void;
  onStatusChange: (status: GameStatus) => void;
  onWaveChange: (wave: number, totalInWave: number, remainingInWave: number) => void;
  onRangeTimerChange: (timeLeft: number, score: number, accuracy: number) => void;
  onGameOver: (summary: { score: number; kills: number; wave: number; accuracy: number; headshots: number }) => void;
  onOpenArmory?: () => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameEngineCallbacks;

  // Game state
  public mode: GameMode = 'SURVIVAL';
  public status: GameStatus = 'TITLE';

  // Entities
  public player: Player;
  public weapons: Weapon[] = [];
  public activeWeaponIndex: number = 0;
  public bullets: Bullet[] = [];
  public enemies: Enemy[] = [];
  public targets: Target[] = [];
  public particles: Particle[] = [];
  public casings: ShellCasing[] = [];
  public pickups: Pickup[] = [];
  public damageNumbers: DamageNumber[] = [];
  public decals: { x: number; y: number; radius: number; color: string; alpha: number }[] = [];

  // Arena parameters (MMTO Base Infiltration Area)
  public arenaWidth = 2800;
  public arenaHeight = 2800;
  public obstacles: Obstacle[] = [];

  // Wave system
  public currentWave = 1;
  public waveEnemiesToSpawn = 0;
  public waveEnemiesAlive = 0;
  public spawnTimer = 0;
  public waveClearTimer = 0;
  public totalWaveEnemies = 0;

  // Range mode system
  public rangeTimeLeft = 60;
  public rangeTotalShots = 0;
  public rangeHits = 0;
  public rangeTargetSpawnTimer = 0;

  // Controls & Input
  private keys: { [key: string]: boolean } = {};
  public mouseX = 0;
  public mouseY = 0;
  public isMouseDown = false;
  public isKeyLShooting = false;
  private lastShootTime = 0;
  public isReloading = false;
  public reloadStartTime = 0;

  // Camera & Screen Shake
  public cameraX = 0;
  public cameraY = 0;
  public currentZoom = 1.0;
  public screenShake = 0;
  private screenShakeDecay = 0.9;

  // Overdrive buff
  public overdriveTimer = 0;

  // Tactical Lighting & Shadow Mask (IN THE DARK)
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  public muzzleFlashTimer = 0;
  public isRightMouseDown = false;
  public isTacticalReload = false;

  // Performance loop
  private animFrameId: number | null = null;
  private lastTime = 0;
  private idCounter = 1;

  constructor(canvas: HTMLCanvasElement, callbacks: GameEngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Cannot get 2d context');
    this.ctx = context;
    this.callbacks = callbacks;

    // Initialize tactical lighting mask canvas
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = canvas.width || 800;
    this.lightCanvas.height = canvas.height || 600;
    const lCtx = this.lightCanvas.getContext('2d');
    if (!lCtx) throw new Error('Cannot get light 2d context');
    this.lightCtx = lCtx;

    this.player = {
      x: 450,
      y: 450,
      radius: 20,
      hp: 100,
      maxHp: 100,
      shield: 50,
      maxShield: 50,
      shieldRegenTimer: 0,
      speed: 4.8,
      angle: 0,
      isDashing: false,
      dashTimer: 0,
      dashCooldown: 1200,
      dashCooldownTimer: 0,
      dashVx: 0,
      dashVy: 0,
      credits: 300,
      score: 0,
      kills: 0,
      headshots: 0,
      combo: 0,
      comboTimer: 0,
      isAiming: false,
      flashlightOn: true,
      recoilBloom: 0,
      walkCycle: 0,
      recoilKick: 0,
      isWalking: false,
    };

    this.initObstacles();
    this.setupListeners();
  }

  private initObstacles() {
    this.obstacles = [
      // Outer Perimeter Blast Walls
      { id: 1, x: 0, y: 0, w: 2800, h: 60, type: 'wall' },
      { id: 2, x: 0, y: 2740, w: 2800, h: 60, type: 'wall' },
      { id: 3, x: 0, y: 0, w: 60, h: 2800, type: 'wall' },
      { id: 4, x: 2740, y: 0, w: 60, h: 2800, type: 'wall' },

      // Horizontal Partition Wall 1 (Between Sector 1 & Sector 4): Doorway at 450~610
      { id: 10, x: 60, y: 1000, w: 390, h: 50, type: 'wall' },
      { id: 11, x: 610, y: 1000, w: 390, h: 50, type: 'wall' },

      // Vertical Partition Wall 1 (Between Sector 1 & Sector 2): Doorway at 420~580
      { id: 12, x: 1000, y: 60, w: 50, h: 360, type: 'wall' },
      { id: 13, x: 1000, y: 580, w: 50, h: 470, type: 'wall' },

      // Horizontal Partition Wall 2 (Between Sector 2 & Center/Sector 5): Doorway at 1800~1980
      { id: 14, x: 1050, y: 1000, w: 750, h: 50, type: 'wall' },
      { id: 15, x: 1980, y: 1000, w: 760, h: 50, type: 'wall' },

      // Vertical Partition Wall 2 (Between Sector 4 & Sector 5): Doorway at 2150~2330
      { id: 16, x: 1000, y: 1850, w: 50, h: 300, type: 'wall' },
      { id: 17, x: 1000, y: 2330, w: 50, h: 410, type: 'wall' },

      // Horizontal Partition Wall 3 (Between Center & Sector 5): Doorway at 1800~1980
      { id: 18, x: 1050, y: 1850, w: 750, h: 50, type: 'wall' },
      { id: 19, x: 1980, y: 1850, w: 760, h: 50, type: 'wall' },

      // Central Security Checkpoint & Command Hub (Sector 3)
      { id: 20, x: 1180, y: 1180, w: 70, h: 70, type: 'pillar' },
      { id: 21, x: 1650, y: 1180, w: 70, h: 70, type: 'pillar' },
      { id: 22, x: 1180, y: 1650, w: 70, h: 70, type: 'pillar' },
      { id: 23, x: 1650, y: 1650, w: 70, h: 70, type: 'pillar' },
      { id: 24, x: 1360, y: 1180, w: 180, h: 35, type: 'sandbag' },
      { id: 25, x: 1360, y: 1680, w: 180, h: 35, type: 'sandbag' },
      { id: 26, x: 1340, y: 1380, w: 100, h: 45, type: 'server' },
      { id: 27, x: 1460, y: 1380, w: 100, h: 45, type: 'server' },

      // Sector 2 (Logistics Bay & Munitions Warehouse): Shipping Containers
      { id: 30, x: 1250, y: 200, w: 220, h: 90, type: 'container', color: '#1E3A8A' },
      { id: 31, x: 1650, y: 200, w: 220, h: 90, type: 'container', color: '#14532D' },
      { id: 32, x: 1450, y: 550, w: 220, h: 90, type: 'container', color: '#7F1D1D' },
      { id: 33, x: 2300, y: 350, w: 90, h: 220, type: 'container', color: '#334155' },

      // Sector 2: Red Explosive Barrels
      { id: 40, x: 1950, y: 200, w: 42, h: 42, type: 'barrel', hp: 35, maxHp: 35, isDestructible: true },
      { id: 41, x: 2000, y: 200, w: 42, h: 42, type: 'barrel', hp: 35, maxHp: 35, isDestructible: true },
      { id: 42, x: 1720, y: 680, w: 42, h: 42, type: 'barrel', hp: 35, maxHp: 35, isDestructible: true },
      { id: 43, x: 2480, y: 200, w: 42, h: 42, type: 'barrel', hp: 35, maxHp: 35, isDestructible: true },
      { id: 44, x: 2480, y: 250, w: 42, h: 42, type: 'barrel', hp: 35, maxHp: 35, isDestructible: true },

      // Sector 2: Supply Military Crates
      { id: 50, x: 2150, y: 200, w: 64, h: 64, type: 'crate', hp: 50, maxHp: 50, isDestructible: true },
      { id: 51, x: 2550, y: 450, w: 64, h: 64, type: 'crate', hp: 50, maxHp: 50, isDestructible: true },
      { id: 52, x: 1250, y: 720, w: 64, h: 64, type: 'crate', hp: 50, maxHp: 50, isDestructible: true },

      // Sector 1: Infiltration Airlock Booths & Crates
      { id: 60, x: 300, y: 220, w: 120, h: 50, type: 'wall' },
      { id: 61, x: 650, y: 220, w: 120, h: 50, type: 'wall' },
      { id: 62, x: 220, y: 650, w: 64, h: 64, type: 'crate', hp: 50, maxHp: 50, isDestructible: true },
      { id: 63, x: 290, y: 650, w: 64, h: 64, type: 'crate', hp: 50, maxHp: 50, isDestructible: true },
      { id: 64, x: 750, y: 650, w: 42, h: 42, type: 'barrel', hp: 35, maxHp: 35, isDestructible: true },

      // Sector 4: Weapons Lab & Ballistic Vault
      { id: 70, x: 250, y: 1300, w: 160, h: 45, type: 'wall' },
      { id: 71, x: 250, y: 1600, w: 160, h: 45, type: 'wall' },
      { id: 72, x: 550, y: 1450, w: 70, h: 70, type: 'pillar' },
      { id: 73, x: 550, y: 1900, w: 140, h: 35, type: 'sandbag' },
      { id: 74, x: 350, y: 2200, w: 64, h: 64, type: 'crate', hp: 50, maxHp: 50, isDestructible: true },
      { id: 75, x: 430, y: 2200, w: 64, h: 64, type: 'crate', hp: 50, maxHp: 50, isDestructible: true },
      { id: 76, x: 750, y: 2350, w: 42, h: 42, type: 'barrel', hp: 35, maxHp: 35, isDestructible: true },
      { id: 77, x: 800, y: 2350, w: 42, h: 42, type: 'barrel', hp: 35, maxHp: 35, isDestructible: true },

      // Sector 5: Heavy Mech Bay & Apex Arena
      { id: 80, x: 1350, y: 2100, w: 80, h: 80, type: 'pillar' },
      { id: 81, x: 2250, y: 2100, w: 80, h: 80, type: 'pillar' },
      { id: 82, x: 1800, y: 2400, w: 180, h: 45, type: 'wall' },
      { id: 83, x: 2400, y: 2300, w: 42, h: 42, type: 'barrel', hp: 35, maxHp: 35, isDestructible: true },
      { id: 84, x: 2450, y: 2300, w: 42, h: 42, type: 'barrel', hp: 35, maxHp: 35, isDestructible: true },
      { id: 85, x: 2500, y: 2300, w: 42, h: 42, type: 'barrel', hp: 35, maxHp: 35, isDestructible: true },
      { id: 86, x: 1450, y: 2450, w: 64, h: 64, type: 'crate', hp: 50, maxHp: 50, isDestructible: true },
      { id: 87, x: 1530, y: 2450, w: 64, h: 64, type: 'crate', hp: 50, maxHp: 50, isDestructible: true },
    ];
  }

  public setWeapons(weapons: Weapon[], activeIndex = 0) {
    this.weapons = JSON.parse(JSON.stringify(weapons));
    this.activeWeaponIndex = activeIndex;
  }

  public getActiveWeapon(): Weapon | undefined {
    return this.weapons[this.activeWeaponIndex];
  }

  public startSurvival(startWave = 1) {
    this.mode = 'SURVIVAL';
    this.status = 'PLAYING';
    this.currentWave = startWave;
    this.arenaWidth = 2800;
    this.arenaHeight = 2800;

    // Reset player position & status in Sector 1 (Infiltration Airlock)
    this.player.x = 450;
    this.player.y = 450;
    this.player.walkCycle = 0;
    this.player.recoilKick = 0;
    this.player.isWalking = false;
    this.player.hp = this.player.maxHp;
    this.player.shield = this.player.maxShield;
    this.player.dashCooldownTimer = 0;
    this.player.isDashing = false;
    this.player.combo = 0;
    this.player.comboTimer = 0;

    this.mouseX = this.canvas.width > 0 ? this.canvas.width / 2 : 600;
    this.mouseY = this.canvas.height > 0 ? this.canvas.height / 2 : 400;

    this.bullets = [];
    this.enemies = [];
    this.pickups = [];
    this.particles = [];
    this.casings = [];
    this.damageNumbers = [];
    this.decals = [];

    // Refill and chamber all weapons 100% full
    this.weapons.forEach((w) => {
      w.currentMag = w.hasChamber ? w.magSize + 1 : w.magSize;
      w.inChamber = !!w.hasChamber;
      w.reserveAmmo = w.maxReserve;
    });

    this.initWave(this.currentWave);
    this.callbacks.onStatusChange(this.status);
    this.callbacks.onPlayerChange({ ...this.player });
    this.callbacks.onWeaponsChange(this.weapons, this.activeWeaponIndex);

    sound.playWaveAlert();
  }

  public startRangeMode() {
    this.mode = 'RANGE';
    this.status = 'PLAYING';
    this.arenaWidth = 1600;
    this.arenaHeight = 900;
    this.player.x = 800;
    this.player.y = 780;
    this.player.hp = 100;
    this.player.shield = 50;
    this.player.score = 0;
    this.rangeTimeLeft = 60;
    this.rangeTotalShots = 0;
    this.rangeHits = 0;
    this.rangeTargetSpawnTimer = 0;

    this.mouseX = this.canvas.width > 0 ? this.canvas.width / 2 : 400;
    this.mouseY = this.canvas.height > 0 ? this.canvas.height / 3 : 250;

    this.bullets = [];
    this.enemies = [];
    this.targets = [];
    this.pickups = [];
    this.particles = [];
    this.casings = [];
    this.damageNumbers = [];

    // Refill all weapons 100% full with chamber
    this.weapons.forEach((w) => {
      w.currentMag = w.hasChamber ? w.magSize + 1 : w.magSize;
      w.inChamber = !!w.hasChamber;
      w.reserveAmmo = w.maxReserve;
    });

    this.callbacks.onStatusChange(this.status);
    this.callbacks.onPlayerChange({ ...this.player });
    this.callbacks.onWeaponsChange(this.weapons, this.activeWeaponIndex);
    sound.playReload();
  }

  private initWave(wave: number) {
    this.totalWaveEnemies = 12 + wave * 6;
    if (wave % 5 === 0) {
      // Boss wave bonus
      this.totalWaveEnemies += 8;
    }
    this.waveEnemiesToSpawn = this.totalWaveEnemies;
    this.waveEnemiesAlive = 0;
    this.spawnTimer = 0;
    this.callbacks.onWaveChange(wave, this.totalWaveEnemies, this.waveEnemiesToSpawn + this.waveEnemiesAlive);
  }

  public switchWeapon(index: number) {
    if (index >= 0 && index < this.weapons.length && this.weapons[index].unlocked) {
      this.activeWeaponIndex = index;
      this.isReloading = false;
      this.callbacks.onWeaponsChange(this.weapons, this.activeWeaponIndex);
      sound.playReload();
    }
  }

  public nextWeapon() {
    let nextIdx = (this.activeWeaponIndex + 1) % this.weapons.length;
    while (!this.weapons[nextIdx].unlocked && nextIdx !== this.activeWeaponIndex) {
      nextIdx = (nextIdx + 1) % this.weapons.length;
    }
    this.switchWeapon(nextIdx);
  }

  public prevWeapon() {
    let prevIdx = (this.activeWeaponIndex - 1 + this.weapons.length) % this.weapons.length;
    while (!this.weapons[prevIdx].unlocked && prevIdx !== this.activeWeaponIndex) {
      prevIdx = (prevIdx - 1 + this.weapons.length) % this.weapons.length;
    }
    this.switchWeapon(prevIdx);
  }

  public reload() {
    const weapon = this.getActiveWeapon();
    if (!weapon || this.isReloading) return;
    const stats = getModifiedWeaponStats(weapon);
    const maxCapacity = weapon.hasChamber ? stats.magSize + 1 : stats.magSize;
    if (weapon.currentMag >= maxCapacity) return;
    if (weapon.reserveAmmo <= 0) {
      sound.playDryFire();
      return;
    }

    this.isReloading = true;
    this.reloadStartTime = performance.now();

    // Chamber check: tactical reload if 1 round is still chambered in weapon
    this.isTacticalReload = !!(weapon.hasChamber && weapon.currentMag > 0);
    if (this.isTacticalReload) {
      sound.playTacticalReload();
    } else {
      sound.playReload();
    }
  }

  public dash() {
    if (this.player.isDashing || this.player.dashCooldownTimer > 0) return;

    let dx = 0;
    let dy = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) dy -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) dy += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;

    if (dx === 0 && dy === 0) {
      // Dash towards mouse direction
      dx = Math.cos(this.player.angle);
      dy = Math.sin(this.player.angle);
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    this.player.isDashing = true;
    this.player.dashTimer = 220; // 220ms duration
    this.player.dashCooldownTimer = this.player.dashCooldown;
    const dashSpeed = 16.5;
    this.player.dashVx = dx * dashSpeed;
    this.player.dashVy = dy * dashSpeed;

    sound.playDash();
    this.triggerScreenShake(3);

    // Particle ghost burst
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: this.player.x + (Math.random() - 0.5) * 15,
        y: this.player.y + (Math.random() - 0.5) * 15,
        vx: -dx * 2 + (Math.random() - 0.5) * 2,
        vy: -dy * 2 + (Math.random() - 0.5) * 2,
        radius: 6,
        color: '#38BDF8',
        alpha: 0.8,
        life: 0,
        maxLife: 20,
      });
    }
  }

  public triggerScreenShake(amount: number) {
    this.screenShake = Math.min(25, this.screenShake + amount);
  }

  private shoot() {
    const weapon = this.getActiveWeapon();
    if (!weapon || this.isReloading) return;

    const now = performance.now();
    const effectiveFireRate = this.overdriveTimer > 0 ? weapon.fireRate * 0.45 : weapon.fireRate;
    if (now - this.lastShootTime < effectiveFireRate) return;

    if (weapon.currentMag <= 0) {
      this.reload();
      return;
    }

    this.lastShootTime = now;

    // Deduct ammo unless Overdrive is active
    if (this.overdriveTimer <= 0) {
      weapon.currentMag--;
      if (weapon.hasChamber) {
        weapon.inChamber = weapon.currentMag > 0;
      }
    }

    if (this.mode === 'RANGE') {
      this.rangeTotalShots += weapon.bulletCount;
    }

    const stats = getModifiedWeaponStats(weapon);

    // Play gun audio & casing (softer tactical pop if silenced)
    sound.playShoot(weapon.type, !!stats.hasSilencer);
    if (Math.random() > 0.4) {
      setTimeout(() => sound.playCasing(), 150 + Math.random() * 80);
    }

    // Flash room with bright muzzle flash (suppressed to 0 if silencer equipped)
    this.muzzleFlashTimer = stats.hasSilencer ? 0 : 4;

    // Recoil kick & dynamic bloom
    const isADS = !!this.player.isAiming;
    const recoilVal = stats.recoil * (isADS ? 0.45 : 1.0);
    this.player.recoilBloom = Math.min(0.22, (this.player.recoilBloom || 0) + recoilVal * 0.0035);

    let kickAmount = recoilVal * 0.6;
    if (weapon.type === 'sniper' || weapon.type === 'plasma') kickAmount = 14;
    else if (weapon.type === 'doubleshotgun') kickAmount = 13;
    else if (weapon.type === 'shotgun') kickAmount = 8;
    else if (weapon.type === 'grenade') kickAmount = 10;
    else if (weapon.type === 'revolver') kickAmount = 7;
    else if (weapon.type === 'minigun') kickAmount = 2.2;

    this.triggerScreenShake(isADS ? kickAmount * 0.4 : kickAmount * 0.8);

    // Eject shell casing
    const casingAngle = this.player.angle + Math.PI / 2 + (Math.random() - 0.5) * 0.4;
    const casingSpeed = 3 + Math.random() * 3;
    this.casings.push({
      x: this.player.x + Math.cos(this.player.angle) * 15,
      y: this.player.y + Math.sin(this.player.angle) * 15,
      vx: Math.cos(casingAngle) * casingSpeed,
      vy: Math.sin(casingAngle) * casingSpeed,
      angle: Math.random() * Math.PI * 2,
      vAngle: (Math.random() - 0.5) * 0.3,
      color: '#F59E0B',
      life: 0,
      maxLife: 180,
    });

    // Muzzle flash particle
    for (let i = 0; i < (stats.hasSilencer ? 2 : 6); i++) {
      const pAngle = this.player.angle + (Math.random() - 0.5) * 0.4;
      const pSpeed = 6 + Math.random() * 8;
      this.particles.push({
        x: this.player.x + Math.cos(this.player.angle) * (this.player.radius + 15),
        y: this.player.y + Math.sin(this.player.angle) * (this.player.radius + 15),
        vx: Math.cos(pAngle) * pSpeed,
        vy: Math.sin(pAngle) * pSpeed,
        radius: 3 + Math.random() * 3,
        color: weapon.bulletColor,
        alpha: 0.9,
        life: 0,
        maxLife: 10 + Math.random() * 6,
        drag: 0.85,
      });
    }

    // Effective spread taking into account ADS, attachments, and recoil bloom
    const currentSpread = isADS ? stats.spread * 0.35 : stats.spread + (this.player.recoilBloom || 0);

    // Spawn bullets
    for (let i = 0; i < weapon.bulletCount; i++) {
      let spreadOffset = (Math.random() - 0.5) * currentSpread;
      if (weapon.bulletCount > 1) {
        // Uniform fan for shotgun
        const step = currentSpread / (weapon.bulletCount - 1);
        spreadOffset = -currentSpread / 2 + step * i + (Math.random() - 0.5) * 0.04;
      }

      const bulletAngle = this.player.angle + spreadOffset;
      const speed = stats.bulletSpeed * (0.95 + Math.random() * 0.1);

      this.bullets.push({
        id: this.idCounter++,
        x: this.player.x + Math.cos(this.player.angle) * (this.player.radius + 12),
        y: this.player.y + Math.sin(this.player.angle) * (this.player.radius + 12),
        vx: Math.cos(bulletAngle) * speed,
        vy: Math.sin(bulletAngle) * speed,
        radius: weapon.bulletRadius,
        color: weapon.bulletColor,
        damage: stats.damage,
        pierce: weapon.pierce,
        knockback: weapon.knockback,
        isPlayer: true,
        distanceTraveled: 0,
        maxDistance: weapon.type === 'shotgun' ? 620 : 1600,
        isExplosive: weapon.type === 'grenade',
        explosionRadius: weapon.explosionRadius,
      });
    }

    this.callbacks.onWeaponsChange(this.weapons, this.activeWeaponIndex);

    // Auto reload on zero ammo
    if (weapon.currentMag === 0) {
      this.reload();
    }
  }

  private touchDx = 0;
  private touchDy = 0;

  public setTouchMove(dx: number, dy: number) {
    this.touchDx = dx;
    this.touchDy = dy;
    if (Math.hypot(dx, dy) > 0.1) {
      this.player.angle = Math.atan2(dy, dx);
    }
  }

  private setupListeners() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;

      if (e.code === 'KeyF') {
        this.player.flashlightOn = !this.player.flashlightOn;
        sound.playFlashlight();
        this.callbacks.onPlayerChange({ ...this.player });
      }
      if (e.code === 'KeyL' || e.key === 'l' || e.key === 'L') {
        if (this.status === 'PLAYING') {
          this.isKeyLShooting = true;
          this.shoot();
        }
      }
      if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R') {
        this.reload();
      }
      if (e.code === 'Space') {
        e.preventDefault();
        this.dash();
      }
      if (e.code === 'KeyQ' || e.key === 'q' || e.key === 'Q') {
        this.prevWeapon();
      }
      if (e.code === 'KeyE' || e.key === 'e' || e.key === 'E') {
        this.nextWeapon();
      }
      if (e.code === 'KeyC' || e.code === 'KeyZ' || e.key === 'c' || e.key === 'C') {
        this.player.isAiming = !this.player.isAiming;
        sound.playAdsZoom(!!this.player.isAiming);
        this.callbacks.onPlayerChange({ ...this.player });
      }
      if (e.code === 'KeyB' || e.key === 'b' || e.key === 'B') {
        this.callbacks.onOpenArmory?.();
      }
      if (e.key >= '1' && e.key <= '9') {
        const num = parseInt(e.key, 10) - 1;
        this.switchWeapon(num);
      }
      if (e.key === '0') {
        this.switchWeapon(9);
      }
      if (e.key === '-' || e.key === '_') {
        this.switchWeapon(10);
      }
      if (e.key === '=' || e.key === '+') {
        this.switchWeapon(11);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      if (e.code === 'KeyL' || e.key === 'l' || e.key === 'L') {
        this.isKeyLShooting = false;
      }
    });

    const handlePointerMove = (clientX: number, clientY: number) => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        this.mouseX = (clientX - rect.left) * scaleX;
        this.mouseY = (clientY - rect.top) * scaleY;
      }
    };

    window.addEventListener('mousemove', (e) => {
      handlePointerMove(e.clientX, e.clientY);
    });

    window.addEventListener('pointermove', (e) => {
      handlePointerMove(e.clientX, e.clientY);
    });

    const handlePointerDown = (e: MouseEvent | PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, input, header, [role="button"], .pointer-events-auto')) {
        return;
      }
      if (this.status !== 'PLAYING') return;

      if (e.button === 0) {
        this.isMouseDown = true;
        handlePointerMove(e.clientX, e.clientY);
        this.shoot();
      } else if (e.button === 2) {
        e.preventDefault();
        this.isRightMouseDown = true;
        this.player.isAiming = true;
        sound.playAdsZoom(true);
        this.callbacks.onPlayerChange({ ...this.player });
      }
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('pointerdown', handlePointerDown);

    const handlePointerUp = (e: MouseEvent | PointerEvent) => {
      if (e.button === 0) {
        this.isMouseDown = false;
      } else if (e.button === 2) {
        if (this.player.isAiming) {
          this.player.isAiming = false;
          this.isRightMouseDown = false;
          sound.playAdsZoom(false);
          this.callbacks.onPlayerChange({ ...this.player });
        }
      }
    };

    window.addEventListener('mouseup', handlePointerUp);
    window.addEventListener('pointerup', handlePointerUp);

    window.addEventListener('contextmenu', (e) => {
      if (this.status === 'PLAYING') {
        const target = e.target as HTMLElement | null;
        if (!target?.closest('input, textarea')) {
          e.preventDefault();
        }
      }
    });

    // Mobile / Touch direct touch on canvas
    this.canvas.addEventListener('touchstart', (e) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        handlePointerMove(touch.clientX, touch.clientY);
        this.isMouseDown = true;
        this.shoot();
      }
    }, { passive: true });

    this.canvas.addEventListener('touchmove', (e) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        handlePointerMove(touch.clientX, touch.clientY);
      }
    }, { passive: true });

    this.canvas.addEventListener('touchend', () => {
      this.isMouseDown = false;
    }, { passive: true });

    window.addEventListener('wheel', (e) => {
      if (this.status === 'PLAYING') {
        if (e.deltaY > 0) {
          this.nextWeapon();
        } else if (e.deltaY < 0) {
          this.prevWeapon();
        }
      }
    });
  }

  public update(dt: number) {
    if (this.status !== 'PLAYING') return;

    // Time scaling (normalize to ~60fps step, dt in ms)
    const factor = Math.min(2.5, dt / 16.666);

    // Update Player movement
    this.updatePlayer(factor, dt);

    // Weapon Reload logic
    this.updateReload(dt);

    // Update Bullets
    this.updateBullets(factor);

    // Mode-specific updates
    if (this.mode === 'SURVIVAL') {
      this.updateSurvivalWave(factor, dt);
      this.updateEnemies(factor, dt);
    } else {
      this.updateRangeMode(factor, dt);
    }

    // Update Particles, Casings, Damage texts, Pickups
    this.updateFX(factor, dt);

    // Screen shake decay
    if (this.screenShake > 0.05) {
      this.screenShake *= Math.pow(this.screenShakeDecay, factor);
    } else {
      this.screenShake = 0;
    }

    // Muzzle flash decay (IN THE DARK lighting)
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= factor;
      if (this.muzzleFlashTimer < 0) this.muzzleFlashTimer = 0;
    }

    // Dynamic recoil bloom recovery
    if (this.player.recoilBloom && this.player.recoilBloom > 0) {
      this.player.recoilBloom = Math.max(0, this.player.recoilBloom - 0.006 * factor);
    }

    // Dynamic recoil kick recovery (gun and arms return smoothly to rest)
    if (this.player.recoilKick && this.player.recoilKick > 0.05) {
      this.player.recoilKick *= Math.pow(0.76, factor);
    } else {
      this.player.recoilKick = 0;
    }

    // Continuous fire if mouse held down or L key held down
    if (this.isMouseDown || this.isKeyLShooting) {
      this.shoot();
    }
  }

  private updatePlayer(factor: number, dt: number) {
    // Aiming calculation: Always aim towards mouse / crosshair with zoom awareness
    if (Math.hypot(this.touchDx, this.touchDy) > 0.1 && !this.isMouseDown && !this.isKeyLShooting) {
      // If using touch joystick and not shooting, face moving direction
      this.player.angle = Math.atan2(this.touchDy, this.touchDx);
    } else {
      const centerX = this.canvas.width / 2;
      const centerY = this.canvas.height / 2;
      const worldMouseX = this.cameraX + centerX + (this.mouseX - centerX) / this.currentZoom;
      const worldMouseY = this.cameraY + centerY + (this.mouseY - centerY) / this.currentZoom;
      const dist = Math.hypot(worldMouseX - this.player.x, worldMouseY - this.player.y);
      if (dist > 2) {
        this.player.angle = Math.atan2(worldMouseY - this.player.y, worldMouseX - this.player.x);
      }
    }

    // Dash timer with obstacle collision check
    if (this.player.isDashing) {
      this.player.dashTimer -= dt;
      const dashStepX = this.player.dashVx * factor;
      const dashStepY = this.player.dashVy * factor;

      if (!this.checkObstacleCollision(this.player.x + dashStepX, this.player.y, this.player.radius)) {
        this.player.x += dashStepX;
      }
      if (!this.checkObstacleCollision(this.player.x, this.player.y + dashStepY, this.player.radius)) {
        this.player.y += dashStepY;
      }
      this.pushOutOfObstacles(this.player);

      // Dash ghost particle
      if (Math.random() > 0.3) {
        this.particles.push({
          x: this.player.x,
          y: this.player.y,
          vx: 0,
          vy: 0,
          radius: this.player.radius,
          color: '#38BDF8',
          alpha: 0.4,
          life: 0,
          maxLife: 12,
        });
      }

      if (this.player.dashTimer <= 0) {
        this.player.isDashing = false;
      }
    } else {
      // Normal movement with keyboard
      let dx = 0;
      let dy = 0;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) dy -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) dy += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;

      // Touch joystick movement
      if (Math.hypot(this.touchDx, this.touchDy) > 0.1) {
        dx = this.touchDx;
        dy = this.touchDy;
      }

      if (dx !== 0 || dy !== 0) {
        this.player.isWalking = true;
        this.player.walkCycle = (this.player.walkCycle || 0) + 0.18 * factor;

        // Occasional tactical footstep dust puff
        if (Math.random() < 0.14) {
          this.particles.push({
            x: this.player.x + (Math.random() - 0.5) * 10,
            y: this.player.y + (Math.random() - 0.5) * 10,
            vx: -dx * 0.4 + (Math.random() - 0.5) * 0.4,
            vy: -dy * 0.4 + (Math.random() - 0.5) * 0.4,
            radius: 1.5 + Math.random() * 1.5,
            color: '#475569',
            alpha: 0.35,
            life: 0,
            maxLife: 14,
          });
        }

        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;

        const nextX = this.player.x + dx * this.player.speed * factor;
        const nextY = this.player.y + dy * this.player.speed * factor;

        // Check obstacle collision
        if (!this.checkObstacleCollision(nextX, this.player.y, this.player.radius)) {
          this.player.x = nextX;
        }
        if (!this.checkObstacleCollision(this.player.x, nextY, this.player.radius)) {
          this.player.y = nextY;
        }
        this.pushOutOfObstacles(this.player);
      } else {
        this.player.isWalking = false;
        // Settle walking cycle
        if (this.player.walkCycle && this.player.walkCycle % (Math.PI * 2) > 0.1) {
          this.player.walkCycle += 0.08 * factor;
        }
      }
    }

    // Arena boundary clamp
    this.player.x = Math.max(this.player.radius + 10, Math.min(this.arenaWidth - this.player.radius - 10, this.player.x));
    this.player.y = Math.max(this.player.radius + 10, Math.min(this.arenaHeight - this.player.radius - 10, this.player.y));

    // Dash cooldown
    if (this.player.dashCooldownTimer > 0) {
      this.player.dashCooldownTimer -= dt;
    }

    // Shield auto regen after 4s of not taking damage
    this.player.shieldRegenTimer += dt;
    if (this.player.shieldRegenTimer > 4000 && this.player.shield < this.player.maxShield) {
      this.player.shield = Math.min(this.player.maxShield, this.player.shield + 0.15 * factor);
    }

    // Combo timer
    if (this.player.combo > 0) {
      this.player.comboTimer -= dt;
      if (this.player.comboTimer <= 0) {
        this.player.combo = 0;
      }
    }

    // Overdrive timer
    if (this.overdriveTimer > 0) {
      this.overdriveTimer -= dt;
    }

    // Update zoom smoothly based on optic attachment and aiming
    const currentWeapon = this.getActiveWeapon();
    const stats = currentWeapon ? getModifiedWeaponStats(currentWeapon) : null;
    const targetZoom = this.player.isAiming && stats ? (stats.zoomFactor || 1.25) : 1.0;
    this.currentZoom += (targetZoom - this.currentZoom) * 0.16 * factor;

    // Tactical aim peek: when aiming, camera pans slightly towards the target direction
    const peekX = this.player.isAiming ? Math.cos(this.player.angle) * 110 : 0;
    const peekY = this.player.isAiming ? Math.sin(this.player.angle) * 110 : 0;

    // Update camera to center on player smoothly
    const targetCamX = this.player.x - this.canvas.width / 2 + peekX;
    const targetCamY = this.player.y - this.canvas.height / 2 + peekY;
    this.cameraX += (targetCamX - this.cameraX) * 0.12 * factor;
    this.cameraY += (targetCamY - this.cameraY) * 0.12 * factor;

    // Clamp camera within arena
    this.cameraX = Math.max(0, Math.min(this.arenaWidth - this.canvas.width, this.cameraX));
    this.cameraY = Math.max(0, Math.min(this.arenaHeight - this.canvas.height, this.cameraY));
  }

  private updateReload(dt: number) {
    const weapon = this.getActiveWeapon();
    if (!weapon || !this.isReloading) return;

    const stats = getModifiedWeaponStats(weapon);
    const now = performance.now();
    if (now - this.reloadStartTime >= stats.reloadTime) {
      const needed = stats.magSize - weapon.currentMag;
      const transfer = Math.min(needed, weapon.reserveAmmo);
      weapon.currentMag += transfer;
      weapon.reserveAmmo -= transfer;
      this.isReloading = false;
      this.callbacks.onWeaponsChange(this.weapons, this.activeWeaponIndex);
    }
  }

  private checkObstacleCollision(x: number, y: number, radius: number): boolean {
    if (this.mode === 'RANGE') return false;
    for (const obs of this.obstacles) {
      // Find closest point in rectangle to circle
      const closestX = Math.max(obs.x, Math.min(x, obs.x + obs.w));
      const closestY = Math.max(obs.y, Math.min(y, obs.y + obs.h));
      const dist = Math.hypot(x - closestX, y - closestY);
      if (dist < radius) {
        return true;
      }
    }
    return false;
  }

  public pushOutOfObstacles(entity: { x: number; y: number; radius: number }) {
    if (this.mode === 'RANGE') return;
    for (const obs of this.obstacles) {
      const closestX = Math.max(obs.x, Math.min(entity.x, obs.x + obs.w));
      const closestY = Math.max(obs.y, Math.min(entity.y, obs.y + obs.h));
      const dist = Math.hypot(entity.x - closestX, entity.y - closestY);
      if (dist < entity.radius) {
        if (dist > 0.001) {
          const nx = (entity.x - closestX) / dist;
          const ny = (entity.y - closestY) / dist;
          const push = entity.radius - dist + 0.5;
          entity.x += nx * push;
          entity.y += ny * push;
        } else {
          // Inside rectangle
          const distLeft = entity.x - obs.x;
          const distRight = (obs.x + obs.w) - entity.x;
          const distTop = entity.y - obs.y;
          const distBottom = (obs.y + obs.h) - entity.y;
          const minDist = Math.min(distLeft, distRight, distTop, distBottom);
          if (minDist === distLeft) entity.x = obs.x - entity.radius - 0.5;
          else if (minDist === distRight) entity.x = obs.x + obs.w + entity.radius + 0.5;
          else if (minDist === distTop) entity.y = obs.y - entity.radius - 0.5;
          else entity.y = obs.y + obs.h + entity.radius + 0.5;
        }
      }
    }
  }

  private updateBullets(factor: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const prevX = b.x;
      const prevY = b.y;

      b.x += b.vx * factor;
      b.y += b.vy * factor;
      b.distanceTraveled += Math.hypot(b.vx * factor, b.vy * factor);

      // Check max distance or arena bounds
      if (
        b.distanceTraveled >= b.maxDistance ||
        b.x < 0 ||
        b.x > this.arenaWidth ||
        b.y < 0 ||
        b.y > this.arenaHeight
      ) {
        this.bulletExplodeOrFizzle(b);
        this.bullets.splice(i, 1);
        continue;
      }

      // Check obstacle hit
      if (this.checkObstacleCollision(b.x, b.y, b.radius)) {
        this.bulletExplodeOrFizzle(b);
        this.bullets.splice(i, 1);
        continue;
      }

      // Enemy hit check for player bullets
      if (b.isPlayer && this.mode === 'SURVIVAL') {
        let hitSomething = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const enemy = this.enemies[j];
          const dist = Math.hypot(b.x - enemy.x, b.y - enemy.y);
          if (dist < b.radius + enemy.radius) {
            hitSomething = true;
            b.pierce--;

            // Headshot / Critical chance based on shot distance and accuracy
            const isCrit = Math.random() < 0.22;
            const finalDamage = isCrit ? Math.floor(b.damage * 1.8) : b.damage;

            // Apply damage
            this.damageEnemy(enemy, finalDamage, b.vx, b.vy, b.knockback, isCrit);

            if (b.isExplosive) {
              this.createExplosion(b.x, b.y, b.explosionRadius || 80, b.damage);
              b.pierce = 0;
            }

            if (b.pierce <= 0) break;
          }
        }
        if (b.pierce <= 0) {
          this.bullets.splice(i, 1);
          continue;
        }
      }

      // Target hit check for Range Mode
      if (b.isPlayer && this.mode === 'RANGE') {
        for (let j = this.targets.length - 1; j >= 0; j--) {
          const target = this.targets[j];
          if (target.isHit) continue;
          const dist = Math.hypot(b.x - target.x, b.y - target.y);
          if (dist < b.radius + target.radius) {
            // Hit target!
            target.isHit = true;
            this.rangeHits++;
            let hitScore = target.points;
            let isCrit = false;

            if (dist < target.radius * 0.35) {
              // Bullseye
              hitScore = Math.floor(target.points * 2.0);
              target.hitZone = 'bullseye';
              isCrit = true;
              this.player.headshots++;
            } else if (dist < target.radius * 0.7) {
              hitScore = Math.floor(target.points * 1.3);
              target.hitZone = 'inner';
            } else {
              target.hitZone = 'outer';
            }

            this.player.score += hitScore;
            sound.playHit(isCrit);

            this.damageNumbers.push({
              id: this.idCounter++,
              x: target.x,
              y: target.y - 20,
              text: `+${hitScore}`,
              color: isCrit ? '#F59E0B' : '#38BDF8',
              alpha: 1.0,
              isCrit,
              timer: 0,
            });

            // Target particle sparks
            for (let k = 0; k < 12; k++) {
              this.particles.push({
                x: target.x,
                y: target.y,
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8,
                radius: 3,
                color: '#F59E0B',
                alpha: 1.0,
                life: 0,
                maxLife: 20,
              });
            }

            b.pierce--;
            if (b.pierce <= 0) break;
          }
        }
        if (b.pierce <= 0) {
          this.bullets.splice(i, 1);
          continue;
        }
      }

      // Player hit check for Enemy bullets
      if (!b.isPlayer && this.mode === 'SURVIVAL') {
        const dist = Math.hypot(b.x - this.player.x, b.y - this.player.y);
        if (dist < b.radius + this.player.radius) {
          if (!this.player.isDashing) {
            this.damagePlayer(b.damage);
            this.triggerScreenShake(8);
          }
          this.bullets.splice(i, 1);
          continue;
        }
      }
    }
  }

  private bulletExplodeOrFizzle(b: Bullet) {
    if (b.isExplosive) {
      this.createExplosion(b.x, b.y, b.explosionRadius || 85, b.damage);
    } else {
      // Wall sparks
      for (let k = 0; k < 5; k++) {
        this.particles.push({
          x: b.x,
          y: b.y,
          vx: (Math.random() - 0.5) * 4,
          vy: (Math.random() - 0.5) * 4,
          radius: 2,
          color: '#FCD34D',
          alpha: 0.9,
          life: 0,
          maxLife: 10,
        });
      }
    }
  }

  private createExplosion(x: number, y: number, radius: number, damage: number) {
    sound.playExplosion();
    this.triggerScreenShake(14);

    // Decal crater
    this.decals.push({
      x,
      y,
      radius: radius * 0.8,
      color: '#1E293B',
      alpha: 0.6,
    });
    if (this.decals.length > 50) this.decals.shift();

    // Damage enemies in radius
    for (const enemy of this.enemies) {
      const dist = Math.hypot(x - enemy.x, y - enemy.y);
      if (dist < radius + enemy.radius) {
        const falloff = 1 - dist / (radius + enemy.radius);
        const splashDamage = Math.floor(damage * falloff);
        const angle = Math.atan2(enemy.y - y, enemy.x - x);
        const vx = Math.cos(angle);
        const vy = Math.sin(angle);
        this.damageEnemy(enemy, splashDamage, vx, vy, 18, true);
      }
    }

    // Explosion visual particles
    for (let i = 0; i < 28; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 9;
      const colors = ['#EF4444', '#F97316', '#FBBF24', '#64748B'];
      const color = colors[Math.floor(Math.random() * colors.length)];
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 4 + Math.random() * 6,
        color,
        alpha: 1.0,
        life: 0,
        maxLife: 25 + Math.random() * 15,
        drag: 0.92,
      });
    }
  }

  private damageEnemy(enemy: Enemy, damage: number, vx: number, vy: number, knockback: number, isCrit: boolean) {
    sound.playHit(isCrit);

    enemy.hp -= damage;
    const kx = vx * knockback;
    const ky = vy * knockback;
    if (!this.checkObstacleCollision(enemy.x + kx, enemy.y, enemy.radius)) {
      enemy.x += kx;
    }
    if (!this.checkObstacleCollision(enemy.x, enemy.y + ky, enemy.radius)) {
      enemy.y += ky;
    }
    this.pushOutOfObstacles(enemy);

    // Floating damage text
    this.damageNumbers.push({
      id: this.idCounter++,
      x: enemy.x + (Math.random() - 0.5) * 15,
      y: enemy.y - 15,
      text: `${damage}${isCrit ? '!' : ''}`,
      color: isCrit ? '#F59E0B' : '#EF4444',
      alpha: 1.0,
      isCrit,
      timer: 0,
    });

    // Enemy blood / oil sparks
    for (let k = 0; k < 6; k++) {
      this.particles.push({
        x: enemy.x,
        y: enemy.y,
        vx: vx * 2 + (Math.random() - 0.5) * 4,
        vy: vy * 2 + (Math.random() - 0.5) * 4,
        radius: 2.5,
        color: enemy.color,
        alpha: 0.9,
        life: 0,
        maxLife: 15,
      });
    }

    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
    }
  }

  private killEnemy(enemy: Enemy) {
    this.player.kills++;
    this.player.score += enemy.scoreValue * (1 + this.player.combo * 0.1);
    this.player.credits += enemy.creditValue;
    this.player.combo++;
    this.player.comboTimer = 3500; // 3.5s combo chain window

    // Splatter decal
    this.decals.push({
      x: enemy.x,
      y: enemy.y,
      radius: enemy.radius * 1.2,
      color: '#450A0A',
      alpha: 0.5,
    });
    if (this.decals.length > 50) this.decals.shift();

    // Chance to drop pickup
    const dropRoll = Math.random();
    if (dropRoll < 0.35) {
      const types: ('health' | 'ammo' | 'shield' | 'overdrive' | 'credit')[] = ['ammo', 'ammo', 'health', 'credit'];
      if (dropRoll < 0.05) types.push('overdrive');
      if (dropRoll < 0.12) types.push('shield');

      const pickupType = types[Math.floor(Math.random() * types.length)];
      this.pickups.push({
        id: this.idCounter++,
        x: enemy.x,
        y: enemy.y,
        type: pickupType,
        value: pickupType === 'credit' ? 30 : 25,
        radius: 12,
        timer: 15000, // 15s life
      });
    }

    // Death explosion particles
    for (let i = 0; i < 14; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 5;
      this.particles.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 3 + Math.random() * 4,
        color: enemy.color,
        alpha: 1.0,
        life: 0,
        maxLife: 25,
        drag: 0.9,
      });
    }

    const idx = this.enemies.indexOf(enemy);
    if (idx !== -1) {
      this.enemies.splice(idx, 1);
    }

    this.waveEnemiesAlive = this.enemies.length;
    this.callbacks.onPlayerChange({ ...this.player });
    this.callbacks.onWaveChange(this.currentWave, this.totalWaveEnemies, this.waveEnemiesToSpawn + this.waveEnemiesAlive);
  }

  public damagePlayer(damage: number) {
    if (this.player.isDashing) return;

    sound.playPlayerHurt();
    this.player.shieldRegenTimer = 0; // Reset regen timer

    // First absorb with shield
    if (this.player.shield > 0) {
      if (this.player.shield >= damage) {
        this.player.shield -= damage;
        damage = 0;
      } else {
        damage -= this.player.shield;
        this.player.shield = 0;
      }
    }

    if (damage > 0) {
      this.player.hp -= damage;
    }

    // Red screen flash
    this.damageNumbers.push({
      id: this.idCounter++,
      x: this.player.x,
      y: this.player.y - 25,
      text: `-${damage}`,
      color: '#EF4444',
      alpha: 1.0,
      isCrit: true,
      timer: 0,
    });

    this.callbacks.onPlayerChange({ ...this.player });

    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.handleGameOver();
    }
  }

  private handleGameOver() {
    this.status = 'GAME_OVER';
    this.isMouseDown = false;
    this.isKeyLShooting = false;
    this.callbacks.onStatusChange(this.status);
    const accuracy = this.rangeTotalShots > 0 ? Math.round((this.rangeHits / this.rangeTotalShots) * 100) : 100;
    this.callbacks.onGameOver({
      score: this.player.score,
      kills: this.player.kills,
      wave: this.currentWave,
      accuracy,
      headshots: this.player.headshots,
    });
  }

  private updateSurvivalWave(factor: number, dt: number) {
    // Spawning enemies
    if (this.waveEnemiesToSpawn > 0) {
      this.spawnTimer += dt;
      const spawnInterval = Math.max(350, 1200 - this.currentWave * 70);
      if (this.spawnTimer >= spawnInterval) {
        this.spawnTimer = 0;
        this.spawnEnemy();
        this.waveEnemiesToSpawn--;
      }
    }

    // Check wave complete
    if (this.waveEnemiesToSpawn === 0 && this.enemies.length === 0) {
      this.waveClearTimer += dt;
      if (this.status === 'PLAYING') {
        this.status = 'WAVE_CLEAR';
        this.player.score += this.currentWave * 250;
        this.player.credits += this.currentWave * 100;

        // Reset and replenish magazine and reserve ammo to 100% full for ALL weapons!
        this.weapons.forEach((w) => {
          w.currentMag = w.hasChamber ? w.magSize + 1 : w.magSize;
          w.inChamber = !!w.hasChamber;
          w.reserveAmmo = w.maxReserve;
        });
        this.isReloading = false;

        // Tactical wave recovery: replenish shield to 100% and restore health
        this.player.shield = this.player.maxShield;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.floor(this.player.maxHp * 0.5));

        // Floating notification
        this.damageNumbers.push({
          id: this.idCounter++,
          x: this.player.x,
          y: this.player.y - 45,
          text: '웨이브 클리어! 모든 총기 장탄수/예비탄 100% 재보급 완료!',
          color: '#10B981',
          alpha: 1.0,
          isCrit: true,
          timer: 0,
        });

        this.callbacks.onWeaponsChange(this.weapons, this.activeWeaponIndex);
        this.callbacks.onStatusChange(this.status);
        this.callbacks.onPlayerChange({ ...this.player });
        sound.playWaveAlert();
      }
    }
  }

  public nextWave() {
    this.currentWave++;
    this.status = 'PLAYING';
    this.waveClearTimer = 0;

    // Reset and replenish magazine and reserve ammo to 100% full for ALL weapons!
    this.weapons.forEach((w) => {
      w.currentMag = w.hasChamber ? w.magSize + 1 : w.magSize;
      w.inChamber = !!w.hasChamber;
      w.reserveAmmo = w.maxReserve;
    });
    this.isReloading = false;

    // Tactical wave recovery: replenish shield to 100% and restore 50% health
    this.player.shield = this.player.maxShield;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.floor(this.player.maxHp * 0.5));

    // Show floating alert for ammo refill
    this.damageNumbers.push({
      id: this.idCounter++,
      x: this.player.x,
      y: this.player.y - 45,
      text: `웨이브 ${this.currentWave} 진입! 전 총기 탄약 완충 완료`,
      color: '#10B981',
      alpha: 1.0,
      isCrit: true,
      timer: 0,
    });

    this.initWave(this.currentWave);
    this.callbacks.onWeaponsChange(this.weapons, this.activeWeaponIndex);
    this.callbacks.onPlayerChange({ ...this.player });
    this.callbacks.onStatusChange(this.status);
    sound.playWaveAlert();
    sound.playReload();
  }

  private spawnEnemy() {
    // Spawn around player outside viewport, ensuring no collision with obstacles
    let x = 450;
    let y = 450;
    let validSpawn = false;

    for (let attempt = 0; attempt < 30; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 850 + Math.random() * 350;
      const testX = Math.max(100, Math.min(this.arenaWidth - 100, this.player.x + Math.cos(angle) * distance));
      const testY = Math.max(100, Math.min(this.arenaHeight - 100, this.player.y + Math.sin(angle) * distance));
      if (!this.checkObstacleCollision(testX, testY, 35)) {
        x = testX;
        y = testY;
        validSpawn = true;
        break;
      }
    }

    if (!validSpawn) {
      // Fallback safe sectors
      const safeSectors = [
        { x: 450, y: 450 },
        { x: 1400, y: 450 },
        { x: 2300, y: 450 },
        { x: 450, y: 1400 },
        { x: 2300, y: 1400 },
        { x: 1400, y: 2300 },
      ];
      const s = safeSectors[Math.floor(Math.random() * safeSectors.length)];
      x = s.x + (Math.random() - 0.5) * 120;
      y = s.y + (Math.random() - 0.5) * 120;
    }

    // Choose type based on wave
    const roll = Math.random();
    let type: Enemy['type'] = 'crawler';
    let typeName = '수색 크롤러';
    let hp = 40 + this.currentWave * 10;
    let speed = 2.8 + Math.random() * 0.5;
    let radius = 17;
    let color = '#EF4444';
    let damage = 12;
    let score = 50;
    let credit = 15;
    let shootRange: number | undefined = undefined;

    if (this.currentWave >= 2 && roll > 0.5) {
      type = 'soldier';
      typeName = '사이보그 보병';
      hp = 70 + this.currentWave * 15;
      speed = 2.1;
      radius = 19;
      color = '#38BDF8';
      damage = 15;
      score = 90;
      credit = 25;
      shootRange = 450;
    }

    if (this.currentWave >= 3 && roll > 0.8) {
      type = 'brute';
      typeName = '중갑 기갑병';
      hp = 220 + this.currentWave * 45;
      speed = 1.35;
      radius = 28;
      color = '#A855F7';
      damage = 28;
      score = 200;
      credit = 50;
    }

    if (this.currentWave % 5 === 0 && this.waveEnemiesToSpawn === 1) {
      // Wave Boss!
      type = 'boss';
      typeName = '에이펙스 타이탄 보스';
      hp = 1200 + this.currentWave * 300;
      speed = 1.6;
      radius = 42;
      color = '#F59E0B';
      damage = 40;
      score = 1500;
      credit = 300;
      shootRange = 600;
    }

    const newEnemy: Enemy = {
      id: this.idCounter++,
      x,
      y,
      radius,
      hp,
      maxHp: hp,
      speed,
      angle: 0,
      color,
      type,
      typeName,
      damage,
      attackCooldown: 1200,
      attackTimer: 0,
      scoreValue: score,
      creditValue: credit,
      shootRange,
    };
    this.pushOutOfObstacles(newEnemy);
    this.enemies.push(newEnemy);

    this.waveEnemiesAlive = this.enemies.length;
    this.callbacks.onWaveChange(this.currentWave, this.totalWaveEnemies, this.waveEnemiesToSpawn + this.waveEnemiesAlive);
  }

  private moveEnemyWithCollision(enemy: Enemy, vx: number, vy: number, factor: number) {
    const stepX = vx * factor;
    const stepY = vy * factor;

    let movedX = false;
    let movedY = false;

    // Check horizontal movement
    if (!this.checkObstacleCollision(enemy.x + stepX, enemy.y, enemy.radius)) {
      enemy.x += stepX;
      movedX = true;
    }
    // Check vertical movement
    if (!this.checkObstacleCollision(enemy.x, enemy.y + stepY, enemy.radius)) {
      enemy.y += stepY;
      movedY = true;
    }

    // If direct path is blocked by a wall or obstacle, steer around corners
    if (!movedX && !movedY && (Math.abs(vx) > 0.01 || Math.abs(vy) > 0.01)) {
      const baseAngle = Math.atan2(vy, vx);
      const speed = Math.hypot(vx, vy);
      const testAngles = [0.75, -0.75, 1.35, -1.35, 1.57, -1.57];
      for (const dAngle of testAngles) {
        const a = baseAngle + dAngle;
        const testStepX = Math.cos(a) * speed * factor;
        const testStepY = Math.sin(a) * speed * factor;
        const canX = !this.checkObstacleCollision(enemy.x + testStepX, enemy.y, enemy.radius);
        const canY = !this.checkObstacleCollision(enemy.x, enemy.y + testStepY, enemy.radius);
        if (canX && canY) {
          enemy.x += testStepX;
          enemy.y += testStepY;
          break;
        } else if (canX) {
          enemy.x += testStepX;
          break;
        } else if (canY) {
          enemy.y += testStepY;
          break;
        }
      }
    }

    // Keep within arena bounds
    enemy.x = Math.max(enemy.radius + 60, Math.min(this.arenaWidth - enemy.radius - 60, enemy.x));
    enemy.y = Math.max(enemy.radius + 60, Math.min(this.arenaHeight - enemy.radius - 60, enemy.y));
    this.pushOutOfObstacles(enemy);
  }

  private updateEnemies(factor: number, dt: number) {
    for (const enemy of this.enemies) {
      // Look at player
      const angleToPlayer = Math.atan2(this.player.y - enemy.y, this.player.x - enemy.x);
      enemy.angle = angleToPlayer;

      const dist = Math.hypot(this.player.x - enemy.x, this.player.y - enemy.y);

      // Ranged behavior
      if (enemy.shootRange && dist < enemy.shootRange) {
        enemy.attackTimer += dt;
        if (enemy.attackTimer >= enemy.attackCooldown) {
          enemy.attackTimer = 0;
          this.enemyShoot(enemy);
        }

        // Keep distance if too close
        if (dist < 220) {
          const vx = -Math.cos(angleToPlayer) * enemy.speed * 0.8;
          const vy = -Math.sin(angleToPlayer) * enemy.speed * 0.8;
          this.moveEnemyWithCollision(enemy, vx, vy, factor);
          enemy.walkCycle = (enemy.walkCycle || 0) + 0.14 * factor;
        }
      } else {
        // Move towards player with obstacle collision & corner sliding
        const vx = Math.cos(angleToPlayer) * enemy.speed;
        const vy = Math.sin(angleToPlayer) * enemy.speed;
        this.moveEnemyWithCollision(enemy, vx, vy, factor);
        enemy.walkCycle = (enemy.walkCycle || 0) + 0.16 * factor;
      }

      // Check contact attack
      if (dist < enemy.radius + this.player.radius) {
        enemy.attackTimer += dt;
        if (enemy.attackTimer >= 800) {
          enemy.attackTimer = 0;
          this.damagePlayer(enemy.damage);
        }
      }

      // Enemy-enemy separation respecting obstacles
      for (const other of this.enemies) {
        if (other.id === enemy.id) continue;
        const eDist = Math.hypot(other.x - enemy.x, other.y - enemy.y);
        const minDist = enemy.radius + other.radius;
        if (eDist < minDist && eDist > 0) {
          const overlap = minDist - eDist;
          const nx = (enemy.x - other.x) / eDist;
          const ny = (enemy.y - other.y) / eDist;
          const pushX = nx * overlap * 0.25;
          const pushY = ny * overlap * 0.25;
          if (!this.checkObstacleCollision(enemy.x + pushX, enemy.y, enemy.radius)) {
            enemy.x += pushX;
          }
          if (!this.checkObstacleCollision(enemy.x, enemy.y + pushY, enemy.radius)) {
            enemy.y += pushY;
          }
          this.pushOutOfObstacles(enemy);
        }
      }
    }
  }

  private enemyShoot(enemy: Enemy) {
    const angle = enemy.angle + (Math.random() - 0.5) * 0.12;

    if (enemy.type === 'boss') {
      // Boss shoots 3-bullet fan
      for (let i = -1; i <= 1; i++) {
        const fanAngle = angle + i * 0.25;
        this.bullets.push({
          id: this.idCounter++,
          x: enemy.x + Math.cos(fanAngle) * (enemy.radius + 10),
          y: enemy.y + Math.sin(fanAngle) * (enemy.radius + 10),
          vx: Math.cos(fanAngle) * 9,
          vy: Math.sin(fanAngle) * 9,
          radius: 5,
          color: '#EF4444',
          damage: enemy.damage,
          pierce: 1,
          knockback: 6,
          isPlayer: false,
          distanceTraveled: 0,
          maxDistance: 800,
        });
      }
    } else {
      this.bullets.push({
        id: this.idCounter++,
        x: enemy.x + Math.cos(angle) * (enemy.radius + 8),
        y: enemy.y + Math.sin(angle) * (enemy.radius + 8),
        vx: Math.cos(angle) * 11,
        vy: Math.sin(angle) * 11,
        radius: 4,
        color: '#F87171',
        damage: enemy.damage,
        pierce: 1,
        knockback: 4,
        isPlayer: false,
        distanceTraveled: 0,
        maxDistance: 700,
      });
    }

    sound.playShoot('pistol');
  }

  private updateRangeMode(factor: number, dt: number) {
    this.rangeTimeLeft -= dt / 1000;
    if (this.rangeTimeLeft <= 0) {
      this.rangeTimeLeft = 0;
      this.status = 'VICTORY';
      this.callbacks.onStatusChange(this.status);
      const acc = this.rangeTotalShots > 0 ? Math.round((this.rangeHits / this.rangeTotalShots) * 100) : 100;
      this.callbacks.onGameOver({
        score: this.player.score,
        kills: this.rangeHits,
        wave: 1,
        accuracy: acc,
        headshots: this.player.headshots,
      });
      return;
    }

    // Spawn targets
    this.rangeTargetSpawnTimer += dt;
    if (this.targets.length < 5 && this.rangeTargetSpawnTimer > 700) {
      this.rangeTargetSpawnTimer = 0;
      this.spawnRangeTarget();
    }

    // Update targets
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      t.timer += dt;
      t.x += t.vx * factor;
      t.y += t.vy * factor;

      // Bounce horizontal
      if (t.x < 100 || t.x > this.arenaWidth - 100) {
        t.vx *= -1;
      }

      if (t.isHit || t.timer >= t.maxTime) {
        this.targets.splice(i, 1);
      }
    }

    const accuracy = this.rangeTotalShots > 0 ? Math.round((this.rangeHits / this.rangeTotalShots) * 100) : 100;
    this.callbacks.onRangeTimerChange(Math.ceil(this.rangeTimeLeft), this.player.score, accuracy);
  }

  private spawnRangeTarget() {
    const lanes = [200, 340, 480];
    const y = lanes[Math.floor(Math.random() * lanes.length)];
    const x = 200 + Math.random() * (this.arenaWidth - 400);
    const isMoving = Math.random() > 0.4;
    const speed = isMoving ? (Math.random() > 0.5 ? 2.5 : -2.5) : 0;

    this.targets.push({
      id: this.idCounter++,
      x,
      y,
      radius: 26,
      vx: speed,
      vy: 0,
      points: isMoving ? 150 : 100,
      timer: 0,
      maxTime: 4000,
      isHit: false,
      type: isMoving ? 'moving' : 'static',
    });
  }

  private updateFX(factor: number, dt: number) {
    // Pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.timer -= dt;
      if (p.timer <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      const dist = Math.hypot(this.player.x - p.x, this.player.y - p.y);
      if (dist < this.player.radius + p.radius) {
        // Collect!
        if (p.type === 'health') {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + p.value);
        } else if (p.type === 'shield') {
          this.player.shield = Math.min(this.player.maxShield, this.player.shield + p.value);
        } else if (p.type === 'ammo') {
          this.weapons.forEach((w) => {
            w.reserveAmmo = Math.min(w.maxReserve, w.reserveAmmo + Math.floor(w.maxReserve * 0.4));
          });
        } else if (p.type === 'overdrive') {
          this.overdriveTimer = 10000; // 10s unlimited ammo & ultra fire rate
        } else if (p.type === 'credit') {
          this.player.credits += p.value;
        }

        sound.playPickup(p.type);
        this.callbacks.onPlayerChange({ ...this.player });
        this.callbacks.onWeaponsChange(this.weapons, this.activeWeaponIndex);
        this.pickups.splice(i, 1);
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * factor;
      p.y += p.vy * factor;
      if (p.drag) {
        p.vx *= Math.pow(p.drag, factor);
        p.vy *= Math.pow(p.drag, factor);
      }
      p.life++;
      p.alpha = 1 - p.life / p.maxLife;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      }
    }

    // Shell Casings
    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.x += c.vx * factor;
      c.y += c.vy * factor;
      c.vx *= Math.pow(0.88, factor);
      c.vy *= Math.pow(0.88, factor);
      c.angle += c.vAngle * factor;
      c.life++;
      if (c.life >= c.maxLife) {
        this.casings.splice(i, 1);
      }
    }

    // Damage numbers
    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const dn = this.damageNumbers[i];
      dn.y -= 0.9 * factor;
      dn.timer += dt;
      dn.alpha = Math.max(0, 1 - dn.timer / 900);
      if (dn.timer >= 900) {
        this.damageNumbers.splice(i, 1);
      }
    }
  }

  public render() {
    this.ctx.save();

    // Clear background
    this.ctx.fillStyle = '#090D16'; // Deep dark tactical field
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Apply Screen Shake
    if (this.screenShake > 0) {
      const sx = (Math.random() - 0.5) * this.screenShake;
      const sy = (Math.random() - 0.5) * this.screenShake;
      this.ctx.translate(sx, sy);
    }

    // Camera view transform with smooth optic zoom centered on viewport
    const centerX = this.canvas.width / 2;
    const centerY = this.canvas.height / 2;
    this.ctx.translate(centerX, centerY);
    this.ctx.scale(this.currentZoom, this.currentZoom);
    this.ctx.translate(-this.cameraX - centerX, -this.cameraY - centerY);

    // Render floor grid & arena details
    this.renderArena();

    // Render decals (blood/explosions)
    for (const d of this.decals) {
      this.ctx.beginPath();
      this.ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = d.color;
      this.ctx.globalAlpha = d.alpha;
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1.0;

    // Render Casings
    for (const c of this.casings) {
      this.ctx.save();
      this.ctx.translate(c.x, c.y);
      this.ctx.rotate(c.angle);
      this.ctx.fillStyle = c.color;
      this.ctx.fillRect(-3, -1.2, 6, 2.4);
      this.ctx.restore();
    }

    // Render Pickups
    for (const p of this.pickups) {
      this.renderPickup(p);
    }

    // Render Obstacles
    if (this.mode === 'SURVIVAL') {
      for (const obs of this.obstacles) {
        this.renderObstacle(obs);
      }
    }

    // Render Targets (Range Mode)
    if (this.mode === 'RANGE') {
      for (const t of this.targets) {
        this.renderTarget(t);
      }
    }

    // Render Enemies
    if (this.mode === 'SURVIVAL') {
      for (const e of this.enemies) {
        this.renderEnemy(e);
      }
    }

    // Render Player
    this.renderPlayer();

    // Render Bullets
    for (const b of this.bullets) {
      this.ctx.beginPath();
      this.ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = b.color;
      this.ctx.shadowColor = b.color;
      this.ctx.shadowBlur = 6;
      this.ctx.fill();
      this.ctx.shadowBlur = 0;
    }

    // Render Particles
    for (const p of this.particles) {
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = p.color;
      this.ctx.globalAlpha = p.alpha;
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1.0;

    // Apply Tactical Darkness & Dynamic Flashlight Mask (IN THE DARK)
    if (this.mode === 'SURVIVAL') {
      this.renderTacticalLighting();
    }

    // Render Damage numbers
    for (const dn of this.damageNumbers) {
      this.ctx.font = dn.isCrit ? 'bold 18px "Chakra Petch", sans-serif' : 'bold 14px "Chakra Petch", sans-serif';
      this.ctx.fillStyle = dn.color;
      this.ctx.globalAlpha = dn.alpha;
      this.ctx.textAlign = 'center';
      this.ctx.fillText(dn.text, dn.x, dn.y);
    }
    this.ctx.globalAlpha = 1.0;

    this.ctx.restore();

    // Render Crosshair in screen space
    this.renderCrosshair();
  }

  private renderArena() {
    const tileW = 120;
    const startX = Math.max(0, Math.floor(this.cameraX / tileW) * tileW);
    const endX = Math.min(this.arenaWidth, this.cameraX + this.canvas.width + tileW);
    const startY = Math.max(0, Math.floor(this.cameraY / tileW) * tileW);
    const endY = Math.min(this.arenaHeight, this.cameraY + this.canvas.height + tileW);

    // 1. Modular concrete floor slabs with subtle texture and anchor bolts
    for (let x = startX; x < endX; x += tileW) {
      for (let y = startY; y < endY; y += tileW) {
        const col = Math.floor(x / tileW);
        const row = Math.floor(y / tileW);
        const isAlt = (col + row) % 2 === 0;

        this.ctx.fillStyle = isAlt ? '#0C101A' : '#0E131E';
        this.ctx.fillRect(x, y, tileW, tileW);

        // Tile seam
        this.ctx.strokeStyle = '#182232';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(x, y, tileW, tileW);

        // Steel expansion anchor bolts at 4 corners
        const boltOffset = 7;
        const boltSize = 2.5;
        this.ctx.fillStyle = '#2A374A';
        this.ctx.fillRect(x + boltOffset, y + boltOffset, boltSize, boltSize);
        this.ctx.fillRect(x + tileW - boltOffset - boltSize, y + boltOffset, boltSize, boltSize);
        this.ctx.fillRect(x + boltOffset, y + tileW - boltOffset - boltSize, boltSize, boltSize);
        this.ctx.fillRect(x + tileW - boltOffset - boltSize, y + tileW - boltOffset - boltSize, boltSize, boltSize);
      }
    }

    // 2. Heavy steel tread plates on main thoroughfares / transit walkways
    const walkways = [
      { x: 990, y: 0, w: 90, h: 2800 },
      { x: 1840, y: 0, w: 90, h: 2800 },
      { x: 0, y: 990, w: 2800, h: 90 },
      { x: 0, y: 1840, w: 2800, h: 90 },
    ];
    for (const w of walkways) {
      this.ctx.fillStyle = '#141C28';
      this.ctx.fillRect(w.x, w.y, w.w, w.h);
      this.ctx.strokeStyle = '#223044';
      this.ctx.lineWidth = 1.5;
      this.ctx.strokeRect(w.x, w.y, w.w, w.h);

      // Diamond crosshatch anti-slip texture
      this.ctx.strokeStyle = 'rgba(71, 85, 105, 0.22)';
      this.ctx.lineWidth = 1;
      const step = 20;
      this.ctx.save();
      this.ctx.beginPath();
      this.ctx.rect(w.x, w.y, w.w, w.h);
      this.ctx.clip();
      for (let lx = w.x - w.h; lx < w.x + w.w + w.h; lx += step) {
        this.ctx.moveTo(lx, w.y);
        this.ctx.lineTo(lx + w.h, w.y + w.h);
        this.ctx.moveTo(lx + w.h, w.y);
        this.ctx.lineTo(lx, w.y + w.h);
      }
      this.ctx.stroke();
      this.ctx.restore();
    }

    // 3. Yellow/Black Chevron Safety Caution Stripes at Sector Doorways & Boundaries
    this.renderHazardStrip(450, 990, 160, 24); // Sector 1 Doorway
    this.renderHazardStrip(990, 420, 24, 160); // Sector 1-2 Doorway
    this.renderHazardStrip(1800, 990, 180, 24); // Sector 2-3 Doorway
    this.renderHazardStrip(990, 2150, 24, 180); // Sector 4-5 Doorway
    this.renderHazardStrip(1800, 1840, 180, 24); // Sector 3-5 Doorway

    // 4. Stenciled Military Floor Typography & Sector Designations
    this.renderFloorStencil('SECTOR 01 // AIRLOCK INGRESS - CLEARANCE LEVEL 4', 220, 160, '#64748B');
    this.renderFloorStencil('SECTOR 02 // MUNITIONS & LOGISTICS DEPOT - WEAPONS RESTRICTED', 1220, 160, '#64748B');
    this.renderFloorStencil('SECTOR 03 // MMTO CENTRAL COMMAND & SURVEILLANCE HUB', 1220, 1120, '#38BDF8');
    this.renderFloorStencil('SECTOR 04 // BALLISTICS RESEARCH & ADVANCED ARMORY', 220, 1120, '#64748B');
    this.renderFloorStencil('SECTOR 05 // REACTOR CORE & APEX TESTING DOCK', 1220, 1980, '#F59E0B');

    // Warning decals on floors
    this.renderFloorStencil('DANGER: HIGH EXPLOSIVE ORDNANCE', 1900, 320, '#EF4444');
    this.renderFloorStencil('RESTRICTED ACCESS: AUTHORIZED OPERATIVES ONLY', 1300, 1620, '#EF4444');
    this.renderFloorStencil('KEEP CLEAR: AUTOMATED BLAST SHIELD ZONE', 1300, 1260, '#EAB308');

    // 5. Overhead Industrial Fluorescent Light Fixtures (Walls/Ceilings)
    const ceilingLights = [
      { x: 500, y: 480 },
      { x: 1500, y: 480 },
      { x: 2300, y: 480 },
      { x: 1420, y: 1420 },
      { x: 500, y: 1480 },
      { x: 500, y: 2300 },
      { x: 1850, y: 2300 },
    ];
    for (const cl of ceilingLights) {
      this.ctx.save();
      // Light housing
      this.ctx.fillStyle = '#1E293B';
      this.ctx.fillRect(cl.x - 30, cl.y - 6, 60, 12);
      this.ctx.strokeStyle = '#334155';
      this.ctx.lineWidth = 1;
      this.ctx.strokeRect(cl.x - 30, cl.y - 6, 60, 12);

      // Glowing tube
      this.ctx.fillStyle = '#E0F2FE';
      this.ctx.shadowColor = '#38BDF8';
      this.ctx.shadowBlur = 12;
      this.ctx.fillRect(cl.x - 24, cl.y - 3, 48, 6);
      this.ctx.restore();
    }

    // Outer Perimeter Heavy Security Blast Wall & Hazard Line
    this.ctx.strokeStyle = '#EAB308';
    this.ctx.lineWidth = 4;
    this.ctx.strokeRect(0, 0, this.arenaWidth, this.arenaHeight);

    this.ctx.strokeStyle = '#EF4444';
    this.ctx.lineWidth = 1.5;
    this.ctx.strokeRect(20, 20, this.arenaWidth - 40, this.arenaHeight - 40);
  }

  private renderHazardStrip(x: number, y: number, w: number, h: number) {
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.rect(x, y, w, h);
    this.ctx.clip();

    this.ctx.fillStyle = '#EAB308';
    this.ctx.fillRect(x, y, w, h);

    this.ctx.fillStyle = '#0F172A';
    const stripeW = 16;
    for (let s = -Math.max(w, h); s < w + h; s += stripeW * 2) {
      this.ctx.beginPath();
      this.ctx.moveTo(x + s, y);
      this.ctx.lineTo(x + s + stripeW, y);
      this.ctx.lineTo(x + s + stripeW + h, y + h);
      this.ctx.lineTo(x + s + h, y + h);
      this.ctx.closePath();
      this.ctx.fill();
    }
    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 1.5;
    this.ctx.strokeRect(x, y, w, h);
    this.ctx.restore();
  }

  private renderFloorStencil(text: string, x: number, y: number, color: string) {
    this.ctx.save();
    this.ctx.font = 'bold 13px "Chakra Petch", monospace';
    this.ctx.fillStyle = color;
    this.ctx.globalAlpha = 0.65;
    this.ctx.fillText(`[ ${text} ]`, x, y);
    this.ctx.restore();
  }

  private renderObstacle(obs: { x: number; y: number; w: number; h: number; type: string; color?: string; hp?: number; maxHp?: number }) {
    this.ctx.save();

    // 1. Ambient Occlusion / Drop Shadow onto floor
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    this.ctx.fillRect(obs.x + 8, obs.y + 12, obs.w, obs.h);

    if (obs.type === 'wall') {
      // Reinforced concrete composite blast wall
      this.ctx.fillStyle = '#141A24';
      this.ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      // Brushed steel top edge cap rails
      this.ctx.strokeStyle = '#334155';
      this.ctx.lineWidth = 3;
      this.ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Inner structural beveled line
      this.ctx.strokeStyle = '#1E293B';
      this.ctx.lineWidth = 1.5;
      this.ctx.strokeRect(obs.x + 3, obs.y + 3, Math.max(1, obs.w - 6), Math.max(1, obs.h - 6));

      // Wall panel division rivets
      this.ctx.fillStyle = '#475569';
      const step = 60;
      if (obs.w > obs.h) {
        for (let rx = obs.x + 20; rx < obs.x + obs.w - 10; rx += step) {
          this.ctx.fillRect(rx, obs.y + 4, 2, obs.h - 8);
        }
      } else {
        for (let ry = obs.y + 20; ry < obs.y + obs.h - 10; ry += step) {
          this.ctx.fillRect(obs.x + 4, ry, obs.w - 8, 2);
        }
      }
    } else if (obs.type === 'pillar') {
      // Heavy structural pillar with corner angle brackets
      this.ctx.fillStyle = '#1E293B';
      this.ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      this.ctx.strokeStyle = '#475569';
      this.ctx.lineWidth = 2.5;
      this.ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Steel reinforcement core
      this.ctx.fillStyle = '#334155';
      this.ctx.fillRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 12);
      this.ctx.fillStyle = '#EAB308';
      this.ctx.fillRect(obs.x + obs.w / 2 - 4, obs.y + obs.h / 2 - 4, 8, 8);
    } else if (obs.type === 'container') {
      // Heavy Military Shipping Container with 3D corrugated roof
      const baseCol = obs.color || '#1E3A8A';
      this.ctx.fillStyle = baseCol;
      this.ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      // Corrugated metal ridges
      const isHorizontal = obs.w >= obs.h;
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      this.ctx.lineWidth = 1;

      if (isHorizontal) {
        for (let rx = obs.x + 12; rx < obs.x + obs.w - 12; rx += 14) {
          this.ctx.fillRect(rx, obs.y + 3, 6, obs.h - 6);
          this.ctx.strokeRect(rx, obs.y + 3, 6, obs.h - 6);
        }
      } else {
        for (let ry = obs.y + 12; ry < obs.y + obs.h - 12; ry += 14) {
          this.ctx.fillRect(obs.x + 3, ry, obs.w - 6, 6);
          this.ctx.strokeRect(obs.x + 3, ry, obs.w - 6, 6);
        }
      }

      // Container border & corner castings
      this.ctx.strokeStyle = '#0F172A';
      this.ctx.lineWidth = 3;
      this.ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Corner casting blocks with crane holes
      this.ctx.fillStyle = '#0F172A';
      const cSize = 10;
      this.ctx.fillRect(obs.x, obs.y, cSize, cSize);
      this.ctx.fillRect(obs.x + obs.w - cSize, obs.y, cSize, cSize);
      this.ctx.fillRect(obs.x, obs.y + obs.h - cSize, cSize, cSize);
      this.ctx.fillRect(obs.x + obs.w - cSize, obs.y + obs.h - cSize, cSize, cSize);

      // Stenciled container code
      this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      this.ctx.font = 'bold 9px monospace';
      if (isHorizontal) {
        this.ctx.fillText('MMTO-LOGISTICS // ISO-4829', obs.x + 16, obs.y + obs.h - 8);
      }
    } else if (obs.type === 'barrel') {
      // 3D Red Flammable Explosive Steel Barrel
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      const r = obs.w / 2;

      const grad = this.ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
      grad.addColorStop(0, '#EF4444');
      grad.addColorStop(0.65, '#B91C1C');
      grad.addColorStop(1, '#7F1D1D');

      this.ctx.beginPath();
      this.ctx.arc(cx, cy, r, 0, Math.PI * 2);
      this.ctx.fillStyle = grad;
      this.ctx.fill();

      // Outer chime rim
      this.ctx.strokeStyle = '#450A0A';
      this.ctx.lineWidth = 2.5;
      this.ctx.stroke();

      // Inner reinforcing chime
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
      this.ctx.strokeStyle = '#991B1B';
      this.ctx.lineWidth = 1.5;
      this.ctx.stroke();

      // Metal bung cap
      this.ctx.fillStyle = '#1E293B';
      this.ctx.fillRect(cx - 3, cy - r * 0.5, 6, 6);

      // Flammable hazard diamond in center
      this.ctx.save();
      this.ctx.translate(cx, cy);
      this.ctx.rotate(Math.PI / 4);
      this.ctx.fillStyle = '#EAB308';
      this.ctx.fillRect(-5, -5, 10, 10);
      this.ctx.strokeStyle = '#0F172A';
      this.ctx.lineWidth = 1;
      this.ctx.strokeRect(-5, -5, 10, 10);
      this.ctx.restore();

      // Flashing danger aura if damaged
      if (obs.hp !== undefined && obs.maxHp !== undefined && obs.hp < obs.maxHp) {
        this.ctx.strokeStyle = 'rgba(239, 68, 68, 0.6)';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
        this.ctx.stroke();
      }
    } else if (obs.type === 'crate') {
      // Tactical Supply / Ordnance Crate
      this.ctx.fillStyle = '#263324'; // Military olive drab
      this.ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      // Wood/composite slats
      this.ctx.strokeStyle = '#182117';
      this.ctx.lineWidth = 1.5;
      this.ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      this.ctx.beginPath();
      this.ctx.moveTo(obs.x, obs.y + obs.h / 2);
      this.ctx.lineTo(obs.x + obs.w, obs.y + obs.h / 2);
      this.ctx.stroke();

      // Diagonal cross brace
      this.ctx.strokeStyle = '#374735';
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.moveTo(obs.x + 4, obs.y + 4);
      this.ctx.lineTo(obs.x + obs.w - 4, obs.y + obs.h - 4);
      this.ctx.moveTo(obs.x + obs.w - 4, obs.y + 4);
      this.ctx.lineTo(obs.x + 4, obs.y + obs.h - 4);
      this.ctx.stroke();

      // Steel protective corner brackets
      this.ctx.fillStyle = '#0F172A';
      const bSize = 8;
      this.ctx.fillRect(obs.x, obs.y, bSize, bSize);
      this.ctx.fillRect(obs.x + obs.w - bSize, obs.y, bSize, bSize);
      this.ctx.fillRect(obs.x, obs.y + obs.h - bSize, bSize, bSize);
      this.ctx.fillRect(obs.x + obs.w - bSize, obs.y + obs.h - bSize, bSize, bSize);

      // Stenciled text
      this.ctx.fillStyle = '#EAB308';
      this.ctx.font = 'bold 8px monospace';
      this.ctx.fillText('AMMO 5.56', obs.x + 10, obs.y + 14);
    } else if (obs.type === 'server') {
      // MMTO Security Command Server Rack
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      this.ctx.strokeStyle = '#334155';
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Server blades
      const numSlots = 4;
      const slotH = (obs.h - 8) / numSlots;
      for (let s = 0; s < numSlots; s++) {
        const sy = obs.y + 4 + s * slotH;
        this.ctx.fillStyle = '#1E293B';
        this.ctx.fillRect(obs.x + 4, sy, obs.w - 8, slotH - 2);

        // Blinking activity LEDs
        const now = performance.now();
        const blink1 = Math.sin(now * 0.005 + s) > 0;
        const blink2 = Math.cos(now * 0.008 + s * 2) > 0;
        this.ctx.fillStyle = blink1 ? '#10B981' : '#064E3B';
        this.ctx.fillRect(obs.x + 8, sy + 3, 3, 3);
        this.ctx.fillStyle = blink2 ? '#38BDF8' : '#0C4A6E';
        this.ctx.fillRect(obs.x + 14, sy + 3, 3, 3);
        this.ctx.fillStyle = '#F59E0B';
        this.ctx.fillRect(obs.x + 20, sy + 3, 3, 3);
      }
    } else if (obs.type === 'sandbag') {
      // Interlocking Burlap Sandbag Barricade
      this.ctx.fillStyle = '#5A4D3B';
      this.ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      // Bag segments
      const bagW = 32;
      this.ctx.strokeStyle = '#382F24';
      this.ctx.lineWidth = 2;
      for (let bx = obs.x; bx < obs.x + obs.w; bx += bagW) {
        this.ctx.beginPath();
        this.ctx.roundRect(bx + 1, obs.y + 1, Math.min(bagW - 2, obs.x + obs.w - bx - 2), obs.h - 2, 4);
        this.ctx.fillStyle = (Math.floor(bx / bagW) % 2 === 0) ? '#6B5B45' : '#5A4D3B';
        this.ctx.fill();
        this.ctx.stroke();
      }
    }

    this.ctx.restore();
  }

  private renderTarget(t: Target) {
    this.ctx.save();
    this.ctx.translate(t.x, t.y);

    // Outer Ring
    this.ctx.beginPath();
    this.ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.fill();
    this.ctx.lineWidth = 2;
    this.ctx.strokeStyle = '#0F172A';
    this.ctx.stroke();

    // Middle Ring
    this.ctx.beginPath();
    this.ctx.arc(0, 0, t.radius * 0.65, 0, Math.PI * 2);
    this.ctx.fillStyle = '#38BDF8';
    this.ctx.fill();

    // Bullseye Center
    this.ctx.beginPath();
    this.ctx.arc(0, 0, t.radius * 0.3, 0, Math.PI * 2);
    this.ctx.fillStyle = '#EF4444';
    this.ctx.fill();

    // Moving target indicator
    if (t.type === 'moving') {
      this.ctx.strokeStyle = '#F59E0B';
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(-t.radius - 4, -t.radius - 4, (t.radius + 4) * 2, (t.radius + 4) * 2);
    }

    this.ctx.restore();
  }

  private renderEnemy(e: Enemy) {
    // 1. Hostile laser sight if ranged
    if (e.shootRange) {
      const distToPlayer = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      if (distToPlayer < e.shootRange * 1.1) {
        this.ctx.save();
        this.ctx.beginPath();
        this.ctx.moveTo(e.x, e.y);
        this.ctx.lineTo(this.player.x, this.player.y);
        this.ctx.strokeStyle = e.type === 'boss' ? 'rgba(245, 158, 11, 0.6)' : 'rgba(239, 68, 68, 0.45)';
        this.ctx.lineWidth = e.type === 'boss' ? 2.5 : 1.2;
        this.ctx.setLineDash([4, 6]);
        this.ctx.stroke();
        this.ctx.restore();
      }
    }

    this.ctx.save();
    this.ctx.translate(e.x, e.y);
    this.ctx.rotate(e.angle);

    const stride = e.walkCycle || 0;
    const isBoss = e.type === 'boss';
    const isBrute = e.type === 'brute';
    const isSoldier = e.type === 'soldier';

    // 2. Animated Legs (Hostile PMC military boots & trousers)
    const legOffset = Math.sin(stride) * (isBoss ? 8 : 10);
    const trouserCol = isBoss ? '#1E1B2E' : (isBrute ? '#1B2430' : (isSoldier ? '#2A3644' : '#181E26'));
    const bootCol = '#0B0F14';

    // Left leg
    this.ctx.fillStyle = trouserCol;
    this.ctx.fillRect(-e.radius * 0.45 + legOffset, -e.radius * 0.85, isBoss ? 16 : 10, isBoss ? 9 : 6);
    this.ctx.fillStyle = bootCol;
    this.ctx.fillRect(-e.radius * 0.45 + legOffset + (isBoss ? 14 : 9), -e.radius * 0.85, 4, isBoss ? 9 : 6);

    // Right leg
    this.ctx.fillStyle = trouserCol;
    this.ctx.fillRect(-e.radius * 0.45 - legOffset, e.radius * 0.85 - (isBoss ? 9 : 6), isBoss ? 16 : 10, isBoss ? 9 : 6);
    this.ctx.fillStyle = bootCol;
    this.ctx.fillRect(-e.radius * 0.45 - legOffset + (isBoss ? 14 : 9), e.radius * 0.85 - (isBoss ? 9 : 6), 4, isBoss ? 9 : 6);

    // 3. Torso & Tactical Armor
    if (isBoss) {
      // Apex Titan Mechanized Exoskeleton
      this.ctx.fillStyle = '#2A183B';
      this.ctx.beginPath();
      this.ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.strokeStyle = '#F59E0B';
      this.ctx.lineWidth = 3;
      this.ctx.stroke();

      // Heavy armor pauldrons
      this.ctx.fillStyle = '#1A1028';
      this.ctx.fillRect(-e.radius * 0.7, -e.radius * 0.95, e.radius * 0.8, e.radius * 0.5);
      this.ctx.fillRect(-e.radius * 0.7, e.radius * 0.45, e.radius * 0.8, e.radius * 0.5);

      // Dual Heavy Gatling Rotary Cannons on both arms
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(e.radius * 0.4, -e.radius * 0.65, 28, 8); // Right rotary gun
      this.ctx.fillRect(e.radius * 0.4, e.radius * 0.35, 28, 8); // Left rotary gun
      this.ctx.fillStyle = '#F59E0B';
      this.ctx.fillRect(e.radius * 0.4 + 24, -e.radius * 0.65, 4, 8);
      this.ctx.fillRect(e.radius * 0.4 + 24, e.radius * 0.35, 4, 8);

      // Commander Skull / Apex Visor
      this.ctx.fillStyle = '#FBBF24';
      this.ctx.shadowColor = '#F59E0B';
      this.ctx.shadowBlur = 10;
      this.ctx.fillRect(e.radius * 0.25, -6, 8, 12);
      this.ctx.shadowBlur = 0;
    } else if (isBrute) {
      // Heavy Armored Juggernaut in Blast Suit
      this.ctx.fillStyle = '#1E1B2B';
      this.ctx.beginPath();
      this.ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.strokeStyle = '#475569';
      this.ctx.lineWidth = 3;
      this.ctx.stroke();

      // Heavy blast shoulder pauldrons
      this.ctx.fillStyle = '#334155';
      this.ctx.fillRect(-e.radius * 0.6, -e.radius * 0.9, e.radius * 0.6, 6);
      this.ctx.fillRect(-e.radius * 0.6, e.radius * 0.9 - 6, e.radius * 0.6, 6);

      // Heavy machine gun held forward
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(e.radius * 0.5, -4, 22, 8);
      this.ctx.fillStyle = '#F59E0B'; // Ammo belt
      this.ctx.fillRect(e.radius * 0.2, -6, 6, 12);

      // Reinforced narrow amber slit visor
      this.ctx.fillStyle = '#F59E0B';
      this.ctx.fillRect(e.radius * 0.3, -3, 5, 6);
    } else if (isSoldier) {
      // PMC Hostile Rifleman (Tactical helmet & Assault Rifle)
      this.ctx.fillStyle = '#23303D';
      this.ctx.beginPath();
      this.ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.strokeStyle = '#0F172A';
      this.ctx.lineWidth = 2.5;
      this.ctx.stroke();

      // Ballistic vest with magazine pouches
      this.ctx.fillStyle = '#1A232D';
      this.ctx.fillRect(-e.radius * 0.3, -e.radius * 0.5, e.radius * 0.7, e.radius * 1.0);

      // Hands and rifle
      this.ctx.fillStyle = '#475569';
      this.ctx.fillRect(e.radius * 0.4, -7, 14, 4); // Right arm
      this.ctx.fillRect(e.radius * 0.4, 3, 12, 4); // Left arm
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(e.radius * 0.6, -3, 18, 6); // AK/Carbine rifle barrel

      // Menacing red night-vision monocle / visor
      this.ctx.fillStyle = '#EF4444';
      this.ctx.shadowColor = '#EF4444';
      this.ctx.shadowBlur = 8;
      this.ctx.fillRect(e.radius * 0.35, -4, 5, 8);
      this.ctx.shadowBlur = 0;
    } else {
      // Scout / Crawler (Fast stealth operative in dark hoodie with knives)
      this.ctx.fillStyle = '#181E26';
      this.ctx.beginPath();
      this.ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.strokeStyle = '#0F172A';
      this.ctx.lineWidth = 2;
      this.ctx.stroke();

      // Dual combat blades or SMG
      this.ctx.fillStyle = '#94A3B8';
      this.ctx.fillRect(e.radius * 0.6, -7, 10, 2.5); // Knife blade
      this.ctx.fillRect(e.radius * 0.6, 4.5, 10, 2.5); // Knife blade

      // Green night-vision goggles
      this.ctx.fillStyle = '#22C55E';
      this.ctx.shadowColor = '#22C55E';
      this.ctx.shadowBlur = 6;
      this.ctx.fillRect(e.radius * 0.3, -5, 4, 10);
      this.ctx.shadowBlur = 0;
    }

    this.ctx.restore();

    // 4. Tactical Health Bar & Unit Label
    const barW = Math.max(34, e.radius * 2.2);
    const barH = isBoss ? 6 : 4;
    const barX = e.x - barW / 2;
    const barY = e.y - e.radius - (isBoss ? 16 : 10);
    const hpRatio = Math.max(0, e.hp / e.maxHp);

    this.ctx.fillStyle = '#0F172A';
    this.ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    this.ctx.fillStyle = isBoss ? '#F59E0B' : (isBrute ? '#A855F7' : '#EF4444');
    this.ctx.fillRect(barX, barY, barW * hpRatio, barH);

    // Boss Designation Tag
    if (isBoss) {
      this.ctx.save();
      this.ctx.font = 'bold 11px "Chakra Petch", monospace';
      this.ctx.fillStyle = '#FBBF24';
      this.ctx.textAlign = 'center';
      this.ctx.fillText('APEX TITAN // COMMANDER', e.x, barY - 4);
      this.ctx.restore();
    }
  }

  private renderPlayer() {
    this.ctx.save();
    this.ctx.translate(this.player.x, this.player.y);
    this.ctx.rotate(this.player.angle);

    const weapon = this.getActiveWeapon();
    const kick = this.player.recoilKick || 0;
    const stride = this.player.walkCycle || 0;
    const isWalking = !!this.player.isWalking;

    // 1. Tactical Laser Sight Line & Target Dot (when PEQ-15 Laser or Plasma/Sniper)
    const stats = weapon ? getModifiedWeaponStats(weapon) : null;
    const hasLaserGrip = !!stats?.hasLaser;
    const shouldDrawLaser = hasLaserGrip || weapon?.type === 'plasma' || (weapon?.type === 'sniper' && this.player.isAiming);

    if (weapon && shouldDrawLaser) {
      this.ctx.save();

      // World raycast to detect first obstacle hit
      let laserDist = 850;
      for (let d = 25; d < 850; d += 10) {
        const wx = this.player.x + Math.cos(this.player.angle) * d;
        const wy = this.player.y + Math.sin(this.player.angle) * d;
        if (this.checkObstacleCollision(wx, wy, 2)) {
          laserDist = d;
          break;
        }
      }

      this.ctx.beginPath();
      this.ctx.moveTo(this.player.radius + 15 - kick, 2);
      this.ctx.lineTo(laserDist, 2);

      let laserCol = 'rgba(239, 68, 68, 0.85)';
      let dotCol = '#EF4444';
      if (weapon.type === 'plasma') {
        laserCol = 'rgba(6, 182, 212, 0.9)';
        dotCol = '#06B6D4';
      } else if (weapon.type === 'sniper') {
        laserCol = 'rgba(168, 85, 247, 0.85)';
        dotCol = '#C084FC';
      }

      this.ctx.strokeStyle = laserCol;
      this.ctx.lineWidth = hasLaserGrip ? 1.8 : 1.2;
      this.ctx.setLineDash(hasLaserGrip ? [] : [4, 6]);
      this.ctx.shadowColor = dotCol;
      this.ctx.shadowBlur = hasLaserGrip ? 6 : 2;
      this.ctx.stroke();

      // High-intensity laser target dot
      this.ctx.beginPath();
      this.ctx.arc(laserDist, 2, hasLaserGrip ? 3.5 : 2.5, 0, Math.PI * 2);
      this.ctx.fillStyle = dotCol;
      this.ctx.shadowColor = dotCol;
      this.ctx.shadowBlur = 10;
      this.ctx.fill();
      this.ctx.restore();
    }

    // 2. High-Tech Kinetic Shield Barrier
    if (this.player.shield > 0) {
      this.ctx.save();
      this.ctx.beginPath();
      this.ctx.arc(0, 0, this.player.radius + 7, 0, Math.PI * 2);
      this.ctx.strokeStyle = '#38BDF8';
      this.ctx.lineWidth = 2;
      this.ctx.shadowColor = '#38BDF8';
      this.ctx.shadowBlur = 8;
      this.ctx.globalAlpha = 0.4 + (this.player.shield / this.player.maxShield) * 0.45;
      this.ctx.stroke();
      this.ctx.restore();
    }

    // 3. Animated Tactical Legs & Combat Assault Boots
    // Stride moves left and right foot along body axis
    const legSwing = isWalking ? Math.sin(stride) * 11 : 0;
    const trouserCol = '#222D26'; // Tactical ranger green / charcoal
    const bootCol = '#090D0B'; // Black combat assault boots

    // Left leg & boot
    this.ctx.fillStyle = trouserCol;
    this.ctx.fillRect(-this.player.radius * 0.4 + legSwing, -this.player.radius * 0.85, 12, 6);
    this.ctx.fillStyle = '#111815'; // Knee pad
    this.ctx.fillRect(-this.player.radius * 0.4 + legSwing + 5, -this.player.radius * 0.85, 4, 6);
    this.ctx.fillStyle = bootCol;
    this.ctx.fillRect(-this.player.radius * 0.4 + legSwing + 11, -this.player.radius * 0.85, 5, 6);

    // Right leg & boot
    this.ctx.fillStyle = trouserCol;
    this.ctx.fillRect(-this.player.radius * 0.4 - legSwing, this.player.radius * 0.85 - 6, 12, 6);
    this.ctx.fillStyle = '#111815'; // Knee pad
    this.ctx.fillRect(-this.player.radius * 0.4 - legSwing + 5, this.player.radius * 0.85 - 6, 4, 6);
    this.ctx.fillStyle = bootCol;
    this.ctx.fillRect(-this.player.radius * 0.4 - legSwing + 11, this.player.radius * 0.85 - 6, 5, 6);

    // 4. Tactical Operator Torso & Ballistic Plate Carrier
    // Broad tactical shoulders
    this.ctx.fillStyle = '#1C2620';
    this.ctx.beginPath();
    this.ctx.ellipse(0, 0, this.player.radius * 0.95, this.player.radius * 0.8, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Plate carrier vest (MOLLE webbing in dark tactical charcoal)
    this.ctx.fillStyle = '#141D17';
    this.ctx.fillRect(-this.player.radius * 0.5, -this.player.radius * 0.6, this.player.radius * 1.1, this.player.radius * 1.2);
    this.ctx.strokeStyle = '#28382C';
    this.ctx.lineWidth = 1.5;
    this.ctx.strokeRect(-this.player.radius * 0.5, -this.player.radius * 0.6, this.player.radius * 1.1, this.player.radius * 1.2);

    // Chest Mag Pouches: 3 STANAG 5.56mm mags with visible brass cartridge rims
    this.ctx.fillStyle = '#1D2721';
    this.ctx.fillRect(this.player.radius * 0.1, -this.player.radius * 0.45, 6, this.player.radius * 0.9);
    this.ctx.fillStyle = '#F59E0B'; // Brass cartridge tips
    this.ctx.fillRect(this.player.radius * 0.1 + 4, -this.player.radius * 0.4, 2, 5);
    this.ctx.fillRect(this.player.radius * 0.1 + 4, -this.player.radius * 0.1, 2, 5);
    this.ctx.fillRect(this.player.radius * 0.1 + 4, this.player.radius * 0.2, 2, 5);

    // Left shoulder radio pack with flexible whip antenna
    this.ctx.fillStyle = '#0F1612';
    this.ctx.fillRect(-this.player.radius * 0.4, -this.player.radius * 0.75, 7, 7);
    this.ctx.strokeStyle = '#475569';
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    this.ctx.moveTo(-this.player.radius * 0.4, -this.player.radius * 0.75);
    this.ctx.lineTo(-this.player.radius * 0.7, -this.player.radius * 0.95);
    this.ctx.stroke();

    // Right shoulder Special Forces combat patch
    this.ctx.fillStyle = '#10B981';
    this.ctx.fillRect(-this.player.radius * 0.35, this.player.radius * 0.65, 6, 4);

    // 5. Dual Tactical Arms, Hands & Firearm Hold
    // Absorbs recoil kickback
    const armX = this.player.radius * 0.6 - kick * 0.7;

    // Right arm reaching forward to trigger grip
    this.ctx.fillStyle = '#222D26';
    this.ctx.fillRect(armX - 6, -8, 16, 5);
    // Right tactical glove
    this.ctx.fillStyle = '#111613';
    this.ctx.fillRect(armX + 9, -8, 6, 5);
    this.ctx.fillStyle = '#475569'; // Knuckle armor
    this.ctx.fillRect(armX + 11, -8, 3, 5);

    // Left arm reaching forward in tactical C-clamp grip around handguard
    this.ctx.fillStyle = '#222D26';
    this.ctx.fillRect(armX - 4, 3, 20, 5);
    // Left tactical glove
    this.ctx.fillStyle = '#111613';
    this.ctx.fillRect(armX + 14, 2, 6, 5);
    this.ctx.fillStyle = '#475569'; // Knuckle armor
    this.ctx.fillRect(armX + 16, 2, 3, 5);

    // 6. Detailed Top-Down Firearm Model
    const gunX = this.player.radius * 0.6 - kick;
    this.ctx.save();
    this.renderTacticalGunModel(weapon, gunX);
    this.ctx.restore();

    // 7. Tactical FAST High-Cut Ballistic Helmet & COMM Headset
    // Head / Neck base
    this.ctx.fillStyle = '#C89774'; // Operative neck / balaclava
    this.ctx.beginPath();
    this.ctx.arc(0, 0, this.player.radius * 0.52, 0, Math.PI * 2);
    this.ctx.fill();

    // FAST Tactical Helmet shell
    this.ctx.fillStyle = '#2C3B31'; // Matte tactical olive
    this.ctx.beginPath();
    this.ctx.arc(0, 0, this.player.radius * 0.48, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.strokeStyle = '#18241D';
    this.ctx.lineWidth = 2;
    this.ctx.stroke();

    // Top velcro loop patch on helmet
    this.ctx.fillStyle = '#3A4D41';
    this.ctx.fillRect(-this.player.radius * 0.2, -4, this.player.radius * 0.35, 8);

    // Wilcox NVG front mounting shroud bracket
    this.ctx.fillStyle = '#0D1410';
    this.ctx.fillRect(this.player.radius * 0.38, -3, 3, 6);

    // Tactical COMM Headset (Peltor ComTac ear cups on both ears)
    this.ctx.fillStyle = '#111613';
    this.ctx.fillRect(-2, -this.player.radius * 0.55, 6, 4); // Left earcup
    this.ctx.fillRect(-2, this.player.radius * 0.42, 6, 4); // Right earcup
    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(-2, -this.player.radius * 0.55, 6, 4);
    this.ctx.strokeRect(-2, this.player.radius * 0.42, 6, 4);

    // Amber Anti-Reflective Tactical Ballistic Visor / Goggles
    this.ctx.fillStyle = '#F59E0B';
    this.ctx.shadowColor = '#F59E0B';
    this.ctx.shadowBlur = 5;
    this.ctx.fillRect(this.player.radius * 0.32, -5, 4, 10);
    this.ctx.shadowBlur = 0;

    this.ctx.restore();
  }

  private renderTacticalGunModel(weapon: Weapon | undefined, gunX: number) {
    const type = weapon?.type || 'rifle';
    const isPistol = type === 'pistol';
    const isSniper = type === 'sniper';
    const isShotgun = type === 'shotgun' || type === 'doubleshotgun';
    const isSMG = type === 'smg';
    const isAK = weapon?.id === 'ak47';
    const isMP5 = weapon?.id === 'mp5sd';

    const atts = weapon?.attachments;
    const optic = atts?.optic || (isSniper ? 'optic_sniper' : 'optic_none');
    const muzzle = atts?.muzzle || (isMP5 ? 'muzzle_suppressor' : 'muzzle_none');
    const underbarrel = atts?.underbarrel || 'grip_none';
    const magazine = atts?.magazine || 'mag_none';

    let barrelLen = 22;
    let barrelW = 6;

    if (isPistol) {
      barrelLen = 14;
      barrelW = 5;
    } else if (isSniper) {
      barrelLen = 36;
      barrelW = 6.5;
    } else if (isShotgun) {
      barrelLen = 26;
      barrelW = 8;
    } else if (isSMG) {
      barrelLen = 18;
      barrelW = 5.5;
    }

    // Receiver Body
    this.ctx.fillStyle = '#161E28'; // Tactical matte black gunmetal
    this.ctx.fillRect(gunX, -barrelW / 2, barrelLen, barrelW);

    // Magazine
    if (magazine === 'mag_drum') {
      // High-capacity Drum Magazine
      this.ctx.fillStyle = '#1E293B';
      this.ctx.beginPath();
      this.ctx.arc(gunX + 7, 4, 6.5, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.strokeStyle = '#334155';
      this.ctx.lineWidth = 1;
      this.ctx.stroke();
    } else if (magazine === 'mag_extended') {
      // Extended Magazine
      this.ctx.fillStyle = '#1E293B';
      this.ctx.fillRect(gunX + 4, 1, 6, 12);
      this.ctx.strokeStyle = '#334155';
      this.ctx.lineWidth = 0.8;
      this.ctx.strokeRect(gunX + 4, 1, 6, 12);
    } else if (isAK) {
      // Curved banana magazine
      this.ctx.fillStyle = '#4A3525';
      this.ctx.fillRect(gunX + 4, 1, 7, 8);
    } else if (isMP5) {
      // Curved 9mm magazine
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(gunX + 3, 1, 5, 7);
    } else if (!isPistol) {
      // STANAG 5.56 straight mag
      this.ctx.fillStyle = '#334155';
      this.ctx.fillRect(gunX + 5, 1, 6, 6);
    }

    // Underbarrel / Grip
    if (underbarrel === 'grip_vertical') {
      // KAC Vertical Foregrip
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(gunX + barrelLen * 0.45, 1, 4, 8);
      this.ctx.strokeStyle = '#334155';
      this.ctx.lineWidth = 0.8;
      this.ctx.strokeRect(gunX + barrelLen * 0.45, 1, 4, 8);
    } else if (underbarrel === 'grip_angled') {
      // Magpul AFG Angled Grip
      this.ctx.fillStyle = '#1E293B';
      this.ctx.beginPath();
      this.ctx.moveTo(gunX + barrelLen * 0.35, 1);
      this.ctx.lineTo(gunX + barrelLen * 0.65, 1);
      this.ctx.lineTo(gunX + barrelLen * 0.55, 6);
      this.ctx.closePath();
      this.ctx.fill();
    } else if (underbarrel === 'grip_laser') {
      // PEQ-15 Tactical Laser Unit
      this.ctx.fillStyle = '#3E3428'; // Desert Tan / Tactical Earth
      this.ctx.fillRect(gunX + barrelLen * 0.4, 2, 8, 4);
      this.ctx.fillStyle = '#EF4444'; // Laser diode
      this.ctx.fillRect(gunX + barrelLen * 0.4 + 6, 2, 2, 4);
    }

    // Muzzle Attachment (Suppressor / Compensator / Extender / Flash Hider)
    if (muzzle === 'muzzle_suppressor' || isMP5 || weapon?.id === 'vss') {
      // Tactical Suppressor (Cylindrical with ribbed texture)
      this.ctx.fillStyle = '#1E293B';
      this.ctx.fillRect(gunX + barrelLen - 2, -barrelW * 0.7, 14, barrelW * 1.4);
      this.ctx.strokeStyle = '#334155';
      this.ctx.lineWidth = 0.8;
      this.ctx.strokeRect(gunX + barrelLen - 2, -barrelW * 0.7, 14, barrelW * 1.4);
    } else if (muzzle === 'muzzle_comp') {
      // Heavy Compensator with gas port vents
      this.ctx.fillStyle = '#334155';
      this.ctx.fillRect(gunX + barrelLen, -barrelW / 2 - 1, 6, barrelW + 2);
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(gunX + barrelLen + 2, -barrelW / 2 - 1, 2, barrelW + 2);
    } else if (muzzle === 'muzzle_extender') {
      // Rifled Barrel Extender
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(gunX + barrelLen, -barrelW * 0.35, 11, barrelW * 0.7);
    } else {
      // Standard Birdcage flash hider
      this.ctx.fillStyle = '#334155';
      this.ctx.fillRect(gunX + barrelLen, -barrelW / 2 + 1, 4, barrelW - 2);
    }

    // Optic (Sniper Scope / ACOG / Holo / Red Dot / Iron Sights)
    if (optic === 'optic_sniper' || isSniper) {
      // 8x Telescopic Sniper Scope
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(gunX + 2, -barrelW / 2 - 5, 18, 4);
      // Elevation / Windage adjustment turrets
      this.ctx.fillStyle = '#334155';
      this.ctx.fillRect(gunX + 9, -barrelW / 2 - 7, 3, 2);
      // Lens glint
      this.ctx.fillStyle = '#A855F7';
      this.ctx.fillRect(gunX + 18, -barrelW / 2 - 5, 2, 4);
    } else if (optic === 'optic_acog') {
      // Trijicon ACOG 4x Prism Scope
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(gunX + 4, -barrelW / 2 - 4, 12, 4);
      // Fiber optic illumination bar on top
      this.ctx.fillStyle = '#F59E0B';
      this.ctx.fillRect(gunX + 6, -barrelW / 2 - 5, 8, 1.5);
    } else if (optic === 'optic_g33_hybrid' || optic === 'optic_holo_g33') {
      // EOTech EXPS3 + G33 Flip Magnifier Combo (Dual Optics)
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(gunX + 2, -barrelW / 2 - 4.5, 7, 4); // G33 flip magnifier
      this.ctx.fillRect(gunX + 10, -barrelW / 2 - 4, 8, 4); // EOTech EXPS3
      this.ctx.fillStyle = '#38BDF8';
      this.ctx.fillRect(gunX + 1.5, -barrelW / 2 - 4, 1.5, 3);
      this.ctx.fillStyle = '#EF4444';
      this.ctx.fillRect(gunX + 15, -barrelW / 2 - 4, 2, 3);
    } else if (optic === 'optic_holo') {
      // EOTech Holographic Sight
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(gunX + 4, -barrelW / 2 - 4, 9, 4);
      this.ctx.fillStyle = '#EF4444'; // Center holo emitter
      this.ctx.fillRect(gunX + 8, -barrelW / 2 - 4, 2, 3);
    } else if (optic === 'optic_reddot') {
      // Micro Red Dot Reflex
      this.ctx.fillStyle = '#0F172A';
      this.ctx.fillRect(gunX + 4, -barrelW / 2 - 3, 6, 3);
      this.ctx.fillStyle = '#EF4444'; // Red dot emitter
      this.ctx.fillRect(gunX + 8, -barrelW / 2 - 3, 2, 3);
    } else if (!isPistol) {
      // Standard Iron Sights (rear notch and front post)
      this.ctx.fillStyle = '#334155';
      this.ctx.fillRect(gunX + 3, -barrelW / 2 - 2, 2, 2);
      this.ctx.fillRect(gunX + barrelLen - 3, -barrelW / 2 - 2, 2, 2);
    }

    // Tactical Flashlight attached to side rail
    this.ctx.fillStyle = '#1E293B';
    this.ctx.fillRect(gunX + barrelLen * 0.5, -barrelW / 2 - 4, 7, 3);
    // Glowing lens emitter
    this.ctx.fillStyle = '#E0F2FE';
    this.ctx.shadowColor = '#38BDF8';
    this.ctx.shadowBlur = 6;
    this.ctx.fillRect(gunX + barrelLen * 0.5 + 6, -barrelW / 2 - 4, 2, 3);
    this.ctx.shadowBlur = 0;
  }

  private renderPickup(p: Pickup) {
    this.ctx.save();
    this.ctx.translate(p.x, p.y);

    let color = '#38BDF8';
    let label = 'A';
    if (p.type === 'health') {
      color = '#10B981';
      label = '+';
    } else if (p.type === 'shield') {
      color = '#06B6D4';
      label = 'S';
    } else if (p.type === 'overdrive') {
      color = '#F59E0B';
      label = '★';
    } else if (p.type === 'credit') {
      color = '#FBBF24';
      label = '$';
    }

    this.ctx.beginPath();
    this.ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    this.ctx.fillStyle = color;
    this.ctx.shadowColor = color;
    this.ctx.shadowBlur = 8;
    this.ctx.fill();
    this.ctx.shadowBlur = 0;

    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = 'bold 12px sans-serif';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(label, 0, 0);

    this.ctx.restore();
  }

  private renderCrosshair() {
    this.ctx.save();
    const x = this.mouseX;
    const y = this.mouseY;

    const weapon = this.getActiveWeapon();
    const stats = weapon ? getModifiedWeaponStats(weapon) : null;
    const optic = weapon?.attachments?.optic || (weapon?.type === 'sniper' ? 'optic_sniper' : 'optic_none');
    const isAiming = !!this.player.isAiming;

    if (isAiming) {
      if (optic === 'optic_sniper' || weapon?.type === 'sniper') {
        // --- 8x VORTEX MIL-SPEC TELESCOPIC SNIPER SCOPE ---
        const scopeRadius = Math.min(this.canvas.width, this.canvas.height) * 0.44;

        // 1. Dark outer blindfold / scope housing
        this.ctx.fillStyle = 'rgba(2, 6, 23, 0.96)';
        this.ctx.beginPath();
        this.ctx.rect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.arc(x, y, scopeRadius, 0, Math.PI * 2, true);
        this.ctx.fill();

        // 2. Heavy steel ocular bezel ring
        this.ctx.strokeStyle = '#0F172A';
        this.ctx.lineWidth = 16;
        this.ctx.beginPath();
        this.ctx.arc(x, y, scopeRadius + 8, 0, Math.PI * 2);
        this.ctx.stroke();

        // 3. Multi-coated anti-reflection purple lens ring
        this.ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
        this.ctx.lineWidth = 2.5;
        this.ctx.beginPath();
        this.ctx.arc(x, y, scopeRadius - 1, 0, Math.PI * 2);
        this.ctx.stroke();

        // 4. Mil-dot crosshair lines
        this.ctx.strokeStyle = '#0F172A';
        this.ctx.lineWidth = 1.4;
        this.ctx.beginPath();
        this.ctx.moveTo(x - scopeRadius, y);
        this.ctx.lineTo(x + scopeRadius, y);
        this.ctx.moveTo(x, y - scopeRadius);
        this.ctx.lineTo(x, y + scopeRadius);
        this.ctx.stroke();

        // 5. Precision mil-hash ticks & elevation graduations
        this.ctx.strokeStyle = '#EF4444';
        this.ctx.lineWidth = 1.2;
        for (let offset = -scopeRadius + 35; offset <= scopeRadius - 35; offset += 36) {
          if (Math.abs(offset) < 14) continue;
          this.ctx.beginPath();
          this.ctx.moveTo(x + offset, y - 4);
          this.ctx.lineTo(x + offset, y + 4);
          this.ctx.moveTo(x - 4, y + offset);
          this.ctx.lineTo(x + 4, y + offset);
          this.ctx.stroke();
        }

        // 6. Center illuminated green cross & dot
        this.ctx.fillStyle = '#10B981';
        this.ctx.shadowColor = '#10B981';
        this.ctx.shadowBlur = 8;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        this.ctx.fill();

        // Crosshair center micro-cross
        this.ctx.strokeStyle = '#10B981';
        this.ctx.lineWidth = 1.2;
        this.ctx.beginPath();
        this.ctx.moveTo(x - 8, y);
        this.ctx.lineTo(x + 8, y);
        this.ctx.moveTo(x, y - 8);
        this.ctx.lineTo(x, y + 8);
        this.ctx.stroke();
        this.ctx.shadowBlur = 0;

        // 7. Tactical Scope HUD Information
        this.ctx.fillStyle = '#38BDF8';
        this.ctx.font = 'bold 11px "Chakra Petch", monospace';
        this.ctx.fillText('8.0x VORTEX TACTICAL', x - scopeRadius + 24, y - scopeRadius + 32);
        this.ctx.fillText('CAL: .408 / .338 MAG', x + scopeRadius - 135, y - scopeRadius + 32);
        this.ctx.fillStyle = '#94A3B8';
        this.ctx.font = '10px "Chakra Petch", monospace';
        this.ctx.fillText('STADIA RANGE: 800M', x - scopeRadius + 24, y + scopeRadius - 24);
        this.ctx.fillText('LEVEL: [ 0.0° ]', x + scopeRadius - 110, y + scopeRadius - 24);
      } else if (optic === 'optic_acog') {
        // --- TRIJICON ACOG 4x PRISM SCOPE ---
        const acogRadius = Math.min(this.canvas.width, this.canvas.height) * 0.38;

        // Outer prism vignette
        this.ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
        this.ctx.beginPath();
        this.ctx.rect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.arc(x, y, acogRadius, 0, Math.PI * 2, true);
        this.ctx.fill();

        // Prism housing ring
        this.ctx.strokeStyle = '#1E293B';
        this.ctx.lineWidth = 10;
        this.ctx.beginPath();
        this.ctx.arc(x, y, acogRadius + 5, 0, Math.PI * 2);
        this.ctx.stroke();

        // Illuminated Red Chevron (^)
        this.ctx.strokeStyle = '#EF4444';
        this.ctx.shadowColor = '#EF4444';
        this.ctx.shadowBlur = 10;
        this.ctx.lineWidth = 2.4;
        this.ctx.beginPath();
        this.ctx.moveTo(x - 7, y + 6);
        this.ctx.lineTo(x, y - 3);
        this.ctx.lineTo(x + 7, y + 6);
        this.ctx.stroke();

        // BDC (Bullet Drop Compensator) vertical post & hash lines
        this.ctx.lineWidth = 1.2;
        this.ctx.beginPath();
        this.ctx.moveTo(x, y + 7);
        this.ctx.lineTo(x, y + 65);
        this.ctx.stroke();

        this.ctx.fillRect(x - 9, y + 22, 18, 1.4);
        this.ctx.fillRect(x - 13, y + 42, 26, 1.4);
        this.ctx.fillRect(x - 7, y + 60, 14, 1.4);

        this.ctx.fillStyle = '#EF4444';
        this.ctx.font = 'bold 9px "Chakra Petch", monospace';
        this.ctx.fillText('4', x + 16, y + 25);
        this.ctx.fillText('6', x + 19, y + 45);
        this.ctx.fillText('ACOG 4X', x - 22, y - 28);
        this.ctx.shadowBlur = 0;
      } else if (optic === 'optic_holo' || optic === 'optic_g33_hybrid' || optic === 'optic_holo_g33') {
        const isHybrid = optic === 'optic_g33_hybrid' || optic === 'optic_holo_g33';
        // --- EOTECH XPS3 HOLOGRAPHIC RETICLE (+ G33 MAGNIFIER) ---
        if (isHybrid) {
          // Circular optical housing ring for 2x magnifier
          this.ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
          this.ctx.lineWidth = 1.5;
          this.ctx.beginPath();
          this.ctx.arc(x, y, 70, 0, Math.PI * 2);
          this.ctx.stroke();

          this.ctx.fillStyle = '#38BDF8';
          this.ctx.font = 'bold 9px "Chakra Petch", monospace';
          this.ctx.fillText('2.0x G33 MAG', x - 26, y - 48);
        }

        this.ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
        this.ctx.shadowColor = '#EF4444';
        this.ctx.shadowBlur = 9;
        this.ctx.lineWidth = 1.8;

        // 68 MOA circle
        this.ctx.beginPath();
        this.ctx.arc(x, y, isHybrid ? 34 : 30, 0, Math.PI * 2);
        this.ctx.stroke();

        // 4 cross quadrants
        const inner = isHybrid ? 26 : 22;
        const outer = isHybrid ? 42 : 36;
        this.ctx.beginPath();
        this.ctx.moveTo(x - outer, y);
        this.ctx.lineTo(x - inner, y);
        this.ctx.moveTo(x + inner, y);
        this.ctx.lineTo(x + outer, y);
        this.ctx.moveTo(x, y - outer);
        this.ctx.lineTo(x, y - inner);
        this.ctx.moveTo(x, y + inner);
        this.ctx.lineTo(x, y + outer);
        this.ctx.stroke();

        // 1 MOA glowing center dot
        this.ctx.fillStyle = '#EF4444';
        this.ctx.beginPath();
        this.ctx.arc(x, y, 2, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.shadowBlur = 0;
      } else if (optic === 'optic_reddot') {
        // --- MICRO RED DOT SIGHT ---
        this.ctx.strokeStyle = 'rgba(30, 41, 59, 0.7)';
        this.ctx.lineWidth = 1.5;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 24, 0, Math.PI * 2);
        this.ctx.stroke();

        // Bright 2 MOA Red Dot
        this.ctx.fillStyle = '#EF4444';
        this.ctx.shadowColor = '#EF4444';
        this.ctx.shadowBlur = 10;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.shadowBlur = 0;
      } else {
        // --- TIGHTENED IRON SIGHTS ---
        this.ctx.strokeStyle = '#F59E0B';
        this.ctx.lineWidth = 1.5;
        const gap = 4;
        const len = 7;
        this.ctx.beginPath();
        this.ctx.moveTo(x - gap - len, y);
        this.ctx.lineTo(x - gap, y);
        this.ctx.moveTo(x + gap, y);
        this.ctx.lineTo(x + gap + len, y);
        this.ctx.moveTo(x, y - gap - len);
        this.ctx.lineTo(x, y - gap);
        this.ctx.moveTo(x, y + gap);
        this.ctx.lineTo(x, y + gap + len);
        this.ctx.stroke();

        this.ctx.beginPath();
        this.ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        this.ctx.fillStyle = '#EF4444';
        this.ctx.fill();
      }
    } else {
      // --- DEFAULT HIP-FIRE DYNAMIC CROSSHAIR ---
      this.ctx.strokeStyle = '#F59E0B';
      this.ctx.lineWidth = 1.5;

      const bloom = (this.player.recoilBloom || 0) * 80;
      const gap = 6 + bloom;
      const len = 8;

      // Crosshair ticks
      this.ctx.beginPath();
      this.ctx.moveTo(x - gap - len, y);
      this.ctx.lineTo(x - gap, y);
      this.ctx.moveTo(x + gap, y);
      this.ctx.lineTo(x + gap + len, y);
      this.ctx.moveTo(x, y - gap - len);
      this.ctx.lineTo(x, y - gap);
      this.ctx.moveTo(x, y + gap);
      this.ctx.lineTo(x, y + gap + len);
      this.ctx.stroke();

      // Center dot
      this.ctx.beginPath();
      this.ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      this.ctx.fillStyle = '#EF4444';
      this.ctx.fill();
    }

    this.ctx.restore();
  }

  private renderTacticalLighting() {
    if (this.lightCanvas.width !== this.canvas.width || this.lightCanvas.height !== this.canvas.height) {
      this.lightCanvas.width = this.canvas.width;
      this.lightCanvas.height = this.canvas.height;
    }

    const lCtx = this.lightCtx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Clear previous mask
    lCtx.clearRect(0, 0, w, h);

    // Deep tactical darkness: when flashlight is on 0.92 alpha, when off 0.97
    const darknessAlpha = this.player.flashlightOn ? 0.92 : 0.97;
    lCtx.fillStyle = `rgba(4, 7, 14, ${darknessAlpha})`;
    lCtx.fillRect(0, 0, w, h);

    // Carve out light shapes with destination-out
    lCtx.globalCompositeOperation = 'destination-out';

    const cx = w / 2;
    const cy = h / 2;
    const screenPx = (this.player.x - this.cameraX - cx) * this.currentZoom + cx;
    const screenPy = (this.player.y - this.cameraY - cy) * this.currentZoom + cy;

    // 1. Ambient personal vision around operator
    const ambRadius = (this.player.flashlightOn ? 120 : 85) * this.currentZoom;
    const ambGrad = lCtx.createRadialGradient(screenPx, screenPy, 15 * this.currentZoom, screenPx, screenPy, ambRadius);
    ambGrad.addColorStop(0, 'rgba(0, 0, 0, 1.0)');
    ambGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.7)');
    ambGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    lCtx.fillStyle = ambGrad;
    lCtx.beginPath();
    lCtx.arc(screenPx, screenPy, ambRadius, 0, Math.PI * 2);
    lCtx.fill();

    // 2. Tactical Flashlight Beam (if flashlight is toggled on)
    if (this.player.flashlightOn) {
      const isADS = !!this.player.isAiming;
      const coneDist = (isADS ? 880 : 660) * this.currentZoom;
      const coneAngle = isADS ? 0.38 : 0.65;
      const pAngle = this.player.angle;

      const coneGrad = lCtx.createRadialGradient(screenPx, screenPy, 25 * this.currentZoom, screenPx, screenPy, coneDist);
      coneGrad.addColorStop(0, 'rgba(0, 0, 0, 1.0)');
      coneGrad.addColorStop(0.45, 'rgba(0, 0, 0, 0.9)');
      coneGrad.addColorStop(0.8, 'rgba(0, 0, 0, 0.45)');
      coneGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      lCtx.fillStyle = coneGrad;
      lCtx.beginPath();
      lCtx.moveTo(screenPx, screenPy);
      lCtx.arc(screenPx, screenPy, coneDist, pAngle - coneAngle / 2, pAngle + coneAngle / 2);
      lCtx.closePath();
      lCtx.fill();
    }

    // 3. Muzzle Flash (lights up the room upon firing)
    if (this.muzzleFlashTimer > 0) {
      const flashRadius = 780 * this.currentZoom;
      const flashGrad = lCtx.createRadialGradient(screenPx, screenPy, 25 * this.currentZoom, screenPx, screenPy, flashRadius);
      flashGrad.addColorStop(0, 'rgba(0, 0, 0, 0.98)');
      flashGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.75)');
      flashGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lCtx.fillStyle = flashGrad;
      lCtx.beginPath();
      lCtx.arc(screenPx, screenPy, flashRadius, 0, Math.PI * 2);
      lCtx.fill();
    }

    // 4. Glowing pickups carving light halos
    for (const p of this.pickups) {
      const sx = (p.x - this.cameraX - cx) * this.currentZoom + cx;
      const sy = (p.y - this.cameraY - cy) * this.currentZoom + cy;
      if (sx >= -60 && sx <= w + 60 && sy >= -60 && sy <= h + 60) {
        const pGrad = lCtx.createRadialGradient(sx, sy, 5, sx, sy, 55 * this.currentZoom);
        pGrad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
        pGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        lCtx.fillStyle = pGrad;
        lCtx.beginPath();
        lCtx.arc(sx, sy, 55 * this.currentZoom, 0, Math.PI * 2);
        lCtx.fill();
      }
    }

    // 5. Bullets carving light trails
    for (const b of this.bullets) {
      const sx = (b.x - this.cameraX - cx) * this.currentZoom + cx;
      const sy = (b.y - this.cameraY - cy) * this.currentZoom + cy;
      if (sx >= -25 && sx <= w + 25 && sy >= -25 && sy <= h + 25) {
        const bGrad = lCtx.createRadialGradient(sx, sy, 2, sx, sy, (b.isExplosive ? 75 : 25) * this.currentZoom);
        bGrad.addColorStop(0, 'rgba(0, 0, 0, 0.7)');
        bGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        lCtx.fillStyle = bGrad;
        lCtx.beginPath();
        lCtx.arc(sx, sy, (b.isExplosive ? 75 : 25) * this.currentZoom, 0, Math.PI * 2);
        lCtx.fill();
      }
    }

    lCtx.globalCompositeOperation = 'source-over';

    // Draw darkness mask onto main screen
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.drawImage(this.lightCanvas, 0, 0);

    // Volumetric flashlight haze & atmospheric motes
    if (this.player.flashlightOn) {
      const isADS = !!this.player.isAiming;
      const coneDist = (isADS ? 880 : 660) * this.currentZoom;
      const coneAngle = isADS ? 0.38 : 0.65;
      const pAngle = this.player.angle;

      const hazeGrad = this.ctx.createRadialGradient(screenPx, screenPy, 10, screenPx, screenPy, coneDist);
      hazeGrad.addColorStop(0, 'rgba(240, 249, 255, 0.22)');
      hazeGrad.addColorStop(0.35, 'rgba(186, 230, 253, 0.10)');
      hazeGrad.addColorStop(0.8, 'rgba(56, 189, 248, 0.03)');
      hazeGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');

      this.ctx.fillStyle = hazeGrad;
      this.ctx.beginPath();
      this.ctx.moveTo(screenPx, screenPy);
      this.ctx.arc(screenPx, screenPy, coneDist, pAngle - coneAngle / 2, pAngle + coneAngle / 2);
      this.ctx.closePath();
      this.ctx.fill();
    }

    // ADS Scope Vignette if aiming with standard or holo
    const currentWep = this.weapons[this.activeWeaponIndex];
    const opticType = currentWep?.attachments?.optic;
    if (this.player.isAiming && opticType !== 'optic_sniper') {
      const vigGrad = this.ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, h * 0.75);
      vigGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vigGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0.35)');
      vigGrad.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
      this.ctx.fillStyle = vigGrad;
      this.ctx.fillRect(0, 0, w, h);
    }

    this.ctx.restore();
  }

  public startLoop() {
    const loop = (timestamp: number) => {
      if (!this.lastTime) this.lastTime = timestamp;
      const dt = Math.min(64, timestamp - this.lastTime);
      this.lastTime = timestamp;

      this.update(dt);
      this.render();

      this.animFrameId = requestAnimationFrame(loop);
    };
    this.animFrameId = requestAnimationFrame(loop);
  }

  public stopLoop() {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  public resize(width: number, height: number) {
    this.canvas.width = width;
    this.canvas.height = height;
    if (this.mouseX === 0 && this.mouseY === 0) {
      this.mouseX = width / 2;
      this.mouseY = height / 2;
    }
  }
}
