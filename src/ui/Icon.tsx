const paths = {
  brand: <><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /><path d="M12 2v5m0 10v5M2 12h5m10 0h5" /></>,
  pin: <><path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
  swap: <path d="M3 8h16l-4-4m6 12H5l4 4" />,
  map: <><path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2V5Z" /><path d="M9 3v15m6-12v15" /></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  down: <path d="M12 4v15m-6-6 6 6 6-6" />,
  search: <><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  moon: <path d="M20.8 15.2A9 9 0 0 1 8.8 3.2a9 9 0 1 0 12 12Z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>,
  key: <><circle cx="8" cy="8" r="4" /><path d="m11 11 9 9m-3-3 3-3m-6 0 3-3" /></>,
  chevron: <path d="m6 9 6 6 6-6" />,
  coffee: <><path d="M4 7h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V7Zm13 1h2a2 2 0 0 1 0 4h-2M3 21h17M8 2v2m5-2v2" /></>,
  food: <path d="M4 3v5a3 3 0 0 0 6 0V3M7 3v18m12 0V3c-3 1-5 4-5 8h5" />,
  drink: <path d="M5 8h14l-2 13H7L5 8Zm7 0 2-5 4-1m-8 14h.01m4 2h.01" />,
  bar: <path d="M3 4h18l-9 10L3 4Zm9 10v7m-5 0h10M6 8h12" />,
  book: <path d="M12 5c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v14" />,
  tree: <path d="m12 3 6 7h-3l5 6H4l5-6H6l6-7Zm0 13v5" />,
  film: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 4v16M17 4v16M3 9h4m-4 6h4m10-6h4m-4 6h4" /></>,
  sliders: <path d="M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  external: <path d="M13 5h6v6m0-6-8 8m7 0v5H6V6h5" />,
  directions: <path d="M12 2 22 12 12 22 2 12 12 2Zm-3 13v-4h7m-3-3 3 3-3 3" />,
  alert: <><path d="m12 3 10 17H2L12 3Zm0 6v4m0 3h.01" /></>,
  bridge: <path d="M2 15h20M6 5v14M18 5v14M2 11c3 0 4-2 4-4 3 7 9 7 12 0 0 2 1 4 4 4" />,
  check: <path d="m5 12 4 4L19 6" />,
};

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}
