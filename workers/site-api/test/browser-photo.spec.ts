import { describe, expect, it } from "vitest";
import { fitWithinMaxEdge, formatStamp, toJpegName, toTakenAt } from "../src/browser/photo";

describe("fitWithinMaxEdge", () => {
  it.each([
    [4096, 3072, 2048, 1536],
    [3000, 4000, 1536, 2048],
    [2048, 1000, 2048, 1000],
    [800, 600, 800, 600],
  ])("%dx%d becomes %dx%d", (width, height, expectedWidth, expectedHeight) => {
    expect(fitWithinMaxEdge(width, height)).toEqual({
      width: expectedWidth,
      height: expectedHeight,
    });
  });
});

describe("toTakenAt", () => {
  it("keeps the camera-local time without a time zone", () => {
    expect(toTakenAt(new Date(2026, 4, 2, 7, 5, 9))).toBe("2026-05-02T07:05:09");
  });

  it.each([undefined, "2026:05:02 07:05:09", new Date(Number.NaN)])(
    "returns an empty string for %s",
    (value) => {
      expect(toTakenAt(value)).toBe("");
    },
  );
});

it("formatStamp matches the stamp shown in the diary", () => {
  expect(formatStamp("2026-05-12T07:15:30")).toBe("'26 05 12 07:15");
});

it("toJpegName replaces only the last extension", () => {
  expect(toJpegName("IMG_0001.HEIC")).toBe("IMG_0001.jpg");
  expect(toJpegName("trip.2026.png")).toBe("trip.2026.jpg");
  expect(toJpegName("noext")).toBe("noext.jpg");
});
