import type { CpuLevel } from "@li4chess/bot";

// These values also identify the original search budgets in saves, replays
// and friend rooms. Keep that mapping stable when changing the menu.
const difficulties = [
  { level: 1, name: "Easy", short: "Easy" },
  { level: 3, name: "Medium", short: "Med" },
  { level: 6, name: "Hard", short: "Hard" },
  { level: 8, name: "Extra Hard", short: "Hard+" },
  { level: 10, name: "Grandmaster", short: "GM" },
] as const satisfies readonly { level: CpuLevel; name: string; short: string }[];

export function difficultyName(level = 3): string {
  return difficulties.find(choice => choice.level === level)?.name ?? `Level ${level}`;
}

export function CpuPlayerLabel({ level = 3 }: { level?: number }) {
  const name = difficultyName(level);
  const short = difficulties.find(choice => choice.level === level)?.short ?? `L${level}`;
  return <>
    <span className="cpu-name">CPU · {name}</span>
    <span className="cpu-short" aria-hidden="true" title={name}>CPU {short}</span>
  </>;
}

export function CpuDifficultySelect({ label, level, onChange }: {
  label: string;
  level: number;
  onChange: (difficulty: CpuLevel) => void;
}) {
  return <select aria-label={label} value={level}
    onChange={event => onChange(Number(event.target.value) as CpuLevel)}>
    {!difficulties.some(choice => choice.level === level) &&
      <option value={level}>{difficultyName(level)} (saved)</option>}
    {difficulties.map(choice => <option key={choice.level} value={choice.level}>{choice.name}</option>)}
  </select>;
}
