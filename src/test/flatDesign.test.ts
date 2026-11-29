import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The site is flat: nothing casts a shadow. The owner asked for every shadow to go, so
 * this holds the line in the two places one could come back from.
 */
const root = resolve(__dirname, "../..");
const sourceFiles = (folder: string): string[] =>
  readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });

describe("a site without shadows", () => {
  it("switches every named shadow off in one place, for the pages, the shared components and the admin panel alike", () => {
    const config = readFileSync(resolve(root, "tailwind.config.ts"), "utf8");
    const rule = /boxShadow:\s*\{([^}]*)\}/.exec(config)?.[1] ?? "";
    const sizes = Object.fromEntries([...rule.matchAll(/"?([A-Za-z0-9]+)"?:\s*"([^"]*)"/g)].map((found) => [found[1], found[2]]));

    // Every size Tailwind ships with, each set to nothing
    expect(sizes).toEqual({ sm: "none", DEFAULT: "none", md: "none", lg: "none", xl: "none", "2xl": "none", inner: "none" });
  });

  it("has no component that draws a shadow of its own", () => {
    const drawn: string[] = [];
    for (const file of sourceFiles(resolve(root, "src"))) {
      // App.css is the starter project's leftover and is not loaded by anything
      if (file.endsWith("App.css")) continue;
      readFileSync(file, "utf8").split("\n").forEach((line, index) => {
        // A written-out shadow, a shadow under letters, or a shadow filter. Allowed: an
        // outline made of a shadow with no blur and no offset (`shadow-[0_0_0_…]`), which
        // is how a focus ring around the chat's message box and the sidebar's edges are drawn.
        const own = /shadow-\[(?!0_0_0_)|text-shadow|drop-shadow|box-shadow\s*:/.test(line);
        if (own) drawn.push(`${relative(root, file).replace(/\\/g, "/")}:${index + 1}`);
      });
    }

    expect(drawn).toEqual([]);
  });

  it("marks the floating header off from the page with a hairline, now that it has no shadow to do it", () => {
    const header = readFileSync(resolve(root, "src/components/layout/Navbar.tsx"), "utf8");
    const frame = /<nav className="([^"]*)"/.exec(header)?.[1].split(/\s+/) ?? [];

    expect(frame).toEqual(expect.arrayContaining(["border", "border-border"]));
    expect(frame.filter((name) => name.includes("shadow") || name.startsWith("border-white"))).toEqual([]);
  });
});
