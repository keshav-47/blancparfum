import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/slices/userSlice";

/**
 * Makes sure a signed-in user's profile is in the store, asking the server only
 * when nothing else has supplied it.
 *
 * The startup session check and every sign-in deliver the profile themselves,
 * so this waits for the session check and usually has nothing left to do.
 */
export const useEnsureProfile = (signedIn: boolean) => {
  const dispatch = useAppDispatch();
  const sessionChecked = useAppSelector((s) => s.auth.sessionChecked);
  const hasProfile = useAppSelector((s) => s.user.profile !== null);

  useEffect(() => {
    if (signedIn && sessionChecked && !hasProfile) dispatch(fetchUserProfile());
  }, [signedIn, sessionChecked, hasProfile, dispatch]);
};
