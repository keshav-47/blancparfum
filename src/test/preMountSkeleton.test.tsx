import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import Navbar from "@/components/layout/Navbar";
import {
  AboutSkeleton,
  CartSkeleton,
  CollectionDetailSkeleton,
  HomeSkeleton,
  PageSkeleton,
  ProductDetailSkeleton,
  ProfileSkeleton,
  ShopSkeleton,
} from "@/components/skeletons/PageSkeletons";
import { store } from "@/store";

/**
 * index.html draws a skeleton before the app has loaded. It is a hand-written copy of
 * what the app shows next, so that nothing moves when React takes over. These tests
 * hold the copy to the original: change a page skeleton or the header's frame without
 * changing index.html, and they fail.
 */
const indexHtml = readFileSync(resolve(__dirname, "../../index.html"), "utf8");
const inlineScripts = [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);

/** What the script in index.html writes into #root for a visitor arriving at this address. */
const preMount = (pathname: string): HTMLElement => {
  const root = document.createElement("div");
  const page = {
    getElementById: () => root,
    querySelector: () => ({ href: "/assets/blanc-logo.png" }),
  };
  new Function("document", "location", inlineScripts[0])(page, { pathname });
  return root;
};

/** An element as a browser lays it out: its tag, its classes in any order, and its children. */
type Shape = { tag: string; classes: string; children: Shape[] };
const shape = (element: Element): Shape => ({
  tag: element.tagName.toLowerCase(),
  classes: [...element.classList].sort().join(" "),
  children: [...element.children].map(shape),
});
const shapes = (elements: HTMLCollection) => [...elements].map(shape);

const whatTheAppShows = (skeleton: ReactElement) => shapes(render(skeleton).container.children);

describe("the skeleton index.html draws before the app has loaded", () => {
  it("is written by a single inline script that runs", () => {
    expect(inlineScripts).toHaveLength(1);
    expect(() => new Function(inlineScripts[0])).not.toThrow();
  });

  it.each([
    ["/", <HomeSkeleton key="home" />],
    ["/shop", <ShopSkeleton key="shop" />],
    ["/product/white-oud", <ProductDetailSkeleton key="product" />],
    ["/collection/signature", <CollectionDetailSkeleton key="collection" />],
    ["/cart", <CartSkeleton key="cart" />],
    ["/cart/", <CartSkeleton key="cart-slash" />],
    ["/profile", <ProfileSkeleton key="profile" />],
    ["/about", <AboutSkeleton key="about" />],
    ["/login", <PageSkeleton key="login" />],
    ["/no-such-page", <PageSkeleton key="missing" />],
  ])("draws for %s the same blocks as the app's own skeleton for that page", (address, skeleton) => {
    const main = preMount(address).querySelector("main") as HTMLElement;

    expect(shapes(main.children)).toEqual(whatTheAppShows(skeleton));
  });

  it("draws one block for each link of the header's menu", () => {
    const app = render(
      <Provider store={store}>
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </Provider>,
    ).container.querySelector("nav")?.firstElementChild;

    expect(app?.querySelectorAll("a").length).toBeGreaterThan(0);
    expect(preMount("/").querySelector("nav")?.firstElementChild?.children).toHaveLength(app?.querySelectorAll("a").length ?? 0);
  });

  it("keeps a page clear of the floating header, except one that opens with a full-width picture (as RootLayout does)", () => {
    for (const underTheHeader of ["/", "/about", "/collection/signature"]) {
      expect(preMount(underTheHeader).querySelector("main")?.className).toBe("flex-1");
    }
    for (const clearOfIt of ["/shop", "/product/white-oud", "/cart", "/profile", "/login", "/terms"]) {
      expect(preMount(clearOfIt).querySelector("main")?.className).toBe("flex-1 pt-24");
    }
  });

  it("frames the header exactly as the app's header is framed, around the same logo", () => {
    const app = render(
      <Provider store={store}>
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </Provider>,
    ).container;
    const before = preMount("/cart");

    const frame = (root: ParentNode, selector: string) => [...(root.querySelector(selector) as Element).classList].sort();
    expect(frame(before, "header")).toEqual(frame(app, "header"));
    expect(frame(before, "header nav")).toEqual(frame(app, "header nav"));
    expect(frame(before, "header img")).toEqual(frame(app, "header img"));
    expect(before.querySelector("header img")?.getAttribute("src")).toBe("/assets/blanc-logo.png");
  });

  it("draws the admin panel's pages without the storefront's header and footer", () => {
    const before = preMount("/admin/orders");

    expect(before.querySelector("header")).toBeNull();
    expect(before.querySelector("main")).toBeNull();
    expect(shapes((before.firstElementChild as Element).children)).toEqual(whatTheAppShows(<PageSkeleton />));
  });

  it("stays out of sight until the app's stylesheet can give its classes a shape", () => {
    expect(indexHtml).toContain(".bp-boot { visibility: hidden; }");
    expect(readFileSync(resolve(__dirname, "../index.css"), "utf8")).toMatch(/\.bp-boot\s*\{\s*visibility:\s*visible\s*!important;/);
    for (const address of ["/", "/cart", "/admin"]) {
      expect((preMount(address).firstElementChild as Element).classList.contains("bp-boot")).toBe(true);
    }
  });
});
