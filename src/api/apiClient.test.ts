import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import apiClient from "@/api/apiClient";

const answer = (status: number, config?: InternalAxiosRequestConfig) =>
  ({ data: {}, status, statusText: "", headers: {}, config }) as AxiosResponse;

const refusal = (status: number, config?: InternalAxiosRequestConfig) =>
  new AxiosError(`Request failed with status code ${status}`, AxiosError.ERR_BAD_RESPONSE, config, null, answer(status, config));

/** The API as a browser sees it once the access cookie has lapsed: 401 until the session is renewed. */
const apiWithLapsedAccess = () => {
  let renewed = false;
  apiClient.defaults.adapter = async (config) => {
    if (!renewed) throw refusal(401, config);
    return answer(200, config);
  };
  return {
    renewalSucceeds: () =>
      vi.spyOn(axios, "post").mockImplementation(async () => {
        renewed = true;
        return answer(200);
      }),
    renewalFailsWith: (error: unknown) => vi.spyOn(axios, "post").mockRejectedValue(error),
  };
};

const rememberedUser = () => localStorage.getItem("auth_user");

describe("a request made after the access cookie has lapsed", () => {
  const realAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    localStorage.setItem("auth_user", JSON.stringify({ id: "5b0c6f4e", name: "Priya Sharma" }));
  });

  afterEach(() => {
    apiClient.defaults.adapter = realAdapter;
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("renews the session and then succeeds", async () => {
    const renewal = apiWithLapsedAccess().renewalSucceeds();

    const response = await apiClient.get("/orders");

    expect(response.status).toBe(200);
    expect(renewal).toHaveBeenCalledTimes(1);
    expect(rememberedUser()).not.toBeNull();
  });

  it("shares one renewal with the other requests that failed alongside it", async () => {
    const renewal = apiWithLapsedAccess().renewalSucceeds();

    const responses = await Promise.all([
      apiClient.get("/user/profile"),
      apiClient.get("/orders"),
      apiClient.get("/custom-requests"),
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
    expect(renewal).toHaveBeenCalledTimes(1);
  });

  it("forgets the remembered user when the server refuses to renew", async () => {
    apiWithLapsedAccess().renewalFailsWith(refusal(401));

    await expect(apiClient.get("/orders")).rejects.toMatchObject({ response: { status: 401 } });

    expect(rememberedUser()).toBeNull();
  });

  it("keeps the remembered user when the renewal hits a server error", async () => {
    apiWithLapsedAccess().renewalFailsWith(refusal(500));

    await expect(apiClient.get("/orders")).rejects.toMatchObject({ response: { status: 500 } });

    expect(rememberedUser()).not.toBeNull();
  });

  it("keeps the remembered user when the renewal never gets an answer", async () => {
    apiWithLapsedAccess().renewalFailsWith(new AxiosError("Network Error", AxiosError.ERR_NETWORK));

    await expect(apiClient.get("/orders")).rejects.toMatchObject({ code: AxiosError.ERR_NETWORK });

    expect(rememberedUser()).not.toBeNull();
  });
});
