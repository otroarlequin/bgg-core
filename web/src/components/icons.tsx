import type { ReactNode } from "react";

function Icon({
  children,
  className = "h-4 w-4",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function BoxIcon() {
  return (
    <Icon>
      <path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Z" />
      <path d="M12 12v8" />
      <path d="M4 8.5 12 12l8-3.5" />
    </Icon>
  );
}

export function LayersIcon() {
  return (
    <Icon>
      <path d="m12 4 8 4-8 4-8-4 8-4Z" />
      <path d="m4 12 8 4 8-4" />
      <path d="m4 16 8 4 8-4" />
    </Icon>
  );
}

export function PlayIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="8" />
      <path d="M10 9.5v5l4.5-2.5L10 9.5Z" />
    </Icon>
  );
}

export function DiceIcon() {
  return (
    <Icon>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" />
    </Icon>
  );
}

export function RepeatIcon() {
  return (
    <Icon>
      <path d="M17 3v4h-4" />
      <path d="M7 21v-4h4" />
      <path d="M20 11a8 8 0 0 0-13.5-4.5L3 10" />
      <path d="M4 13a8 8 0 0 0 13.5 4.5L21 14" />
    </Icon>
  );
}

export function StarIcon() {
  return (
    <Icon>
      <path d="m12 4 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 9.3l5-.7L12 4Z" />
    </Icon>
  );
}

export function WeightIcon() {
  return (
    <Icon>
      <path d="M8 8h8l2 11H6L8 8Z" />
      <path d="M9.5 8a2.5 2.5 0 0 1 5 0" />
    </Icon>
  );
}

export function ClockIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4.5l3 1.5" />
    </Icon>
  );
}

export function CalendarIcon() {
  return (
    <Icon>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16" />
    </Icon>
  );
}

export function LanguageIcon() {
  return (
    <Icon>
      <path d="M5 6h9" />
      <path d="M9.5 6c0 6-3 10-6 12" />
      <path d="M7 12h7" />
      <path d="m14 18 3-8 3 8" />
      <path d="M15.2 15.5h3.6" />
    </Icon>
  );
}

export function RankIcon() {
  return (
    <Icon>
      <path d="M5 19V10" />
      <path d="M12 19V5" />
      <path d="M19 19v-7" />
    </Icon>
  );
}

export function PersonIcon() {
  return (
    <Icon>
      <circle cx="12" cy="8" r="3" />
      <path d="M5.5 19a6.5 6.5 0 0 1 13 0" />
    </Icon>
  );
}

export function PeopleIcon() {
  return (
    <Icon>
      <circle cx="9" cy="8" r="2.5" />
      <circle cx="16" cy="9" r="2" />
      <path d="M4.5 18.5a4.5 4.5 0 0 1 9 0" />
      <path d="M13.5 18.5a3.8 3.8 0 0 1 6 0" />
    </Icon>
  );
}

export function BuildingIcon() {
  return (
    <Icon>
      <path d="M5 20V6l7-2 7 2v14" />
      <path d="M9 10h.01M12 10h.01M15 10h.01M9 14h.01M12 14h.01M15 14h.01" />
      <path d="M10 20v-3h4v3" />
    </Icon>
  );
}

export function TagIcon() {
  return (
    <Icon>
      <path d="M4 12V5h7l9 9-7 7-9-9Z" />
      <path d="M8 8h.01" />
    </Icon>
  );
}

export function GearIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 4v2.2M12 17.8V20M4 12h2.2M17.8 12H20M6.3 6.3l1.6 1.6M16.1 16.1l1.6 1.6M17.7 6.3l-1.6 1.6M7.9 16.1l-1.6 1.6" />
    </Icon>
  );
}

export function GridIcon() {
  return (
    <Icon>
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="4" width="7" height="7" rx="1" />
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </Icon>
  );
}

export function FlagIcon() {
  return (
    <Icon>
      <path d="M6 20V5" />
      <path d="M6 5h10l-2 3.5L16 12H6" />
    </Icon>
  );
}

export function FlameIcon() {
  return (
    <Icon>
      <path d="M12 20c3.5 0 6-2.4 6-5.6 0-3.4-2.6-5.3-3.4-8.4-1.6 1.6-2.2 3.2-2.2 4.6-1.2-.6-2-1.8-2.2-3.6C8.4 8.6 6 11 6 14.4 6 17.6 8.5 20 12 20Z" />
    </Icon>
  );
}

export function PinIcon() {
  return (
    <Icon>
      <path d="M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z" />
      <circle cx="12" cy="11" r="2" />
    </Icon>
  );
}

export function HomeIcon() {
  return (
    <Icon>
      <path d="m4 11 8-7 8 7" />
      <path d="M6.5 10.5V20h11v-9.5" />
    </Icon>
  );
}

export function SparkIcon() {
  return (
    <Icon>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
      <path d="m6.5 6.5 2.5 2.5M15 15l2.5 2.5M17.5 6.5 15 9M9 15l-2.5 2.5" />
    </Icon>
  );
}

export function ShelfIcon() {
  return (
    <Icon>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
      <path d="M7 7v10M12 7v10M17 7v10" />
    </Icon>
  );
}

export function SwapIcon() {
  return (
    <Icon>
      <path d="M7 7h11l-3-3" />
      <path d="M17 17H6l3 3" />
    </Icon>
  );
}

export function TrophyIcon() {
  return (
    <Icon>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H5.5A2.5 2.5 0 0 0 8 9.5" />
      <path d="M16 6h2.5A2.5 2.5 0 0 1 16 9.5" />
      <path d="M12 13v3" />
      <path d="M9 20h6" />
      <path d="M10 16h4v4h-4z" />
    </Icon>
  );
}

export function HashIcon() {
  return (
    <Icon>
      <path d="M9 5 7 19" />
      <path d="M17 5l-2 14" />
      <path d="M5 9h15" />
      <path d="M4 15h15" />
    </Icon>
  );
}

export function FilterIcon() {
  return (
    <Icon>
      <path d="M4 6h16" />
      <path d="M7 12h10" />
      <path d="M10 18h4" />
    </Icon>
  );
}

export function SettingsIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 4v2.2M12 17.8V20M4 12h2.2M17.8 12H20M6.3 6.3l1.6 1.6M16.1 16.1l1.6 1.6M17.7 6.3l-1.6 1.6M7.9 16.1l-1.6 1.6" />
    </Icon>
  );
}

export function BellIcon() {
  return (
    <Icon>
      <path d="M6 16h12l-1.2-2.2V10a4.8 4.8 0 1 0-9.6 0v3.8L6 16Z" />
      <path d="M10 18a2 2 0 0 0 4 0" />
    </Icon>
  );
}

export function TerminalIcon() {
  return (
    <Icon>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <path d="m7 10 3 2.5L7 15" />
      <path d="M12 15h5" />
    </Icon>
  );
}

export function CartIcon() {
  return (
    <Icon>
      <path d="M3 5h2l2.5 11h10l2-7H8" />
      <path d="M10 19h.01M17 19h.01" />
    </Icon>
  );
}

export function CompareIcon() {
  return (
    <Icon>
      <rect x="3" y="4" width="7" height="16" rx="1.5" />
      <rect x="14" y="4" width="7" height="16" rx="1.5" />
    </Icon>
  );
}

export function StoreIcon() {
  return (
    <Icon>
      <path d="M4 10 6 5h12l2 5" />
      <path d="M5 10v9h14v-9" />
      <path d="M10 19v-5h4v5" />
    </Icon>
  );
}

export function HeartIcon() {
  return (
    <Icon>
      <path d="M12 19s-7-4.4-7-9a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 4.6-7 9-7 9Z" />
    </Icon>
  );
}
