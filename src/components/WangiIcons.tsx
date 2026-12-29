interface IconProps {
  className?: string;
}

/** Exact Material-style asymmetric 4-tile dashboard icon (Home) */
export function IconHome({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <rect x="3" y="3" width="8" height="10" rx="2" />
      <rect x="13" y="3" width="8" height="6" rx="2" />
      <rect x="13" y="11" width="8" height="10" rx="2" />
      <rect x="3" y="15" width="8" height="6" rx="2" />
    </svg>
  );
}

/** Solid filled account_balance_wallet icon (Dompet) */
export function IconWallet({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-1h-5a3 3 0 0 1 0-6h5V6a2 2 0 0 0-2-2Z" />
      <path d="M15 12a2 2 0 0 0 0 4h6v-4h-6Zm1.25 2.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z" />
    </svg>
  );
}

/** Solid filled receipt icon with zig-zag bottom (Catat) */
export function IconReceipt({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5 2.75a.75.75 0 0 1 1.2-.6l1.55 1.16 1.65-1.24a.75.75 0 0 1 .9 0l1.7 1.27 1.7-1.27a.75.75 0 0 1 .9 0l1.65 1.24 1.55-1.16a.75.75 0 0 1 1.2.6v18.5a.75.75 0 0 1-1.2.6l-1.55-1.16-1.65 1.24a.75.75 0 0 1-.9 0l-1.7-1.27-1.7 1.27a.75.75 0 0 1-.9 0l-1.65-1.24-1.55 1.16a.75.75 0 0 1-1.2-.6V2.75Zm3 5.25a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1Zm0 4a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1Zm1 3a1 1 0 1 0 0 2h4a1 1 0 1 0 0-2H9Z"
      />
    </svg>
  );
}

/** Solid filled calendar icon (Tagihan / Period / .ics / Tanggal) */
export function IconCalendar({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a2.5 2.5 0 0 1 2.5 2.5v13A2.5 2.5 0 0 1 19 22H5a2.5 2.5 0 0 1-2.5-2.5v-13A2.5 2.5 0 0 1 5 4h1V3a1 1 0 0 1 1-1Zm-2.5 8v9.5a.5.5 0 0 0 .5.5h14a.5.5 0 0 0 .5-.5V10h-15Z" />
      <rect x="6.5" y="12.5" width="3" height="3" rx="0.7" opacity="0.95" />
      <rect x="10.5" y="12.5" width="3" height="3" rx="0.7" opacity="0.95" />
    </svg>
  );
}

/** Solid filled piggy bank icon (Nabung) */
export function IconPiggy({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.83 7.5h-1.1c-.46-.68-1.08-1.26-1.81-1.7l.48-1.45a.75.75 0 0 0-.71-.99h-1.3c-.43 0-.84.19-1.12.52L13.4 4.88A8.1 8.1 0 0 0 11 4.5c-3.87 0-7 2.69-7 6 0 1.44.58 2.75 1.56 3.79V18a1.5 1.5 0 0 0 1.5 1.5h1.5a1.5 1.5 0 0 0 1.44-1.08l.25-.92h2.5l.25.92A1.5 1.5 0 0 0 14.44 19.5h1.5A1.5 1.5 0 0 0 17.44 18v-2.1c.59-.51 1.07-1.12 1.4-1.8h1.16A1.5 1.5 0 0 0 21.5 12.6V9.17A1.67 1.67 0 0 0 19.83 7.5Zm-4.08 3.25a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
      <path d="M2.5 9.5a1.25 1.25 0 0 1 1.56-1.21l.44 1.69a1.25 1.25 0 0 1-2-.48Z" opacity="0.85" />
    </svg>
  );
}

/** Solid filled handshake icon (Piutang) */
export function IconHandshake({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.22 19.85c-.18.18-.5.21-.71 0-.18-.18-.21-.5 0-.71l3.39-3.39-1.41-1.41-3.39 3.39c-.18.18-.5.21-.71 0-.18-.18-.21-.5 0-.71l3.39-3.39-1.41-1.41-3.39 3.39c-.18.18-.5.21-.71 0-.18-.18-.21-.5 0-.71l3.39-3.39-1.42-1.42-3.39 3.39c-.18.18-.5.21-.71 0-.18-.18-.21-.5 0-.71l3.39-3.39a.996.996 0 0 0 0-1.41l-.71-.71L4 12.17l-.89-.89a3 3 0 0 1 0-4.24l2.12-2.12a3 3 0 0 1 4.24 0l1.18 1.18a3 3 0 0 1 2.12-.88h.71l1.29-1.29a3 3 0 0 1 4.24 0l2.12 2.12a3 3 0 0 1 0 4.24l-8.91 9.56Z" />
    </svg>
  );
}

/** Solid filled eye-off icon */
export function IconEyeOff({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M3.28 2.22a.75.75 0 0 0-1.06 1.06l2.43 2.43A11.8 11.8 0 0 0 1.46 11.5a1 1 0 0 0 0 1C3.3 16.4 7.36 19 12 19c1.9 0 3.71-.43 5.31-1.2l3.41 3.42a.75.75 0 1 0 1.06-1.06l-18.5-18.5Zm6.05 8.17 4.28 4.28a3.25 3.25 0 0 1-4.28-4.28Z" />
      <path d="M12 5c-1.15 0-2.26.17-3.3.48l2.58 2.58A3.25 3.25 0 0 1 15.25 12l3.52 3.52a11.77 11.77 0 0 0 3.77-3.02 1 1 0 0 0 0-1C20.7 7.6 16.64 5 12 5Z" />
    </svg>
  );
}

/** Solid filled eye icon */
export function IconEye({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 5C7.36 5 3.3 7.6 1.46 11.5a1 1 0 0 0 0 1C3.3 16.4 7.36 19 12 19s8.7-2.6 10.54-6.5a1 1 0 0 0 0-1C20.7 7.6 16.64 5 12 5Zm0 10.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}

/** Solid filled rounded gear icon */
export function IconGear({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M19.43 12.98c.04-.32.07-.64.07-.98s-.03-.66-.07-.98l2.11-1.65a.5.5 0 0 0 .12-.64l-2-3.46a.5.5 0 0 0-.61-.22l-2.49 1a7.3 7.3 0 0 0-1.69-.98l-.38-2.65A.49.49 0 0 0 14 2h-4a.49.49 0 0 0-.49.42l-.38 2.65c-.61.25-1.17.59-1.69.98l-2.49-1a.49.49 0 0 0-.61.22l-2 3.46a.49.49 0 0 0 .12.64l2.11 1.65c-.04.32-.07.65-.07.98s.03.66.07.98l-2.11 1.65a.5.5 0 0 0-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1c.52.4 1.08.73 1.69.98l.38 2.65c.05.24.25.42.49.42h4c.24 0 .44-.18.49-.42l.38-2.65c.61-.25 1.17-.59 1.69-.98l2.49 1c.23.09.49 0 .61-.22l2-3.46a.49.49 0 0 0-.12-.64l-2.11-1.65ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z"
      />
    </svg>
  );
}

/** Solid filled bell icon (Heads up!) */
export function IconBell({ className = "h-4.5 w-4.5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 22a2.25 2.25 0 0 0 2.2-1.8H9.8A2.25 2.25 0 0 0 12 22Zm7.5-5.2-1.6-1.6V11a5.9 5.9 0 0 0-4.4-5.7V4a1.5 1.5 0 0 0-3 0v1.3A5.9 5.9 0 0 0 6.1 11v4.2l-1.6 1.6a1 1 0 0 0 .7 1.7h13.6a1 1 0 0 0 .7-1.7Z" />
    </svg>
  );
}

/** Solid filled edit pencil */
export function IconPencil({ className = "h-4.5 w-4.5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25Zm17.71-10.21a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z" />
    </svg>
  );
}

/** Outlined thick trash can icon (rose delete matching screenshots) */
export function IconTrash({ className = "h-4.5 w-4.5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M9 3h6a1 1 0 0 1 1 1v1h4a1 1 0 1 1 0 2h-1.08l-.84 12.63A2.5 2.5 0 0 1 15.59 22H8.41a2.5 2.5 0 0 1-2.49-2.37L5.08 7H4a1 1 0 0 1 0-2h4V4a1 1 0 0 1 1-1Zm-1.91 4 .82 12.5a.5.5 0 0 0 .5.5h7.18a.5.5 0 0 0 .5-.5L16.91 7H7.09Z" />
    </svg>
  );
}

/** Material tune sliders icon */
export function IconTune({ className = "h-4.5 w-4.5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M3 17v2h6v-2H3ZM3 5v2h10V5H3Zm10 16v-2h8v-2h-8v-2h-2v6h2ZM7 9v2H3v2h4v2h2V9H7Zm14 4v-2H11v2h10Zm-6-4h2V7h4V5h-4V3h-2v6Z" />
    </svg>
  );
}

/** Solid lightning bolt icon (Catat kilat) */
export function IconBolt({ className = "h-4.5 w-4.5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M13 2 4.5 13.5H11l-1 8.5 9.5-11.5H13V2Z" />
    </svg>
  );
}

/** Solid cloud_done icon (Auto-sync aman) */
export function IconCloudDone({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96ZM10 17l-3.5-3.5 1.41-1.41L10 14.17 15.18 9l1.41 1.41L10 17Z" />
    </svg>
  );
}

/** Solid cloud_upload icon (Backup & Restore) */
export function IconCloudUpload({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96ZM14 13v4h-4v-4H7l5-5 5 5h-3Z" />
    </svg>
  );
}

/** Solid stopwatch / timer icon (Auto Logout) */
export function IconTimer({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M15 1H9v2h6V1Zm-4 13h2V8h-2v6Zm8.03-6.61 1.42-1.42a10.4 10.4 0 0 0-1.41-1.41l-1.42 1.42A8.96 8.96 0 0 0 12 4a9 9 0 1 0 9 9c0-2.12-.74-4.07-1.97-5.61Z" />
    </svg>
  );
}

/** Solid document description icon (Export laporan) */
export function IconFileDoc({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm2 16H8v-2h8v2Zm0-4H8v-2h8v2Zm-3-5V3.5L18.5 9H13Z" />
    </svg>
  );
}

/** Solid cleaning brush icon (Bersihin data) */
export function IconBrushClean({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16 11h-1V4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v7H8a3 3 0 0 0-3 3v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7a3 3 0 0 0-3-3Zm-5-7h2v7h-2V4Zm6 16h-2v-3a1 1 0 1 0-2 0v3h-2v-3a1 1 0 1 0-2 0v3H7v-6a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v6Z" />
    </svg>
  );
}

/** Solid document_scanner icon (Scan Struk) */
export function IconScanner({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M7 3H4v3H2V2a1 1 0 0 1 1-1h4v2Zm15 3V2a1 1 0 0 0-1-1h-4v2h3v3h2ZM7 21H4v-3H2v4a1 1 0 0 0 1 1h4v-2Zm13-3v3h-3v2h4a1 1 0 0 0 1-1v-4h-2Z" />
      <path d="M7 6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6Zm2.5 2a.75.75 0 0 0 0 1.5h5a.75.75 0 0 0 0-1.5h-5Zm0 3.25a.75.75 0 0 0 0 1.5h5a.75.75 0 0 0 0-1.5h-5Zm0 3.25a.75.75 0 0 0 0 1.5h3a.75.75 0 0 0 0-1.5h-3Z" />
    </svg>
  );
}

/** Solid camera icon (Kamera) */
export function IconCamera({ className = "h-4.5 w-4.5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M9 3 7.17 5H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.17L15 3H9Zm3 15a5 5 0 1 1 0-10 5 5 0 0 1 0 10Z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

/** Solid photo_library icon (Galeri) */
export function IconGallery({ className = "h-4.5 w-4.5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M22 16V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2Zm-11-4 2.03 2.71L16 11l4 5H8l3-4ZM2 6v14a2 2 0 0 0 2 2h14v-2H4V6H2Z" />
    </svg>
  );
}

/** Thick clock icon (Jam) */
export function IconClock({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
