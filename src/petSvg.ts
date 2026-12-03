import { PetKind, PetMood } from './types';

function renderEyesAndMouth(mood: PetMood, cxLeft: number, cxRight: number, cy: number): string {
  const midX = (cxLeft + cxRight) / 2;
  switch (mood) {
    case 'happy':
      return `
        <circle cx="${cxLeft}" cy="${cy}" r="3.2" fill="var(--vscode-foreground)" />
        <circle cx="${cxRight}" cy="${cy}" r="3.2" fill="var(--vscode-foreground)" />
        <circle cx="${cxLeft - 1}" cy="${cy - 1}" r="1" fill="var(--vscode-editor-background)" />
        <circle cx="${cxRight - 1}" cy="${cy - 1}" r="1" fill="var(--vscode-editor-background)" />
        <path d="M${midX - 6} ${cy + 6} Q${midX} ${cy + 12} ${midX + 6} ${cy + 6}" fill="none" stroke="var(--vscode-foreground)" stroke-width="2.2" stroke-linecap="round" />
      `;
    case 'tired':
      return `
        <line x1="${cxLeft - 3.5}" y1="${cy}" x2="${cxLeft + 3.5}" y2="${cy}" stroke="var(--vscode-foreground)" stroke-width="2.2" stroke-linecap="round" />
        <line x1="${cxRight - 3.5}" y1="${cy}" x2="${cxRight + 3.5}" y2="${cy}" stroke="var(--vscode-foreground)" stroke-width="2.2" stroke-linecap="round" />
        <line x1="${midX - 5}" y1="${cy + 8}" x2="${midX + 5}" y2="${cy + 8}" stroke="var(--vscode-foreground)" stroke-width="2" stroke-linecap="round" />
      `;
    case 'asleep':
      return `
        <path d="M${cxLeft - 4} ${cy} Q${cxLeft} ${cy + 3.5} ${cxLeft + 4} ${cy}" fill="none" stroke="var(--vscode-foreground)" stroke-width="2.2" stroke-linecap="round" />
        <path d="M${cxRight - 4} ${cy} Q${cxRight} ${cy + 3.5} ${cxRight + 4} ${cy}" fill="none" stroke="var(--vscode-foreground)" stroke-width="2.2" stroke-linecap="round" />
        <circle cx="${midX}" cy="${cy + 8}" r="2.2" fill="var(--vscode-foreground)" />
        <text x="${cxRight + 10}" y="${cy - 10}" font-size="10" font-weight="700" fill="var(--vscode-descriptionForeground)" class="pet-zzz">z</text>
        <text x="${cxRight + 17}" y="${cy - 18}" font-size="12" font-weight="700" fill="var(--vscode-descriptionForeground)" class="pet-zzz">Z</text>
      `;
    case 'working':
      return `
        <path d="M${cxLeft - 3} ${cy - 2} L${cxLeft + 3} ${cy} L${cxLeft - 3} ${cy + 2}" fill="none" stroke="var(--vscode-foreground)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M${cxRight + 3} ${cy - 2} L${cxRight - 3} ${cy} L${cxRight + 3} ${cy + 2}" fill="none" stroke="var(--vscode-foreground)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M${midX - 5} ${cy + 7} Q${midX} ${cy + 10} ${midX + 5} ${cy + 7}" fill="none" stroke="var(--vscode-foreground)" stroke-width="2.2" stroke-linecap="round" />
        <circle cx="${cxRight + 14}" cy="${cy - 12}" r="3.5" fill="none" stroke="var(--vscode-charts-yellow, #cca700)" stroke-width="2" stroke-dasharray="3 2" class="pet-spark" />
      `;
  }
}

export function renderPetSvg(pet: PetKind, mood: PetMood): string {
  const accent =
    mood === 'happy'
      ? 'var(--vscode-charts-green, #388a34)'
      : mood === 'tired'
        ? 'var(--vscode-charts-yellow, #cca700)'
        : mood === 'asleep'
          ? 'var(--vscode-charts-red, #e51400)'
          : 'var(--vscode-charts-blue, #3794ff)';

  if (pet === 'sprout') {
    return `
      <svg class="pet-svg mood-${mood}" viewBox="0 0 120 110" width="108" height="98" aria-label="Sprout pet (${mood})">
        <ellipse cx="60" cy="98" rx="28" ry="5" fill="var(--vscode-panel-border)" opacity="0.45" />
        <path d="M60 32 C60 18 72 10 84 14 C80 26 70 33 60 32 Z" fill="${accent}" opacity="0.9" />
        <path d="M60 34 C58 22 46 16 36 20 C41 31 50 36 60 34 Z" fill="${accent}" opacity="0.72" />
        <rect x="57.5" y="31" width="5" height="12" rx="2.5" fill="${accent}" />
        <rect x="28" y="42" width="64" height="48" rx="24" fill="var(--vscode-editorWidget-background, var(--vscode-sideBar-background))" stroke="${accent}" stroke-width="3" />
        ${renderEyesAndMouth(mood, 48, 72, 63)}
      </svg>
    `;
  }

  if (pet === 'bot') {
    return `
      <svg class="pet-svg mood-${mood}" viewBox="0 0 120 110" width="108" height="98" aria-label="Bot pet (${mood})">
        <ellipse cx="60" cy="98" rx="28" ry="5" fill="var(--vscode-panel-border)" opacity="0.45" />
        <line x1="60" y1="28" x2="60" y2="16" stroke="${accent}" stroke-width="3" stroke-linecap="round" />
        <circle cx="60" cy="14" r="5" fill="${accent}" />
        <rect x="20" y="54" width="8" height="20" rx="4" fill="${accent}" opacity="0.8" />
        <rect x="92" y="54" width="8" height="20" rx="4" fill="${accent}" opacity="0.8" />
        <rect x="28" y="28" width="64" height="60" rx="16" fill="var(--vscode-editorWidget-background, var(--vscode-sideBar-background))" stroke="${accent}" stroke-width="3" />
        <rect x="36" y="40" width="48" height="36" rx="10" fill="var(--vscode-editor-background)" stroke="var(--vscode-panel-border)" stroke-width="1.5" />
        ${renderEyesAndMouth(mood, 49, 71, 55)}
      </svg>
    `;
  }

  // owl
  return `
    <svg class="pet-svg mood-${mood}" viewBox="0 0 120 110" width="108" height="98" aria-label="Owl pet (${mood})">
      <ellipse cx="60" cy="98" rx="28" ry="5" fill="var(--vscode-panel-border)" opacity="0.45" />
      <path d="M34 36 L26 20 L46 28 Z" fill="${accent}" opacity="0.85" />
      <path d="M86 36 L94 20 L74 28 Z" fill="${accent}" opacity="0.85" />
      <ellipse cx="60" cy="60" rx="32" ry="32" fill="var(--vscode-editorWidget-background, var(--vscode-sideBar-background))" stroke="${accent}" stroke-width="3" />
      <circle cx="47" cy="54" r="11" fill="var(--vscode-editor-background)" stroke="var(--vscode-panel-border)" stroke-width="1.5" />
      <circle cx="73" cy="54" r="11" fill="var(--vscode-editor-background)" stroke="var(--vscode-panel-border)" stroke-width="1.5" />
      ${renderEyesAndMouth(mood, 47, 73, 54)}
    </svg>
  `;
}
