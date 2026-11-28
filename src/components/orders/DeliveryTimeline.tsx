import type { ShipmentEvent } from "@/types";
import { formatDeliveryTime } from "@/lib/delivery";

/** The history of a delivery, newest update first. */
const DeliveryTimeline = ({ events }: { events: ShipmentEvent[] }) => {
  if (events.length === 0) {
    return <p className="text-sm text-muted-foreground font-body">No updates yet.</p>;
  }

  return (
    <ol className="relative ml-1.5 space-y-4 border-l border-border">
      {events.map((event, index) => (
        <li key={`${event.occurredAt}-${index}`} className="relative pl-5">
          <span
            aria-hidden
            className={`absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full ${index === 0 ? "bg-foreground" : "bg-border"}`}
          />
          <p className={`text-sm font-body ${index === 0 ? "font-medium" : "text-muted-foreground"}`}>{event.description}</p>
          <p className="text-[11px] text-muted-foreground font-body">
            {[event.location, formatDeliveryTime(event.occurredAt)].filter(Boolean).join(" · ")}
          </p>
        </li>
      ))}
    </ol>
  );
};

export default DeliveryTimeline;
