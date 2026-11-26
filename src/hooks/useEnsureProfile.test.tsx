import type { ReactNode } from "react";
import { configureStore } from "@reduxjs/toolkit";
import { act, renderHook, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import authReducer, { restoreSession } from "@/store/slices/authSlice";
import userReducer from "@/store/slices/userSlice";
import { useEnsureProfile } from "@/hooks/useEnsureProfile";
import type { UserProfile } from "@/types";

const api = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("@/api/apiClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/apiClient")>()),
  default: api,
}));

const priya: UserProfile = {
  id: "5b0c6f4e-2f5a-4c0e-9a57-0d2f6c1d7a11",
  name: "Priya Sharma",
  email: "priya@example.test",
  role: "USER",
  addresses: [],
};

const siteWith = (session: { signedIn: boolean; sessionChecked: boolean }, profile: UserProfile | null) =>
  configureStore({
    reducer: { auth: authReducer, user: userReducer },
    preloadedState: {
      auth: {
        user: session.signedIn ? priya : null,
        isAuthenticated: session.signedIn,
        sessionChecked: session.sessionChecked,
        loading: false,
        error: null,
        registration: null,
      },
      user: { profile, orders: [], loading: false, error: null },
    },
  });

type Site = ReturnType<typeof siteWith>;

const openAPageNeedingTheProfile = (site: Site) =>
  renderHook(() => useEnsureProfile(site.getState().auth.isAuthenticated), {
    wrapper: ({ children }: { children: ReactNode }) => <Provider store={site}>{children}</Provider>,
  });

beforeEach(() => {
  api.get.mockReset();
  api.get.mockResolvedValue({ data: priya });
});

describe("a page that needs the signed-in user's profile", () => {
  it("leaves it to the session check, which brings the profile itself", async () => {
    const site = siteWith({ signedIn: true, sessionChecked: false }, null);
    openAPageNeedingTheProfile(site);

    act(() => {
      site.dispatch(restoreSession.fulfilled(priya, "startup-check"));
    });

    expect(site.getState().user.profile).toEqual(priya);
    expect(api.get).not.toHaveBeenCalled();
  });

  it("asks for it once when the session is settled and nothing has supplied it", async () => {
    const site = siteWith({ signedIn: true, sessionChecked: true }, null);
    const page = openAPageNeedingTheProfile(site);

    await waitFor(() => expect(site.getState().user.profile).toEqual(priya));
    page.rerender();

    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith("/user/profile");
  });

  it("asks for nothing when the profile is already there", () => {
    const site = siteWith({ signedIn: true, sessionChecked: true }, priya);

    openAPageNeedingTheProfile(site);

    expect(api.get).not.toHaveBeenCalled();
  });

  it("asks for nothing for a guest", () => {
    const site = siteWith({ signedIn: false, sessionChecked: true }, null);

    openAPageNeedingTheProfile(site);

    expect(api.get).not.toHaveBeenCalled();
  });
});
