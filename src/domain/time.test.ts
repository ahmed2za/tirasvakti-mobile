import {
  addDays,
  clock,
  dayParts,
  formatTime,
  istanbulDate,
  istanbulIso,
  istanbulMinutes,
} from "./time";

describe("Istanbul time on a phone in New York", () => {
  it("really runs in New York", () => {
    expect(new Date("2026-12-14T07:30:00Z").getHours()).toBe(2);
  });

  it("formats the hour in Istanbul", () => {
    expect(formatTime("2026-12-14T07:30:00Z", "tr")).toBe("10:30");
    expect(formatTime("2026-12-14T07:30:00+00:00", "en")).toBe("10:30");
  });

  it("finds the Istanbul date around midnight", () => {
    expect(istanbulDate(new Date("2026-12-14T20:59:00Z"))).toBe("2026-12-14");
    expect(istanbulDate(new Date("2026-12-14T21:00:00Z"))).toBe("2026-12-15");
    expect(istanbulDate(new Date("2026-12-17T22:30:00Z"))).toBe("2026-12-18");
  });

  it("counts minutes after Istanbul midnight", () => {
    expect(istanbulMinutes("2026-12-14T06:15:00Z")).toBe(9 * 60 + 15);
  });
});

describe("calendar days", () => {
  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("names the parts of a day for the header", () => {
    expect(dayParts("2026-12-14", "tr")).toEqual({
      weekday: "Pazartesi",
      day: "14",
      month: "Aralık",
    });
    expect(dayParts("2026-12-14", "en")).toEqual({
      weekday: "Monday",
      day: "14",
      month: "December",
    });
  });
});

describe("times sent to the server", () => {
  it("writes a shop day and minute with Istanbul's offset", () => {
    expect(istanbulIso("2026-12-24", 9 * 60)).toBe("2026-12-24T09:00:00+03:00");
  });

  it("refuses to guess when Intl cannot name the offset", () => {
    const spy = jest.spyOn(Intl.DateTimeFormat.prototype, "formatToParts").mockReturnValue([]);
    try {
      expect(() => istanbulIso("2026-12-24", 9 * 60)).toThrow("offset");
    } finally {
      spy.mockRestore();
    }
  });

  it("writes minutes as HH:MM", () => {
    expect(clock(5)).toBe("00:05");
    expect(clock(23 * 60 + 45)).toBe("23:45");
  });
});
