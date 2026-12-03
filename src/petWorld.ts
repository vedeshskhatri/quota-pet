import { PetKind, PetMood, SavedPet, SceneKind } from './types';
import { StorageMemento } from './usageLog';

export const PETS_STORAGE_KEY = 'quotaPet.pets';
export const MAX_PETS = 12;

export class PetCollectionStore {
  constructor(private readonly storage: StorageMemento) {}

  getPets(): SavedPet[] {
    const raw = this.storage.get<unknown>(PETS_STORAGE_KEY, null);
    if (!Array.isArray(raw) || raw.length === 0) {
      return [{ id: 'default-sprout', name: 'Sprout', kind: 'sprout' }];
    }
    const valid = raw.filter(
      (item): item is SavedPet =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as SavedPet).id === 'string' &&
        typeof (item as SavedPet).name === 'string' &&
        ((item as SavedPet).kind === 'sprout' ||
          (item as SavedPet).kind === 'bot' ||
          (item as SavedPet).kind === 'owl')
    );
    return valid.length > 0 ? valid : [{ id: 'default-sprout', name: 'Sprout', kind: 'sprout' }];
  }

  async addPet(kind: PetKind, name: string): Promise<SavedPet[]> {
    const current = this.getPets();
    if (current.length >= MAX_PETS) {
      return current;
    }
    const cleanName = name.trim() || kind[0].toUpperCase() + kind.slice(1);
    const next: SavedPet[] = [
      ...current,
      {
        id: `${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name: cleanName.slice(0, 24),
        kind,
      },
    ];
    await this.storage.update(PETS_STORAGE_KEY, next);
    return next;
  }

  async renamePet(id: string, name: string): Promise<SavedPet[]> {
    const cleanName = name.trim();
    if (!cleanName) {
      return this.getPets();
    }
    const next = this.getPets().map((p) => (p.id === id ? { ...p, name: cleanName.slice(0, 24) } : p));
    await this.storage.update(PETS_STORAGE_KEY, next);
    return next;
  }

  async removePet(id: string): Promise<SavedPet[]> {
    const current = this.getPets();
    if (current.length <= 1) {
      return current;
    }
    const next = current.filter((p) => p.id !== id);
    await this.storage.update(PETS_STORAGE_KEY, next);
    return next;
  }
}

export function renderPixelSceneBg(scene: SceneKind): string {
  if (scene === 'farmland') {
    return `
      <svg class="scene-bg" viewBox="0 0 240 112" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
        <!-- Sky & Sun -->
        <rect width="240" height="112" fill="#2c5364" />
        <rect x="0" y="0" width="240" height="36" fill="#3b738f" />
        <rect x="192" y="10" width="14" height="14" fill="#fde047" />
        <rect x="194" y="12" width="10" height="10" fill="#fef08a" />
        <!-- Pixel Clouds -->
        <rect x="22" y="12" width="24" height="6" fill="#f8fafc" opacity="0.85" />
        <rect x="28" y="8" width="12" height="4" fill="#f8fafc" opacity="0.85" />
        <rect x="116" y="18" width="20" height="5" fill="#f8fafc" opacity="0.7" />
        <rect x="120" y="15" width="10" height="3" fill="#f8fafc" opacity="0.7" />
        <!-- Distant Hills -->
        <rect x="0" y="52" width="240" height="14" fill="#3a6b35" />
        <rect x="16" y="46" width="56" height="6" fill="#3a6b35" />
        <rect x="128" y="48" width="72" height="6" fill="#3a6b35" />
        <!-- 3D Isometric Red Barn (left) -->
        <rect x="18" y="38" width="32" height="28" fill="#c94a38" />
        <rect x="50" y="42" width="12" height="24" fill="#8b2e20" />
        <rect x="14" y="34" width="38" height="4" fill="#7c2d12" />
        <rect x="18" y="30" width="30" height="4" fill="#9a3412" />
        <rect x="24" y="26" width="18" height="4" fill="#7c2d12" />
        <rect x="50" y="34" width="14" height="8" fill="#5c1d0c" />
        <rect x="28" y="48" width="12" height="18" fill="#5d3a24" />
        <rect x="30" y="50" width="8" height="16" fill="#7a4e32" />
        <rect x="22" y="42" width="4" height="4" fill="#fde047" />
        <rect x="42" y="42" width="4" height="4" fill="#fde047" />
        <rect x="54" y="48" width="4" height="5" fill="#facc15" opacity="0.7" />
        <!-- 3D Town Cottage (right) -->
        <rect x="162" y="42" width="26" height="24" fill="#e2d5be" />
        <rect x="188" y="46" width="12" height="20" fill="#b5a48b" />
        <rect x="158" y="38" width="32" height="4" fill="#b45309" />
        <rect x="164" y="34" width="22" height="4" fill="#d97706" />
        <rect x="188" y="38" width="14" height="8" fill="#78350f" />
        <rect x="192" y="28" width="4" height="10" fill="#78716c" />
        <rect x="193" y="22" width="3" height="3" fill="#e2e8f0" opacity="0.6" />
        <rect x="167" y="48" width="5" height="6" fill="#fde047" />
        <rect x="177" y="48" width="7" height="18" fill="#6b4423" />
        <!-- 3D Trees -->
        <rect x="86" y="48" width="4" height="18" fill="#6b4423" />
        <rect x="80" y="34" width="16" height="14" fill="#4ade80" />
        <rect x="90" y="36" width="6" height="12" fill="#22c55e" />
        <rect x="83" y="30" width="10" height="4" fill="#4ade80" />
        <rect x="216" y="50" width="4" height="16" fill="#6b4423" />
        <rect x="210" y="38" width="16" height="12" fill="#4ade80" />
        <rect x="220" y="40" width="6" height="10" fill="#16a34a" />
        <!-- Grass & 3D Perspective Town Road -->
        <rect x="0" y="66" width="240" height="18" fill="#5eb84d" />
        <rect x="0" y="84" width="240" height="28" fill="#4f9d40" />
        <polygon points="96,66 138,66 164,112 72,112" fill="#a88b68" />
        <polygon points="102,66 132,66 154,112 82,112" fill="#c2a37d" />
        <!-- Crops & Cobbles -->
        <rect x="16" y="76" width="6" height="6" fill="#f59e0b" />
        <rect x="28" y="76" width="6" height="6" fill="#84cc16" />
        <rect x="40" y="76" width="6" height="6" fill="#f59e0b" />
        <rect x="182" y="78" width="8" height="4" fill="#7c2d12" />
        <rect x="184" y="74" width="4" height="4" fill="#84cc16" />
      </svg>
    `;
  }

  if (scene === 'future') {
    return `
      <svg class="scene-bg" viewBox="0 0 240 112" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
        <rect width="240" height="112" fill="#090d1e" />
        <rect x="0" y="0" width="240" height="58" fill="#111736" />
        <!-- Stars & Crescent Moon -->
        <rect x="16" y="10" width="2" height="2" fill="#7df9ff" />
        <rect x="58" y="18" width="2" height="2" fill="#ff6ec7" />
        <rect x="118" y="8" width="2" height="2" fill="#ffffff" />
        <rect x="168" y="14" width="2" height="2" fill="#7df9ff" />
        <rect x="206" y="10" width="10" height="10" fill="#e0f2fe" />
        <rect x="210" y="10" width="6" height="8" fill="#111736" />
        <!-- 3D Cyber Skyscrapers (left) -->
        <rect x="10" y="28" width="24" height="44" fill="#1e2952" />
        <rect x="34" y="32" width="10" height="40" fill="#121936" />
        <rect x="14" y="34" width="6" height="3" fill="#00e5ff" />
        <rect x="24" y="34" width="6" height="3" fill="#00e5ff" />
        <rect x="14" y="42" width="16" height="3" fill="#ff4ecd" />
        <rect x="14" y="50" width="6" height="3" fill="#00e5ff" />
        <rect x="24" y="50" width="6" height="3" fill="#00e5ff" />
        <rect x="20" y="20" width="2" height="8" fill="#00e5ff" />
        <!-- 3D Midground Tower -->
        <rect x="52" y="38" width="20" height="34" fill="#253163" />
        <rect x="72" y="42" width="8" height="30" fill="#161f42" />
        <rect x="56" y="44" width="12" height="2" fill="#ff4ecd" />
        <rect x="56" y="50" width="12" height="2" fill="#00e5ff" />
        <!-- 3D Cyber Plaza Towers (right) -->
        <rect x="156" y="24" width="28" height="48" fill="#1e2952" />
        <rect x="184" y="28" width="12" height="44" fill="#111833" />
        <rect x="160" y="30" width="20" height="3" fill="#00e5ff" />
        <rect x="160" y="38" width="8" height="3" fill="#ff4ecd" />
        <rect x="172" y="38" width="8" height="3" fill="#ff4ecd" />
        <rect x="160" y="46" width="20" height="3" fill="#00e5ff" />
        <rect x="168" y="16" width="4" height="8" fill="#ff4ecd" />
        <rect x="204" y="36" width="20" height="36" fill="#253163" />
        <rect x="224" y="40" width="8" height="32" fill="#141b3a" />
        <rect x="208" y="44" width="12" height="2" fill="#00e5ff" />
        <!-- 3D Perspective Neon Boulevard -->
        <rect x="0" y="72" width="240" height="40" fill="#0e1326" />
        <rect x="0" y="72" width="240" height="2" fill="#00e5ff" />
        <polygon points="104,74 136,74 172,112 68,112" fill="#18203f" />
        <line x1="120" y1="74" x2="120" y2="112" stroke="#ff4ecd" stroke-width="2" stroke-dasharray="4 4" />
        <rect x="0" y="84" width="240" height="1" fill="#00e5ff" opacity="0.3" />
        <rect x="0" y="96" width="240" height="1" fill="#ff4ecd" opacity="0.3" />
      </svg>
    `;
  }

  // waterlands (3D pixel harbour town)
  return `
    <svg class="scene-bg" viewBox="0 0 240 112" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
      <rect width="240" height="112" fill="#1d4e68" />
      <rect x="0" y="0" width="240" height="52" fill="#286b8a" />
      <!-- Sun & Clouds -->
      <rect x="24" y="10" width="12" height="12" fill="#fef08a" />
      <rect x="110" y="12" width="24" height="5" fill="#e0f2fe" opacity="0.7" />
      <rect x="116" y="9" width="12" height="3" fill="#e0f2fe" opacity="0.7" />
      <!-- 3D Lighthouse (left pier) -->
      <rect x="16" y="58" width="42" height="10" fill="#64748b" />
      <rect x="58" y="60" width="10" height="8" fill="#475569" />
      <rect x="24" y="24" width="14" height="34" fill="#f8fafc" />
      <rect x="38" y="26" width="6" height="32" fill="#cbd5e1" />
      <rect x="24" y="34" width="14" height="6" fill="#ef4444" />
      <rect x="38" y="34" width="6" height="6" fill="#b91c1c" />
      <rect x="26" y="18" width="10" height="6" fill="#fde047" />
      <rect x="22" y="15" width="18" height="3" fill="#334155" />
      <!-- 3D Harbour Cottages (right island) -->
      <rect x="148" y="58" width="84" height="12" fill="#6b8e4e" />
      <rect x="156" y="38" width="28" height="20" fill="#fef3c7" />
      <rect x="184" y="42" width="10" height="16" fill="#d6c598" />
      <rect x="152" y="34" width="34" height="4" fill="#0ea5e9" />
      <rect x="184" y="36" width="12" height="6" fill="#0369a1" />
      <rect x="162" y="44" width="5" height="5" fill="#fde047" />
      <rect x="172" y="46" width="6" height="12" fill="#78350f" />
      <rect x="200" y="42" width="20" height="16" fill="#fed7aa" />
      <rect x="220" y="45" width="8" height="13" fill="#d4a373" />
      <rect x="197" y="38" width="25" height="4" fill="#f97316" />
      <!-- 3D Wooden Dock & Pilings -->
      <rect x="0" y="68" width="240" height="44" fill="#155e75" />
      <polygon points="78,68 140,68 158,92 66,92" fill="#9a6b42" />
      <rect x="66" y="92" width="92" height="5" fill="#6b4423" />
      <rect x="70" y="97" width="4" height="8" fill="#4a2e16" />
      <rect x="110" y="97" width="4" height="8" fill="#4a2e16" />
      <rect x="150" y="97" width="4" height="8" fill="#4a2e16" />
      <!-- Water Shimmer & Lilypad -->
      <rect x="18" y="82" width="20" height="2" fill="#67e8f9" opacity="0.7" />
      <rect x="176" y="84" width="26" height="2" fill="#67e8f9" opacity="0.7" />
      <rect x="34" y="98" width="16" height="4" fill="#4ade80" />
      <rect x="40" y="96" width="4" height="2" fill="#f472b6" />
      <rect x="188" y="96" width="24" height="3" fill="#67e8f9" opacity="0.55" />
    </svg>
  `;
}

export function renderPixelPetSvg(kind: PetKind, mood: PetMood): string {
  const accent =
    mood === 'happy'
      ? '#4ade80'
      : mood === 'tired'
        ? '#facc15'
        : mood === 'asleep'
          ? '#f87171'
          : '#38bdf8';

  const eyes =
    mood === 'asleep'
      ? `<rect x="5" y="9" width="2" height="1" fill="#111827" />
         <rect x="9" y="9" width="2" height="1" fill="#111827" />
         <rect x="12" y="3" width="2" height="1" fill="#cbd5e1" class="pet-zzz" />
         <rect x="14" y="1" width="2" height="1" fill="#cbd5e1" class="pet-zzz" />`
      : mood === 'tired'
        ? `<rect x="5" y="8" width="2" height="1" fill="#111827" />
           <rect x="9" y="8" width="2" height="1" fill="#111827" />
           <rect x="7" y="11" width="2" height="1" fill="#111827" />`
        : mood === 'working'
          ? `<rect x="5" y="8" width="2" height="2" fill="#111827" />
             <rect x="9" y="8" width="2" height="2" fill="#111827" />
             <rect x="7" y="11" width="2" height="1" fill="#111827" />
             <rect x="13" y="3" width="2" height="2" fill="#facc15" class="pet-spark" />`
          : `<rect x="5" y="8" width="2" height="2" fill="#111827" />
             <rect x="9" y="8" width="2" height="2" fill="#111827" />
             <rect x="6" y="11" width="4" height="1" fill="#111827" />`;

  if (kind === 'sprout') {
    return `
      <svg class="pixel-pet mood-${mood}" viewBox="0 0 16 16" width="32" height="32" shape-rendering="crispEdges">
        <!-- Leaf -->
        <rect x="7" y="3" width="2" height="3" fill="${accent}" />
        <rect x="9" y="2" width="3" height="2" fill="${accent}" />
        <rect x="4" y="3" width="3" height="2" fill="${accent}" opacity="0.8" />
        <!-- Body -->
        <rect x="4" y="6" width="8" height="7" fill="#f8fafc" />
        <rect x="3" y="7" width="10" height="5" fill="#f8fafc" />
        <rect x="4" y="5" width="8" height="1" fill="${accent}" />
        <rect x="3" y="6" width="1" height="7" fill="${accent}" />
        <rect x="12" y="6" width="1" height="7" fill="${accent}" />
        <rect x="4" y="13" width="8" height="1" fill="${accent}" />
        <!-- Feet -->
        <rect x="4" y="14" width="2" height="1" fill="${accent}" />
        <rect x="10" y="14" width="2" height="1" fill="${accent}" />
        ${eyes}
      </svg>
    `;
  }

  if (kind === 'bot') {
    return `
      <svg class="pixel-pet mood-${mood}" viewBox="0 0 16 16" width="32" height="32" shape-rendering="crispEdges">
        <!-- Antenna -->
        <rect x="7" y="1" width="2" height="2" fill="${accent}" />
        <rect x="7" y="3" width="2" height="2" fill="#94a3b8" />
        <!-- Chassis -->
        <rect x="3" y="5" width="10" height="8" fill="#cbd5e1" />
        <rect x="4" y="6" width="8" height="6" fill="#e2e8f0" />
        <rect x="2" y="7" width="1" height="4" fill="${accent}" />
        <rect x="13" y="7" width="1" height="4" fill="${accent}" />
        <!-- Feet -->
        <rect x="4" y="13" width="3" height="2" fill="#64748b" />
        <rect x="9" y="13" width="3" height="2" fill="#64748b" />
        ${eyes}
      </svg>
    `;
  }

  // owl
  return `
    <svg class="pixel-pet mood-${mood}" viewBox="0 0 16 16" width="32" height="32" shape-rendering="crispEdges">
      <!-- Ears -->
      <rect x="3" y="3" width="2" height="2" fill="${accent}" />
      <rect x="11" y="3" width="2" height="2" fill="${accent}" />
      <!-- Body -->
      <rect x="3" y="5" width="10" height="8" fill="#a78bfa" />
      <rect x="5" y="7" width="6" height="5" fill="#f8fafc" />
      <rect x="2" y="7" width="1" height="4" fill="${accent}" />
      <rect x="13" y="7" width="1" height="4" fill="${accent}" />
      <!-- Feet -->
      <rect x="5" y="13" width="2" height="2" fill="#f59e0b" />
      <rect x="9" y="13" width="2" height="2" fill="#f59e0b" />
      ${eyes}
    </svg>
  `;
}
