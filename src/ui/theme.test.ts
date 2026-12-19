import { colors, contrast } from "./theme";

test("contrast of black on white is 21", () => {
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
});

test.each(["ink", "inkSoft", "accent", "danger", "ok"] as const)(
  "%s text reaches AA (4.5:1) on paper",
  (name) => {
    expect(contrast(colors[name], colors.paper)).toBeGreaterThanOrEqual(4.5);
  },
);

test("paper text on the accent button reaches AA", () => {
  expect(contrast(colors.paper, colors.accent)).toBeGreaterThanOrEqual(4.5);
});
