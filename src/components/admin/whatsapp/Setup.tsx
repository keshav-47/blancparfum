import { useState } from "react";
import { CheckCircle2, CircleDashed, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { submitMissingTemplates, serverMessage } from "@/api/whatsappApi";
import { BASE_URL } from "@/config/api";
import { templatePurpose, templateTitle } from "@/lib/whatsapp";
import { useToast } from "@/hooks/use-toast";
import type { WhatsAppSetupState, WhatsAppTemplateState } from "@/types";

const heading = "text-[11px] uppercase tracking-[0.15em] text-muted-foreground font-body font-medium";
const hint = "text-[12px] text-muted-foreground font-body leading-relaxed";

/** What each missing setting is, for the person who has to find it in Meta's pages. */
const settingMeaning: Record<string, string> = {
  WHATSAPP_ENABLED: "Set to true once everything else is filled in",
  WHATSAPP_PHONE_NUMBER_ID: "The \"Phone number ID\" of the store's number, in the app's WhatsApp > API Setup page",
  WHATSAPP_BUSINESS_ACCOUNT_ID: "The \"WhatsApp Business Account ID\", on the same page",
  WHATSAPP_APP_ID: "The app's own ID, shown at the top of the app's dashboard. Needed only to send the wordings with a picture for approval",
  WHATSAPP_ACCESS_TOKEN: "A permanent token of a system user with the two WhatsApp permissions",
  WHATSAPP_APP_SECRET: "The \"App secret\", in the app's Settings > Basic page",
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: "Any long random text you make up; you type the same text into Meta's webhook form",
};

const stateLook: Record<string, { label: string; className: string }> = {
  APPROVED: { label: "Approved", className: "bg-green-600/15 text-green-700 border-green-600/30" },
  PENDING: { label: "Waiting for WhatsApp", className: "bg-yellow-600/15 text-yellow-700 border-yellow-600/30" },
  IN_APPEAL: { label: "In appeal", className: "bg-yellow-600/15 text-yellow-700 border-yellow-600/30" },
  REJECTED: { label: "Rejected", className: "bg-red-600/15 text-red-700 border-red-600/30" },
  PAUSED: { label: "Paused by WhatsApp", className: "bg-red-600/15 text-red-700 border-red-600/30" },
  DISABLED: { label: "Disabled by WhatsApp", className: "bg-red-600/15 text-red-700 border-red-600/30" },
  NOT_SUBMITTED: { label: "Not sent for approval", className: "bg-zinc-500/15 text-zinc-700 border-zinc-500/30" },
  NOT_CONNECTED: { label: "Not connected", className: "bg-zinc-500/15 text-zinc-700 border-zinc-500/30" },
};

const qualityWords: Record<string, string> = {
  GREEN: "Good: customers are receiving the store's messages well",
  YELLOW: "Middling: some customers have blocked or reported the store's messages",
  RED: "Poor: many customers have blocked or reported the store's messages. Send less, and only what they asked for.",
};

interface Props {
  /** undefined while loading, null when it could not be loaded */
  state: WhatsAppSetupState | null | undefined;
  onReload: () => void;
}

/** How far the connection to WhatsApp has got, and what is still to do. */
const Setup = ({ state, onReload }: Props) => {
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [openTemplate, setOpenTemplate] = useState<string | null>(null);

  if (state === undefined) return <p className="text-sm text-muted-foreground font-body">Asking WhatsApp…</p>;
  if (state === null) {
    return (
      <div className="rounded-xl border border-border p-6">
        <p className="text-sm font-body">The state of the connection could not be loaded.</p>
        <Button variant="outline" onClick={onReload} className="mt-4 rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium">Try again</Button>
      </div>
    );
  }

  const missing = state.templates.filter((template) => template.state === "NOT_SUBMITTED");
  const webhookAddress = `${BASE_URL}/webhooks/whatsapp`;

  const submit = async () => {
    setSubmitting(true);
    try {
      const results = await submitMissingTemplates();
      const refused = results.filter((result) => !result.accepted);
      if (refused.length === 0) {
        toast({ title: `${results.length} templates sent for approval`, description: "WhatsApp usually answers within minutes, sometimes a day." });
      } else {
        toast({
          title: `${results.length - refused.length} sent, ${refused.length} refused`,
          description: `${templateTitle(refused[0].name)}: ${refused[0].problem}`,
          variant: "destructive",
        });
      }
      onReload();
    } catch (error) {
      toast({ title: serverMessage(error) ?? "The templates could not be sent. Please try again.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const steps: { done: boolean; title: string; detail: React.ReactNode }[] = [
    {
      done: state.canSend && !state.problem,
      title: "The server knows the store's number and may send with it",
      detail: state.stillNeeded.filter((name) => !["WHATSAPP_APP_SECRET", "WHATSAPP_WEBHOOK_VERIFY_TOKEN", "WHATSAPP_APP_ID"].includes(name)).length > 0
        ? "Some settings are missing on the server; they are listed below."
        : state.problem ?? (state.number ? `Sending as ${state.number}${state.displayName ? `, shown to customers as "${state.displayName}"` : ""}.` : null),
    },
    {
      done: state.canReceive && !state.stillNeeded.includes("WHATSAPP_WEBHOOK_VERIFY_TOKEN"),
      title: "WhatsApp can report back: delivery ticks and customers' replies",
      detail: "Needs the app secret and the verify token on the server, and the webhook address below entered in Meta's app.",
    },
    {
      done: state.templates.length > 0 && state.templates.every((template) => template.state === "APPROVED"),
      title: "WhatsApp has approved the store's messages",
      detail: `${state.templates.filter((template) => template.state === "APPROVED").length} of ${state.templates.length} approved.`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className={heading}>Connection</p>
            <p className="mt-1 font-display text-xl tracking-wide">
              {state.canSend && !state.problem ? "Connected" : state.switchedOn ? "Not working yet" : "Switched off"}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onReload} className="gap-2 text-[11px] uppercase tracking-[0.13em] font-body">
            <RefreshCw size={12} /> Check again
          </Button>
        </div>

        <ol className="mt-5 space-y-4">
          {steps.map((step) => (
            <li key={step.title} className="flex items-start gap-3">
              {step.done
                ? <CheckCircle2 size={18} className="mt-0.5 flex-shrink-0 text-green-600" aria-label="Done" />
                : <CircleDashed size={18} className="mt-0.5 flex-shrink-0 text-muted-foreground" aria-label="Still to do" />}
              <div className="min-w-0">
                <p className="text-sm font-body font-medium">{step.title}</p>
                {step.detail && <p className={`${hint} mt-0.5 break-words`}>{step.detail}</p>}
              </div>
            </li>
          ))}
        </ol>

        {state.quality && (
          <p className={`${hint} mt-5 border-t border-border pt-4`}>
            <span className="text-foreground">Standing of the number.</span> {qualityWords[state.quality] ?? state.quality}
          </p>
        )}
      </div>

      {state.stillNeeded.length > 0 && (
        <div className="rounded-xl border border-amber-600/30 bg-amber-500/10 p-5">
          <p className="text-[11px] uppercase tracking-[0.15em] font-body font-semibold text-amber-800">Missing on the server</p>
          <p className="mt-2 text-sm font-body">
            These go into the server's <code className="font-mono text-[12px]">.env</code> file, after which the server is restarted.
            They are secrets: nobody should send them in a chat or an email.
          </p>
          <dl className="mt-3 space-y-2">
            {state.stillNeeded.map((name) => (
              <div key={name}>
                <dt className="font-mono text-[12px]">{name}</dt>
                <dd className={hint}>{settingMeaning[name]}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <div className="rounded-xl border border-border p-5">
        <p className={heading}>For Meta's webhook form</p>
        <dl className="mt-3 space-y-2 text-sm font-body">
          <div>
            <dt className={hint}>Callback URL</dt>
            <dd className="break-all font-mono text-[12px]">{webhookAddress}</dd>
          </div>
          <div>
            <dt className={hint}>Verify token</dt>
            <dd>The text you chose for WHATSAPP_WEBHOOK_VERIFY_TOKEN</dd>
          </div>
          <div>
            <dt className={hint}>Field to subscribe to</dt>
            <dd className="font-mono text-[12px]">messages</dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-border p-5">
        <p className={heading}>Limits and prices</p>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <p className="font-display text-2xl">{state.writtenToToday} <span className="text-sm text-muted-foreground font-body">of {state.dailyLimit.toLocaleString("en-IN")}</span></p>
            <p className={hint}>different customers written to first in the last 24 hours. {state.keptFreeForOrders} are kept free for order messages.</p>
          </div>
          <div>
            <p className="font-display text-2xl">₹{state.priceOfAnOrderMessage.toFixed(3)}</p>
            <p className={hint}>for each order message delivered, before GST.</p>
          </div>
          <div>
            <p className="font-display text-2xl">₹{state.priceOfAnOffer.toFixed(2)}</p>
            <p className={hint}>for each promotional message delivered, before GST.</p>
          </div>
        </div>
        <p className={`${hint} mt-4`}>
          Answering a customer within 24 hours of their last message is free. The limit starts at 250 customers and rises to 2,000
          once Meta has verified the business; the server is then told through WHATSAPP_DAILY_LIMIT.
        </p>
      </div>

      <div className="rounded-xl border border-border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className={heading}>The store's messages</p>
            <p className={`${hint} mt-1 max-w-xl`}>
              WhatsApp lets a business start a conversation only with wording it has approved beforehand. These are the store's.
              A message whose wording is not approved yet is not sent; the email still is.
            </p>
          </div>
          {missing.length > 0 && (
            <Button onClick={submit} disabled={submitting} className="rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium">
              {submitting ? "Sending…" : `Send ${missing.length} for approval`}
            </Button>
          )}
        </div>

        <ul className="mt-4 divide-y divide-border">
          {state.templates.map((template: WhatsAppTemplateState) => {
            const look = stateLook[template.state] ?? { label: template.state, className: "bg-zinc-500/15 text-zinc-700 border-zinc-500/30" };
            const isOpen = openTemplate === template.name;
            return (
              <li key={template.name} className="py-3 first:pt-0 last:pb-0">
                <button
                  type="button"
                  onClick={() => setOpenTemplate(isOpen ? null : template.name)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start justify-between gap-3 text-left"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-body font-medium">{templateTitle(template.name)}</span>
                    <span className={`${hint} block`}>{templatePurpose[template.name]}</span>
                  </span>
                  <span className="flex flex-shrink-0 flex-col items-end gap-1">
                    <Badge variant="outline" className={`text-[10px] uppercase ${look.className}`}>{look.label}</Badge>
                    <span className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground font-body">
                      {template.category === "MARKETING" ? "Promotion" : "Order message"}
                    </span>
                  </span>
                </button>
                {template.note && <p className="mt-1.5 text-[12px] font-body text-amber-700">{template.note}</p>}
                {isOpen && (
                  <div className="mt-2 rounded-lg bg-secondary/50 p-3">
                    <p className="whitespace-pre-line break-words text-[13px] font-body leading-relaxed">{template.text}</p>
                    <p className={`${hint} mt-2`}>Button: {template.button}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

export default Setup;
