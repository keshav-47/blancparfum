import { describe, expect, it } from "vitest";
import { canBeSized, pictureOf, sized, srcSetFor } from "@/lib/images";

const PLACEHOLDER = "https://images.unsplash.com/photo-1541643600914-78b084683601?w=1920&q=80";
const UPLOADED = "https://res.cloudinary.com/blanc/image/upload/v1712345678/products/white-oud.jpg";

describe("a picture asked for at the size the screen shows it", () => {
  it("asks the placeholder service for the width, a lighter quality and the newest format the browser reads", () => {
    const address = new URL(sized(PLACEHOLDER, 640));

    expect(address.origin + address.pathname).toBe("https://images.unsplash.com/photo-1541643600914-78b084683601");
    expect(address.searchParams.get("w")).toBe("640");
    expect(address.searchParams.get("q")).toBe("70");
    expect(address.searchParams.get("auto")).toBe("format");
    expect(address.searchParams.has("h")).toBe(false);
  });

  it("has the service cut the picture to the shape of its box, so a phone is not sent what it would crop away", () => {
    const tall = new URL(sized(PLACEHOLDER, 828, [9, 16]));
    expect(tall.searchParams.get("w")).toBe("828");
    expect(tall.searchParams.get("h")).toBe("1472");
    expect(tall.searchParams.get("fit")).toBe("crop");

    // A height left over from an earlier cut does not survive into an uncut picture
    expect(new URL(sized(tall.toString(), 480)).searchParams.has("h")).toBe(false);
  });

  it("asks Cloudinary the same way, in its own words", () => {
    expect(sized(UPLOADED, 480)).toBe(
      "https://res.cloudinary.com/blanc/image/upload/f_auto,q_auto,c_limit,w_480/v1712345678/products/white-oud.jpg");
    expect(sized(UPLOADED, 480, [3, 4])).toBe(
      "https://res.cloudinary.com/blanc/image/upload/f_auto,q_auto,c_fill,w_480,h_640/v1712345678/products/white-oud.jpg");
  });

  it("leaves alone a picture that only exists at one size", () => {
    for (const fixed of ["/favicon.png", "/assets/blanc-logo-abc123.png", "https://example.test/photo.jpg", "data:image/png;base64,AAAA", ""]) {
      expect(sized(fixed, 640, [3, 4])).toBe(fixed);
      expect(canBeSized(fixed)).toBe(false);
      expect(srcSetFor(fixed, [320, 640])).toBeUndefined();
    }
    expect(canBeSized(undefined)).toBe(false);
    expect(canBeSized(PLACEHOLDER)).toBe(true);
    expect(canBeSized(UPLOADED)).toBe(true);
  });
});

describe("the choice of sizes a browser is given", () => {
  it("lists the picture once per width, each named by its width", () => {
    const choices = (srcSetFor(PLACEHOLDER, [320, 640, 1080], [3, 4]) as string).split(", ");

    expect(choices).toHaveLength(3);
    expect(choices.map((choice) => choice.split(" ")[1])).toEqual(["320w", "640w", "1080w"]);
    expect(new URL(choices[2].split(" ")[0]).searchParams.get("h")).toBe("1440");
  });

  it("comes with a plain address for anything that cannot choose", () => {
    const picture = pictureOf(PLACEHOLDER, [320, 640, 1080], [3, 4]);

    expect(new URL(picture.src).searchParams.get("w")).toBe("640");
    expect(picture.srcSet).toContain("1080w");
  });

  it("is just the picture itself when there is nothing to choose from, or no picture", () => {
    expect(pictureOf("/favicon.png", [320, 640])).toEqual({ src: "/favicon.png", srcSet: undefined });
    expect(pictureOf(undefined, [320, 640])).toEqual({ src: "", srcSet: undefined });
  });
});
