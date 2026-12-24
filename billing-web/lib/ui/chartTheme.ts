// Chart colours for every Recharts chart in the app (dashboard, reports, superadmin), so they all
// read as one system on the warm CafeOS surfaces. The categorical order was checked with the
// dataviz palette validator (light mode, white surface): lightness band, chroma, colour-blind and
// normal-vision separation all pass. Caramel (slot 3) is under 3:1 on white, so it is only used
// where a legend or label also names the series. Assign slots in order; never cycle.
export const CHART = {
  primary: "#d9542f", // the main series: sales, revenue
  secondary: "#00909c", // a second, unrelated measure: profit, category totals
  context: "#d7cdc1", // comparison/context marks (e.g. last month)
  highlight: "#ffcabd", // halo around an active point
  grid: "#ece6de",
  axis: "#7a6e63",
  axisStrong: "#463d36",
} as const;

export const SERIES = ["#d9542f", "#00909c", "#d6951a", "#a04b9e", "#24914a", "#3a6bd6"] as const;

export const TOOLTIP_STYLE = {
  contentStyle: { borderRadius: 12, border: "1px solid #e9e2d9", boxShadow: "0 12px 32px -8px rgb(33 27 24 / 0.18)", fontSize: 12 },
  labelStyle: { color: "#463d36", fontWeight: 600 },
} as const;
