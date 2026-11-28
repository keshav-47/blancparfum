import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OfferCodeFromLink from "@/components/OfferCodeFromLink";
import { rememberedCode } from "@/lib/rememberedCode";

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const Address = () => {
  const { pathname, search } = useLocation();
  return <p data-testid="address">{pathname}{search}</p>;
};

const open = (address: string) =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <OfferCodeFromLink />
      <Address />
    </MemoryRouter>,
  );

beforeEach(() => {
  sessionStorage.clear();
  toast.mockReset();
});

describe("a link from an offer that carries a discount code", () => {
  it("puts the code aside for the cart, says so, and tidies the address", async () => {
    open("/shop?code=festive10");

    await waitFor(() => expect(screen.getByTestId("address")).toHaveTextContent("/shop"));
    expect(screen.getByTestId("address").textContent).toBe("/shop");
    expect(rememberedCode()).toBe("FESTIVE10");
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast.mock.calls[0][0].title).toBe("Code FESTIVE10 saved");
  });

  it("keeps the rest of the address as it was", async () => {
    open("/product/white-oud?size=50&code=WELCOME10");

    await waitFor(() => expect(screen.getByTestId("address").textContent).toBe("/product/white-oud?size=50"));
    expect(rememberedCode()).toBe("WELCOME10");
  });

  it("drops something that is not a code without a word, and without touching a code already put aside", async () => {
    sessionStorage.setItem("bp_coupon_code", "EARLIER5");

    open("/shop?code=%3Cscript%3E");

    await waitFor(() => expect(screen.getByTestId("address").textContent).toBe("/shop"));
    expect(rememberedCode()).toBe("EARLIER5");
    expect(toast).not.toHaveBeenCalled();
  });

  it("does nothing on an ordinary address", () => {
    open("/shop?sort=new");

    expect(screen.getByTestId("address").textContent).toBe("/shop?sort=new");
    expect(rememberedCode()).toBeNull();
    expect(toast).not.toHaveBeenCalled();
  });
});
