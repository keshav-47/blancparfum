import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { codeFromLink, rememberCode } from "@/lib/rememberedCode";

/**
 * A link in an offer carries its discount code: blancparfum.in/shop?code=FESTIVE10.
 * Whatever page it opens, the code is put aside for the cart, which checks it with
 * the server and applies it. The address is tidied afterwards, so that sharing the
 * page or coming back to it does not apply the code again.
 */
const OfferCodeFromLink = () => {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const params = new URLSearchParams(search);
    if (!params.has("code")) return;

    const code = codeFromLink(params.get("code"));
    if (code) {
      rememberCode(code);
      toast({ title: `Code ${code} saved`, description: "It will be applied in your cart at checkout." });
    }
    params.delete("code");
    const rest = params.toString();
    navigate({ pathname, search: rest ? `?${rest}` : "", hash }, { replace: true });
  }, [pathname, search, hash, navigate, toast]);

  return null;
};

export default OfferCodeFromLink;
