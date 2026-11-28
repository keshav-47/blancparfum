import { describe, expect, it } from "vitest";
import { fitted, NotAPictureWhatsAppSends, readyForWhatsApp } from "@/lib/pictures";

const fileOf = (bytes: number, type: string, name = "photo") => new File([new Uint8Array(bytes)], name, { type });

describe("the size a picture is brought down to", () => {
  it("keeps the shape and makes the longest edge fit", () => {
    expect(fitted(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitted(3000, 4000)).toEqual({ width: 1200, height: 1600 });
  });

  it("never makes a small picture larger", () => {
    expect(fitted(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

// The test browser cannot open or draw pictures, which is exactly the case of a browser that
// fails to: what is small enough still goes as it is, and the rest is refused with a reason.
describe("getting a picture ready for WhatsApp", () => {
  it("sends a small JPEG or PNG exactly as it is", async () => {
    const jpeg = fileOf(200_000, "image/jpeg");
    const png = fileOf(200_000, "image/png");

    expect(await readyForWhatsApp(jpeg)).toBe(jpeg);
    expect(await readyForWhatsApp(png)).toBe(png);
  });

  it("still sends a photo that could not be made smaller, as long as WhatsApp takes its size", async () => {
    const photo = fileOf(3 * 1024 * 1024, "image/jpeg");

    expect(await readyForWhatsApp(photo)).toBe(photo);
  });

  it("refuses a photo larger than WhatsApp takes when it cannot be made smaller", async () => {
    await expect(readyForWhatsApp(fileOf(6 * 1024 * 1024, "image/jpeg")))
      .rejects.toThrow("larger than the 5 MB WhatsApp takes");
  });

  it("refuses what is not a picture WhatsApp sends, and says what to do", async () => {
    const refusal = readyForWhatsApp(fileOf(50_000, "image/heic", "IMG_0042.HEIC"));

    await expect(refusal).rejects.toBeInstanceOf(NotAPictureWhatsAppSends);
    await expect(refusal).rejects.toThrow("Save this one as a JPEG");
    await expect(readyForWhatsApp(fileOf(50_000, "application/pdf"))).rejects.toBeInstanceOf(NotAPictureWhatsAppSends);
  });
});
