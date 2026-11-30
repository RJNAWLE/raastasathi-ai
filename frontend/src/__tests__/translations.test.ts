import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "../i18n/translations";

describe("Multilingual UI translations", () => {
  it("contains Marathi (mr-IN), Hindi (hi-IN), and English (en-IN) strings", () => {
    expect(TRANSLATIONS["mr-IN"].greetingTitle).toContain("नमस्कार");
    expect(TRANSLATIONS["hi-IN"].greetingTitle).toContain("नमस्ते");
    expect(TRANSLATIONS["en-IN"].greetingTitle).toContain("Namaskar");
  });

  it("formats transfer labels accurately", () => {
    expect(TRANSLATIONS["mr-IN"].transfersLabel(0)).toContain("०");
    expect(TRANSLATIONS["en-IN"].transfersLabel(1)).toContain("1 transfer");
  });
});
