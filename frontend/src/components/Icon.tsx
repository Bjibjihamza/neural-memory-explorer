const PATHS = {
  layers: "M10 3l7 3.8-7 3.8-7-3.8zM3 10.4l7 3.8 7-3.8M3 13.8l7 3.8 7-3.8",
  split: "M3 3.500h5.500v5.500H3zM11.5 3.500H17v5.500h-5.500zM3 11.500h5.500V17H3zM11.5 11.500H17V17h-5.500z",
  wave: "M2.5 10.500c2-6 4.5-6 7.5 0s5.5 6 7.5 0",
  bars: "M4 17v-5M8 17V9M12 17V6M16 17V3",
  alert: "M10 3.500l7.5 13h-15zM10 8.500v3.500M10 14.300v.2",
  calendar: "M3 5h14v12H3zM3 8.500h14M7 3v3.500M13 3v3.5",
  gap: "M3 5v10M7 5v10M17 5v10M10 10h4M10 10l1.5-1.500M10 10l1.5 1.500M14 10l-1.5-1.500M14 10l-1.5 1.5",
  info: "M10 2.800a7.2 7.2 0 1 0 0 14.400a7.2 7.2 0 1 0 0-14.400M10 9.200v4.300M10 6.500v.2",
  page: "M5 2.800h6.500L15 6.300v10.900H5zM7.5 9.500h5M7.5 12.500h5",
  flask: "M8 3h4M8.7 3v5L4.2 16.500h11.600L11.3 8V3M6.3 12.800h7.4",
  book: "M10 5.200C8 3.8 5.5 3.5 3 3.800v11.500c2.5-.3 5 0 7 1.400c2-1.4 4.5-1.7 7-1.400V3.800c-2.5-.3-5 0-7 1.400zM10 5.200v11.5",
  window: "M3 4h14v12H3zM3 7.500h14",
  quote: "M4 5h12v8.500H9.500L6 16.500v-3H4z",
  random: "M3 6h2.500c4 0 5 8 9 8H17M3 14h2.500c1.5 0 2.5-1.2 3.4-2.700M11.2 8.500C12 7.1 13 6 14.5 6H17M15 4l2 2-2 2M15 12l2 2-2 2",
  left: "M12 4.500L6.5 10l5.5 5.5",
  right: "M8 4.500l5.5 5.500L8 15.5",
  down: "M4.5 7.500L10 13l5.5-5.5",
  out: "M6 14L14.5 5.500M8 5.500h6.500V12",
};
export type IconName = keyof typeof PATHS;

export const Icon = ({ name, size = 18 }: { name: IconName; size?: number }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

export const GitHubMark = () => (
  <svg className="icon" width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M8 0C3.580 0 0 3.580 0 8c0 3.540 2.290 6.530 5.470 7.590.4.070.55-.17.55-.38 0-.19-.01-.82-.01-1.490-2.010.37-2.530-.49-2.690-.94-.09-.23-.48-.94-.82-1.130-.28-.15-.68-.52-.01-.53.63-.01 1.080.58 1.230.82.72 1.210 1.870.87 2.330.66.07-.52.28-.87.51-1.070-1.780-.2-3.640-.89-3.640-3.950 0-.87.31-1.590.82-2.150-.08-.2-.36-1.020.08-2.120 0 0 .67-.21 2.2.82.64-.18 1.320-.27 2-.27s1.360.09 2 .27c1.530-1.040 2.2-.82 2.2-.82.44 1.1.16 1.920.08 2.120.51.56.82 1.270.82 2.150 0 3.070-1.870 3.750-3.650 3.950.29.25.54.73.54 1.480 0 1.070-.01 1.930-.01 2.2 0 .21.15.46.55.38A8.010 8.010 0 0 0 16 8c0-4.420-3.580-8-8-8z" />
  </svg>
);

/** Sign of the application: five memories and the links between them. */
export const Logo = () => (
  <svg className="logo" width="44" height="38" viewBox="0 0 44 38" aria-hidden="true">
    <path d="M7 30L14 13L25 22L31 7L38 26L25 22L7 30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    <g fill="currentColor"><circle cx="7" cy="30" r="4.5" /><circle cx="14" cy="13" r="4" /><circle cx="25" cy="22" r="4" /><circle cx="31" cy="7" r="4" /><circle cx="38" cy="26" r="4.5" /></g>
  </svg>
);
