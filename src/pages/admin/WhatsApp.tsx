import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Inbox as InboxIcon, Megaphone, Settings2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PhoneNotifications from "@/components/admin/PhoneNotifications";
import Inbox from "@/components/admin/whatsapp/Inbox";
import Promotions from "@/components/admin/whatsapp/Promotions";
import Setup from "@/components/admin/whatsapp/Setup";
import { fetchWhatsAppSetup } from "@/api/whatsappApi";
import { UNREAD_MAY_HAVE_CHANGED } from "@/lib/whatsapp";
import type { WhatsAppSetupState } from "@/types";

const TABS = ["inbox", "promotions", "setup"] as const;
type Tab = (typeof TABS)[number];

/** WhatsApp as the store works with it: what customers wrote, promotions, and the connection itself. */
const AdminWhatsApp = () => {
  // The open tab and conversation live in the address, so the alert email can link straight to them
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("tab");
  const phone = searchParams.get("phone");
  const tab: Tab = TABS.includes(requested as Tab) ? (requested as Tab) : "inbox";

  // undefined while loading, null when it could not be loaded
  const [setup, setSetup] = useState<WhatsAppSetupState | null | undefined>(undefined);

  const loadSetup = useCallback(() => {
    setSetup(undefined);
    fetchWhatsAppSetup().then(setSetup).catch(() => setSetup(null));
  }, []);

  useEffect(() => { loadSetup(); }, [loadSetup]);

  const openTab = (value: string) => setSearchParams(value === "inbox" ? {} : { tab: value }, { replace: true });
  const openConversation = useCallback(
    (number: string | null) => setSearchParams(number ? { phone: number } : {}, { replace: true }),
    [setSearchParams],
  );
  const unreadChanged = useCallback(() => window.dispatchEvent(new Event(UNREAD_MAY_HAVE_CHANGED)), []);

  const connected = setup?.canSend === true;

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-2xl tracking-wider">WhatsApp</h1>
        <p className="mt-1 text-sm text-muted-foreground font-body">
          Order updates go out by themselves. Here you read and answer what customers write, and send promotions.
        </p>
      </div>

      {setup && !connected && tab !== "setup" && (
        <div className="mb-6 rounded-xl border border-amber-600/30 bg-amber-500/10 p-4">
          <p className="text-sm font-body">
            WhatsApp is not connected yet, so nothing is being sent.{" "}
            <button type="button" onClick={() => openTab("setup")} className="underline">See what is still to do</button>.
          </p>
        </div>
      )}

      <Tabs value={tab} onValueChange={openTab}>
        <TabsList className="mb-6 h-auto w-full justify-start gap-6 rounded-none border-b border-border bg-transparent px-0">
          {[
            { value: "inbox", label: "Inbox", icon: InboxIcon },
            { value: "promotions", label: "Promotions", icon: Megaphone },
            { value: "setup", label: "Setup", icon: Settings2 },
          ].map((item) => (
            <TabsTrigger
              key={item.value}
              value={item.value}
              className="flex items-center gap-2 rounded-none border-b-2 border-transparent px-0 pb-3 text-[11px] uppercase tracking-[0.15em] font-body font-medium data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none"
            >
              <item.icon size={14} strokeWidth={1.5} /> {item.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="inbox" className="mt-0">
          <div className="mb-6"><PhoneNotifications /></div>
          <Inbox phone={phone} onOpen={openConversation} onRead={unreadChanged} />
        </TabsContent>
        <TabsContent value="promotions" className="mt-0">
          {setup === undefined
            ? <p className="text-sm text-muted-foreground font-body">Loading…</p>
            : <Promotions connected={connected} onOpenSetup={() => openTab("setup")} />}
        </TabsContent>
        <TabsContent value="setup" className="mt-0">
          <Setup state={setup} onReload={loadSetup} />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminWhatsApp;
