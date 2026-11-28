import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { fetchCoupons } from "@/api/couponApi";
import {
  fetchPromotionTemplates,
  fetchPromotions,
  previewPromotion,
  sendPromotion,
  serverMessage,
} from "@/api/whatsappApi";
import PicturePicker, { type PickedPicture } from "@/components/admin/whatsapp/PicturePicker";
import {
  blankLabels,
  filledIn,
  isPictureTwin,
  messageTime,
  pictureTwinOf,
  templatePurpose,
  templateTitle,
} from "@/lib/whatsapp";
import { rupees } from "@/lib/money";
import { useToast } from "@/hooks/use-toast";
import type {
  Coupon,
  WhatsAppPromotion,
  WhatsAppPromotionPreview,
  WhatsAppPromotionRequest,
  WhatsAppTemplateForm,
} from "@/types";

const heading = "text-[11px] uppercase tracking-[0.15em] text-muted-foreground font-body font-medium";
const fieldLabel = "text-[11px] uppercase tracking-[0.15em] font-body font-medium";
const hint = "text-[11px] text-muted-foreground font-body leading-relaxed";

const HISTORY_EVERY_MS = 20_000;
const keyOf = (form: WhatsAppTemplateForm) => `${form.name}|${form.language}`;

interface Fields {
  name: string;
  audience: WhatsAppPromotionRequest["audience"];
  values: string[];
  heading: string;
  linkEnding: string;
  code: string;
}

const startingFields = (form: WhatsAppTemplateForm | null): Fields => ({
  name: "",
  audience: "EVERYONE",
  // By custom the first blank greets the customer by name
  values: Array.from({ length: form?.blanks ?? 0 }, (_, i) => (i === 0 ? "{name}" : "")),
  heading: "",
  linkEnding: form?.linkButton != null ? "shop" : "",
  code: "",
});

interface Props {
  /** False until the server has what it needs to talk to WhatsApp. */
  connected: boolean;
  onOpenSetup: () => void;
}

/** Writing an offer or a piece of news and sending it to every customer with a mobile number. */
const Promotions = ({ connected, onOpenSetup }: Props) => {
  const { toast } = useToast();

  // undefined while loading
  const [templates, setTemplates] = useState<WhatsAppTemplateForm[] | undefined>(undefined);
  const [templatesProblem, setTemplatesProblem] = useState<string | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [history, setHistory] = useState<WhatsAppPromotion[]>([]);

  const [templateKey, setTemplateKey] = useState("");
  const [fields, setFields] = useState<Fields>(startingFields(null));
  const [picture, setPicture] = useState<PickedPicture | null>(null);
  const [preview, setPreview] = useState<WhatsAppPromotionPreview | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);

  const usable = useMemo(() => (templates ?? []).filter((form) => !form.whyNotUsable), [templates]);
  const notUsable = useMemo(() => (templates ?? []).filter((form) => form.whyNotUsable), [templates]);
  // A store template and its twin with a picture are one kind of message here: adding a picture picks the twin
  const kinds = useMemo(() => usable.filter((form) => !isPictureTwin(form)), [usable]);
  const form = kinds.find((candidate) => keyOf(candidate) === templateKey) ?? null;
  const twin = form ? pictureTwinOf(form, usable) : null;
  const sentAs = form && picture && twin ? twin : form;

  const loadHistory = useCallback(() => {
    fetchPromotions().then(setHistory).catch(() => { /* the list simply stays as it was */ });
  }, []);

  useEffect(() => {
    if (!connected) {
      setTemplates([]);
      return;
    }
    fetchPromotionTemplates()
      .then((loaded) => {
        setTemplates(loaded);
        const first = loaded.find((candidate) => !candidate.whyNotUsable && !isPictureTwin(candidate));
        if (first) {
          setTemplateKey(keyOf(first));
          setFields(startingFields(first));
        }
      })
      .catch((error) => {
        setTemplates([]);
        setTemplatesProblem(serverMessage(error) ?? "The templates could not be loaded. Please try again.");
      });
    fetchCoupons().then(setCoupons).catch(() => setCoupons([]));
  }, [connected]);

  useEffect(() => {
    loadHistory();
    const timer = window.setInterval(loadHistory, HISTORY_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [loadHistory]);

  // Whatever was checked no longer describes what is on screen once anything changes
  const change = (changed: Partial<Fields>) => {
    setFields((current) => ({ ...current, ...changed }));
    setPreview(null);
    setProblem(null);
  };
  const setValue = (index: number, value: string) =>
    change({ values: fields.values.map((existing, i) => (i === index ? value : existing)) });
  const changePicture = (chosen: PickedPicture | null) => {
    setPicture(chosen);
    setPreview(null);
    setProblem(null);
  };

  const chooseTemplate = (key: string) => {
    const chosen = kinds.find((candidate) => keyOf(candidate) === key) ?? null;
    setTemplateKey(key);
    setFields({ ...startingFields(chosen), name: fields.name, audience: fields.audience });
    setPicture(null);
    setPreview(null);
    setProblem(null);
  };

  const workingCodes = coupons.filter((coupon) => coupon.active && (!coupon.endsAt || new Date(coupon.endsAt) > new Date()));
  const namesTheCode = form?.name === "offer_with_code";
  const labels = form ? blankLabels(form) : [];

  const request = (): WhatsAppPromotionRequest | null => {
    if (!sentAs) return null;
    const opensWithAPicture = sentAs.header === "IMAGE";
    return {
      name: fields.name.trim(),
      templateName: sentAs.name,
      language: sentAs.language,
      audience: fields.audience,
      values: fields.values.map((value) => value.trim()),
      picture: null,
      pictureId: opensWithAPicture ? picture?.id ?? null : null,
      pictureType: opensWithAPicture ? picture?.type ?? null : null,
      heading: sentAs.header === "TEXT" ? fields.heading.trim() : null,
      linkEnding: sentAs.linkButton != null ? fields.linkEnding.trim() : null,
      code: sentAs.codeButton != null ? fields.code.trim() : null,
    };
  };

  const check = async () => {
    const asked = request();
    if (!asked) return;
    if (!asked.name) {
      setProblem("Give the promotion a name, so you can find it in the list afterwards.");
      return;
    }
    if (form?.header === "IMAGE" && !picture) {
      setProblem("This kind of message opens with a picture. Choose one.");
      return;
    }
    setChecking(true);
    setProblem(null);
    try {
      setPreview(await previewPromotion(asked));
    } catch (error) {
      setPreview(null);
      setProblem(serverMessage(error) ?? "This could not be checked. Please try again.");
    } finally {
      setChecking(false);
    }
  };

  const send = async () => {
    const asked = request();
    if (!asked) return;
    setSending(true);
    try {
      const sent = await sendPromotion(asked);
      toast({ title: `Sending to ${sent.recipients} customers`, description: "Watch it arrive in the list below." });
      setFields(startingFields(form));
      setPicture(null);
      setPreview(null);
      loadHistory();
    } catch (error) {
      setProblem(serverMessage(error) ?? "The promotion could not be sent. Please try again.");
    } finally {
      setSending(false);
      setConfirming(false);
    }
  };

  const composer = !connected ? (
    <div className="rounded-xl border border-border p-6">
      <p className="text-sm font-body">WhatsApp is not connected yet, so there is nothing to send with.</p>
      <Button variant="outline" onClick={onOpenSetup} className="mt-4 rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium">
        Open setup
      </Button>
    </div>
  ) : templates === undefined ? (
    <p className="text-sm text-muted-foreground font-body">Loading…</p>
  ) : templatesProblem ? (
    <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-5 text-sm font-body">{templatesProblem}</p>
  ) : usable.length === 0 ? (
    <div className="rounded-xl border border-border p-6">
      <p className="text-sm font-body">WhatsApp has not approved a promotional template yet.</p>
      <p className={`${hint} mt-1`}>
        Send the store's templates for approval from Setup. It usually takes a few minutes, sometimes a day.
      </p>
      <Button variant="outline" onClick={onOpenSetup} className="mt-4 rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium">
        Open setup
      </Button>
    </div>
  ) : form && (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4 rounded-xl border border-border p-5">
        <div className="space-y-1.5">
          <Label htmlFor="promotion-name" className={fieldLabel}>Name</Label>
          <Input
            id="promotion-name"
            value={fields.name}
            onChange={(e) => change({ name: e.target.value.slice(0, 120) })}
            placeholder="Festive offer, November"
            className="rounded-lg"
          />
          <p className={hint}>Only you see this. Customers see the message on the right.</p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className={fieldLabel}>Kind of message</Label>
            <Select value={templateKey} onValueChange={chooseTemplate}>
              <SelectTrigger className="rounded-lg" aria-label="Kind of message"><SelectValue /></SelectTrigger>
              <SelectContent>
                {kinds.map((candidate) => (
                  <SelectItem key={keyOf(candidate)} value={keyOf(candidate)}>
                    {templateTitle(candidate.name)}{candidate.storeOwn ? "" : ` (${candidate.language})`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className={hint}>{templatePurpose[form.name] ?? "A template you made in WhatsApp Manager."}</p>
          </div>
          <div className="space-y-1.5">
            <Label className={fieldLabel}>Send to</Label>
            <Select value={fields.audience} onValueChange={(audience) => change({ audience: audience as Fields["audience"] })}>
              <SelectTrigger className="rounded-lg" aria-label="Send to"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="EVERYONE">Every customer</SelectItem>
                <SelectItem value="BUYERS">Customers who have bought</SelectItem>
              </SelectContent>
            </Select>
            <p className={hint}>Every account with a mobile number, except customers who answered STOP.</p>
          </div>
        </div>

        {(form.header === "IMAGE" || form.storeOwn) && (
          <div className="space-y-1.5">
            <span className={fieldLabel}>Picture on top{form.header === "IMAGE" ? "" : " (optional)"}</span>
            {form.header === "IMAGE" || twin ? (
              <div className="flex items-center gap-3">
                <PicturePicker picture={picture} onChange={changePicture} look="button" label="Choose a picture" />
                {picture && <p className={hint}>Goes above the text for every customer.</p>}
              </div>
            ) : (
              <p className={hint}>
                To add a picture, WhatsApp first has to approve the wording with a picture. Send it for approval from Setup.
              </p>
            )}
            {!picture && (form.header === "IMAGE" || twin) && (
              <p className={hint}>A JPEG or PNG from this computer: a product photo, a festive card. Large photos are made smaller for you.</p>
            )}
          </div>
        )}
        {form.header === "TEXT" && (
          <div className="space-y-1.5">
            <Label htmlFor="promotion-heading" className={fieldLabel}>Heading</Label>
            <Input id="promotion-heading" value={fields.heading} onChange={(e) => change({ heading: e.target.value.slice(0, 60) })} className="rounded-lg" />
            <p className={hint}>Fills the blank in: {form.headerText}</p>
          </div>
        )}

        {fields.values.map((value, index) => {
          // The store's own templates greet by first name on their own
          if (form.storeOwn && index === 0) return null;
          const id = `promotion-blank-${index}`;
          if (namesTheCode && index === 2) {
            return (
              <div key={id} className="space-y-1.5">
                <Label className={fieldLabel}>{labels[index]}</Label>
                {workingCodes.length > 0 ? (
                  <Select value={value} onValueChange={(code) => setValue(index, code)}>
                    <SelectTrigger className="rounded-lg font-mono" aria-label="Discount code"><SelectValue placeholder="Choose a code" /></SelectTrigger>
                    <SelectContent>
                      {workingCodes.map((coupon) => (
                        <SelectItem key={coupon.id} value={coupon.code} className="font-mono">{coupon.code}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-sm font-body">
                    There is no active discount code. <Link to="/admin/coupons" className="underline">Create one under Coupons</Link> first.
                  </p>
                )}
                <p className={hint}>The button opens the store with this code already in the customer's cart.</p>
              </div>
            );
          }
          const long = form.storeOwn || index > 0;
          return (
            <div key={id} className="space-y-1.5">
              <Label htmlFor={id} className={fieldLabel}>{labels[index]}</Label>
              {long ? (
                <Textarea
                  id={id}
                  value={value}
                  onChange={(e) => setValue(index, e.target.value.slice(0, 600))}
                  rows={3}
                  placeholder={namesTheCode ? "our festive offer is here: 10% off every fragrance until Sunday." : ""}
                  className="resize-none rounded-lg font-body text-sm placeholder:text-muted-foreground/50"
                />
              ) : (
                <Input id={id} value={value} onChange={(e) => setValue(index, e.target.value.slice(0, 600))} className="rounded-lg" />
              )}
              {form.storeOwn ? (
                <p className={hint}>It continues the sentence that starts with "Hello" and the customer's name, so begin without a capital letter. One paragraph: WhatsApp allows no line breaks here.</p>
              ) : (
                <p className={hint}>Type {"{name}"} where the customer's first name should go.</p>
              )}
            </div>
          );
        })}

        {form.codeButton != null && (
          <div className="space-y-1.5">
            <Label htmlFor="promotion-code" className={fieldLabel}>Code the button copies</Label>
            <Input
              id="promotion-code"
              value={fields.code}
              onChange={(e) => change({ code: e.target.value.toUpperCase().replace(/\s/g, "").slice(0, 15) })}
              className="rounded-lg font-mono"
              placeholder="FESTIVE10"
            />
            <p className={hint}>Must be an active code from Coupons, at most 15 characters.</p>
          </div>
        )}

        {form.linkButton != null && (
          <div className="space-y-1.5">
            <Label htmlFor="promotion-link" className={fieldLabel}>Page the "{form.linkLabel}" button opens</Label>
            <div className="flex">
              <span className="flex h-10 max-w-[55%] items-center truncate rounded-l-lg border border-r-0 border-border bg-secondary/60 px-3 text-[12px] text-muted-foreground font-body">
                {form.linkBase}
              </span>
              <Input
                id="promotion-link"
                value={fields.linkEnding}
                onChange={(e) => change({ linkEnding: e.target.value.replace(/\s/g, "").slice(0, 300) })}
                className="min-w-0 flex-1 rounded-l-none rounded-r-lg"
                placeholder="shop"
              />
            </div>
            <p className={hint}>"shop" for all perfumes, or the end of any page's address, such as product/white-oud.</p>
          </div>
        )}

        {problem && (
          <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm font-body">{problem}</p>
        )}

        {preview ? (
          <div className="space-y-3 rounded-lg bg-secondary/50 p-4">
            <p className="text-sm font-body">
              <span className="font-medium">Goes to {preview.recipients} {preview.recipients === 1 ? "customer" : "customers"}</span>
              {preview.recipients < preview.reachable && <> of {preview.reachable}</>}.
            </p>
            {preview.recipients < preview.reachable && (
              <p className={hint}>
                WhatsApp lets the store start conversations with {preview.dailyLimit.toLocaleString("en-IN")} different customers per 24 hours,
                and {preview.keptFreeForOrders} of those are kept free for order messages. The rest come first the next time you send.
              </p>
            )}
            <p className="text-sm font-body">
              About <span className="font-medium">{rupees(preview.estimatedCost)}</span> before GST, if every message is delivered.
            </p>
            <p className={hint}>Meta charges for each promotional message it delivers, on the payment method in your Meta account.</p>
            <Button
              onClick={() => setConfirming(true)}
              disabled={preview.recipients === 0}
              className="h-11 w-full gap-2 rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium"
            >
              <Megaphone size={14} /> Send to {preview.recipients} {preview.recipients === 1 ? "customer" : "customers"}
            </Button>
            {preview.recipients === 0 && (
              <p className={hint}>
                {preview.reachable === 0
                  ? "No customer has a mobile number WhatsApp can reach yet."
                  : "Today's limit is used up. Try again tomorrow."}
              </p>
            )}
          </div>
        ) : (
          <Button
            variant="outline"
            onClick={check}
            disabled={checking}
            className="h-11 w-full rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium"
          >
            {checking ? "Checking…" : "Check who gets it and what it costs"}
          </Button>
        )}
      </div>

      {/* The message as a customer sees it */}
      <div>
        <p className={`${heading} mb-2`}>As the customer sees it</p>
        <div className="rounded-xl bg-[#e7ddd3] p-4">
          <div className="overflow-hidden rounded-lg bg-white text-[#111b21] shadow-sm">
            {picture
              ? <img src={picture.preview} alt="" className="max-h-48 w-full object-cover" />
              : form.header === "IMAGE" && (
                <div className="flex h-28 items-center justify-center bg-[#f0f2f5] text-[11px] font-body text-[#667781]">Your picture</div>
              )}
            <div className="px-3 py-2.5">
              {form.headerText && (
                <p className="mb-1 text-sm font-body font-semibold">{filledIn(form.headerText, [fields.heading])}</p>
              )}
              <p className="whitespace-pre-line break-words text-sm font-body leading-relaxed">
                {preview ? preview.sample : filledIn(form.text, fields.values)}
              </p>
              {form.footer && <p className="mt-1.5 text-[11px] font-body text-[#667781]">{form.footer}</p>}
            </div>
            {form.linkButton != null && (
              <p className="flex items-center justify-center gap-1.5 border-t border-[#e9edef] py-2.5 text-sm font-body text-[#027eb5]">
                <ExternalLink size={13} /> {form.linkLabel}
              </p>
            )}
            {form.codeButton != null && (
              <p className="border-t border-[#e9edef] py-2.5 text-center text-sm font-body text-[#027eb5]">Copy offer code</p>
            )}
            {form.otherButtons.map((label) => (
              <p key={label} className="border-t border-[#e9edef] py-2.5 text-center text-sm font-body text-[#027eb5]">{label}</p>
            ))}
          </div>
        </div>
        {(preview?.link || (form.linkButton != null && form.linkBase)) && (
          <p className={`${hint} mt-2 break-all`}>
            The button opens {preview?.link ?? `${form.linkBase}${fields.linkEnding}`}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      {composer}

      {connected && notUsable.length > 0 && (
        <div className="rounded-xl border border-border p-5">
          <p className={heading}>Templates that cannot be sent from here</p>
          <ul className="mt-3 space-y-1.5">
            {notUsable.map((candidate) => (
              <li key={keyOf(candidate)} className="text-[12px] font-body">
                <span className="font-medium">{templateTitle(candidate.name)}</span>
                <span className="text-muted-foreground">: {candidate.whyNotUsable}.</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h2 className={`${heading} mb-3`}>Sent so far</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground font-body">No promotion has been sent yet.</p>
        ) : (
          <div className="space-y-3">
            {history.map((sent) => (
              <div key={sent.id} className="rounded-xl border border-border p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="min-w-0 break-words text-sm font-body font-medium">{sent.name}</p>
                  <p className="flex-shrink-0 text-[11px] text-muted-foreground font-body">{messageTime(sent.sentAt)}</p>
                </div>
                <p className="mt-1.5 line-clamp-2 text-[12px] text-muted-foreground font-body">{sent.message}</p>
                <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12px] font-body">
                  {([
                    ["Sent to", sent.recipients],
                    ["Delivered", sent.delivered],
                    ["Read", sent.read],
                    ["Not delivered", sent.failed],
                    ["Still going out", sent.waiting + sent.accepted],
                  ] as const).filter(([label, count]) => count > 0 || label === "Sent to" || label === "Delivered").map(([label, count]) => (
                    <div key={label} className="flex gap-1.5">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="font-medium">{count}</dd>
                    </div>
                  ))}
                  <div className="flex gap-1.5">
                    <dt className="text-muted-foreground">Estimate</dt>
                    <dd className="font-medium">{rupees(sent.estimatedCost)}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        )}
      </div>

      <AlertDialog open={confirming} onOpenChange={(open) => { if (!sending) setConfirming(open); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl tracking-wider">
              Send to {preview?.recipients} {preview?.recipients === 1 ? "customer" : "customers"}?
            </AlertDialogTitle>
            <AlertDialogDescription className="font-body">
              It goes out at once and cannot be taken back. Meta will charge about {rupees(preview?.estimatedCost ?? 0)} before GST
              for the messages it delivers.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sending}>Not yet</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); send(); }} disabled={sending}>
              {sending ? "Sending…" : "Send now"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Promotions;
