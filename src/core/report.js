// The check in a few plain words and numbers.
const n1 = (v) => Math.round(v * 10) / 10;
export function brief(r) {
  const m = r.machine;
  return {
    name: r.name, works: r.works, problems: r.problems,
    box: { wide: m.W + 6, deep: m.D * 2 + 3, high: Math.round(-m.table) }, hops_at_turns_a_minute: r.speed >= 300 ? null : r.speed,
    figures: r.facts.map((f, i) => ({ name: f.name, driven_by: { lift: "a cam that lifts it", turn: "a cam and a lever", spin: "a wheel under a disc" }[f.kind], ...(f.kind === "spin" ? { turns: n1(f.turns) } : { cam_mm: Math.round(m.works[i].cam.radius * 2), largest_error: `${Math.round(f.error * 100) / 100} ${f.kind === "turn" ? "degrees" : "mm"}` }), jam_risk_percent: Math.round(f.jam * 100) })),
  };
}
export const words = (b) => `Your ${b.figures.length === 1 ? "figure does" : `${b.figures.length} figures do`} what you asked through a whole turn of the handle. The box is ${b.box.wide} mm wide, ${b.box.deep} mm deep and ${b.box.high} mm high.`;
