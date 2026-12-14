export type GameMode = 'SURVIVAL' | 'RANGE';

export type GameStatus = 'TITLE' | 'PLAYING' | 'WAVE_CLEAR' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';

export interface Weapon {
  id: string;
  name: string;
  nameEn: string;
  type:
    | 'pistol'
    | 'rifle'
    | 'shotgun'
    | 'sniper'
    | 'smg'
    | 'grenade'
    | 'revolver'
    | 'minigun'
    | 'plasma'
    | 'doubleshotgun';
  damage: number;
  fireRate: number; // ms between shots
  spread: number; // in radians
  bulletSpeed: number;
  bulletCount: number; // e.g. 6 for shotgun
  magSize: number;
  currentMag: number;
  reserveAmmo: number;
  maxReserve: number;
  reloadTime: number; // ms
  pierce: number;
  knockback: number;
  bulletColor: string;
  bulletRadius: number;
  explosionRadius?: number;
  unlocked: boolean;
  cost: number;
  upgradeLevel: number;
  description: string;
  hasChamber?: boolean;
  inChamber?: boolean;
  fireMode?: 'SEMI' | 'AUTO';
  recoil?: number;
  stability?: number;
  weight?: number;
  attachments?: WeaponAttachmentsState;
}

export type AttachmentSlot = 'optic' | 'muzzle' | 'underbarrel' | 'magazine';

export interface WeaponAttachment {
  id: string;
  slot: AttachmentSlot;
  name: string;
  nameEn: string;
  description: string;
  cost: number;
  damageBonus?: number;
  spreadMult?: number;
  recoilMult?: number;
  reloadTimeMult?: number;
  magSizeBonus?: number;
  bulletSpeedMult?: number;
  zoomFactor?: number;
  hasSilencer?: boolean;
  hasLaser?: boolean;
}

export interface WeaponAttachmentsState {
  optic?: string;
  muzzle?: string;
  underbarrel?: string;
  magazine?: string;
}

export interface Player {
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldRegenTimer: number;
  speed: number;
  angle: number; // in radians
  isDashing: boolean;
  dashTimer: number;
  dashCooldown: number;
  dashCooldownTimer: number;
  dashVx: number;
  dashVy: number;
  credits: number;
  score: number;
  kills: number;
  headshots: number;
  combo: number;
  comboTimer: number;
  isAiming?: boolean; // Right-click ADS
  flashlightOn?: boolean; // F key flashlight
  recoilBloom?: number; // Dynamic crosshair bloom
  walkCycle?: number; // Footstep stride animation
  recoilKick?: number; // Gun recoil offset
  isWalking?: boolean;
  unlockedAttachments?: string[];
}

export interface Obstacle {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  type: 'wall' | 'pillar' | 'crate' | 'barrel' | 'server' | 'container' | 'sandbag';
  hp?: number;
  maxHp?: number;
  isDestructible?: boolean;
  color?: string;
  name?: string;
}

export interface Bullet {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  damage: number;
  pierce: number;
  knockback: number;
  isPlayer: boolean;
  distanceTraveled: number;
  maxDistance: number;
  isExplosive?: boolean;
  explosionRadius?: number;
}

export interface Enemy {
  id: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  angle: number;
  color: string;
  type: 'crawler' | 'soldier' | 'brute' | 'sniper' | 'boss';
  typeName: string;
  damage: number;
  attackCooldown: number;
  attackTimer: number;
  scoreValue: number;
  creditValue: number;
  shootRange?: number;
  shield?: number;
  walkCycle?: number;
}

export interface Target {
  id: number;
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  points: number;
  timer: number;
  maxTime: number;
  isHit: boolean;
  hitZone?: 'bullseye' | 'inner' | 'outer';
  type: 'static' | 'moving' | 'hostile';
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  drag?: number;
}

export interface ShellCasing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface DamageNumber {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  isCrit: boolean;
  timer: number;
}

export interface Pickup {
  id: number;
  x: number;
  y: number;
  type: 'health' | 'ammo' | 'shield' | 'overdrive' | 'credit';
  value: number;
  radius: number;
  timer: number;
}

export interface UpgradeOption {
  id: string;
  title: string;
  description: string;
  cost: number;
  level: number;
  maxLevel: number;
  apply: (player: Player, weapons: Weapon[]) => void;
}
