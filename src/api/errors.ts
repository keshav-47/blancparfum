/** The reason the server gave for refusing a request, when it gave one. */
export const serverMessage = (error: unknown): string | null =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? null;
