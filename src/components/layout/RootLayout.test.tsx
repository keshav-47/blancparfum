import { act, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import RootLayout from "@/components/layout/RootLayout";
import { store } from "@/store";

/** A page inside the storefront's shell, scrolled far enough down for the corner buttons to appear. */
const aPageScrolledDown = () => {
  render(
    <Provider store={store}>
      <MemoryRouter>
        <Routes>
          <Route element={<RootLayout />}>
            <Route path="*" element={<p>A page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  act(() => {
    Object.defineProperty(window, "scrollY", { value: 900, configurable: true });
    window.dispatchEvent(new Event("scroll"));
  });
};

afterEach(() => {
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});

describe("the two buttons in the corner of every page", () => {
  it("are not there at the top of a page", () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <Routes>
            <Route element={<RootLayout />}>
              <Route path="*" element={<p>A page</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.queryByRole("button", { name: "Back to top" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ask the scent concierge" })).not.toBeInTheDocument();
  });

  // On a phone the concierge's button used to keep the padding of the pill it is on a wide
  // screen: wider than the arrow's circle above it, with its mark off to one side
  it("are the same circle on a phone, one above the other, each with its picture in the middle", () => {
    aPageScrolledDown();
    const arrow = screen.getByRole("button", { name: "Back to top" });
    const concierge = screen.getByRole("button", { name: "Ask the scent concierge" });

    for (const button of [arrow, concierge]) {
      expect([...button.classList]).toEqual(expect.arrayContaining(["h-12", "w-12", "rounded-full", "items-center", "justify-center"]));
    }
    // Nothing that pushes the mark off centre, or widens the circle, below a tablet's width
    const offCentre = [...concierge.classList].filter((name) => /^(pl|pr|px|gap|w)-/.test(name) && name !== "w-12");
    expect(offCentre).toEqual([]);

    const pair = arrow.parentElement as HTMLElement;
    expect(pair.contains(concierge)).toBe(true);
    expect([...pair.classList]).toEqual(expect.arrayContaining(["flex-col", "items-center"]));
  });

  it("keep the concierge's words for screens with room for them, where it is a pill beside the arrow", () => {
    aPageScrolledDown();
    const concierge = screen.getByRole("button", { name: "Ask the scent concierge" });
    const words = screen.getByText("Ask concierge");

    expect([...words.classList]).toEqual(expect.arrayContaining(["hidden", "md:inline"]));
    expect([...concierge.classList]).toEqual(expect.arrayContaining(["md:w-auto", "md:pl-3", "md:pr-5", "md:gap-2.5"]));
    expect([...(concierge.closest(".fixed") as HTMLElement).classList]).toContain("md:flex-row");
  });
});
