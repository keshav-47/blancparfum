import { describe, expect, it } from "vitest";
import {
  blankLabels,
  filledIn,
  isPictureTwin,
  messageKindLabel,
  pictureTwinOf,
  numberForReading,
  templateTitle,
  timeLeftToAnswer,
} from "@/lib/whatsapp";
import { codeFromLink } from "@/lib/rememberedCode";
import type { WhatsAppTemplateForm } from "@/types";

const form = (name: string, blanks: number): WhatsAppTemplateForm => ({
  name, language: "en", storeOwn: true, text: "", blanks, header: null, headerText: null, footer: null,
  linkButton: 0, linkLabel: "Shop now", linkBase: "https://blancparfum.in/", codeButton: null, otherButtons: [], whyNotUsable: null,
});

describe("how a WhatsApp number is shown", () => {
  it("writes an Indian number the way people do, however it is stored", () => {
    expect(numberForReading("+919876543210")).toBe("+91 98765 43210");
    expect(numberForReading("919876543210")).toBe("+91 98765 43210");
    expect(numberForReading("9876543210")).toBe("+91 98765 43210");
  });

  it("leaves what it does not recognise as it came", () => {
    expect(numberForReading("+447911123456")).toBe("+447911123456");
    expect(numberForReading(null)).toBe("");
  });
});

describe("the 24 hours the store has to answer in its own words", () => {
  const now = new Date("2026-12-01T10:00:00Z");

  it("says how long is left", () => {
    expect(timeLeftToAnswer("2026-12-02T09:30:00Z", now)).toBe("23 hours");
    expect(timeLeftToAnswer("2026-12-01T11:10:00Z", now)).toBe("1 hour");
    expect(timeLeftToAnswer("2026-12-01T10:25:00Z", now)).toBe("25 min");
  });

  it("is over once the time has passed, or when the customer never wrote", () => {
    expect(timeLeftToAnswer("2026-12-01T09:59:00Z", now)).toBeNull();
    expect(timeLeftToAnswer(null, now)).toBeNull();
    expect(timeLeftToAnswer("not a date", now)).toBeNull();
  });
});

describe("a template as the admin fills it in", () => {
  it("shows what was typed in place of each blank, and the blank itself where nothing was", () => {
    const text = "Hello {{1}}, {{2}} Use the code {{3}} at checkout.";

    expect(filledIn(text, ["{name}", "ten percent off this week.", ""]))
      .toBe("Hello Asha, ten percent off this week. Use the code {{3}} at checkout.");
  });

  it("labels the store's own templates in the store's words and any other by number", () => {
    expect(blankLabels(form("offer_with_code", 3))).toEqual(["Customer's first name", "Your message", "Discount code"]);
    expect(blankLabels(form("diwali_special", 2))).toEqual(["Blank {{1}}", "Blank {{2}}"]);
  });

  it("treats a store template and its twin with a picture as one kind of message", () => {
    const offer = form("offer_with_code", 3);
    const offerWithPicture = form("offer_with_code_picture", 3);
    const fromWhatsAppManager = { ...form("diwali_picture", 2), storeOwn: false };

    expect(isPictureTwin(offerWithPicture)).toBe(true);
    expect(isPictureTwin(offer)).toBe(false);
    expect(isPictureTwin(fromWhatsAppManager)).toBe(false);
    expect(pictureTwinOf(offer, [offer, offerWithPicture])).toBe(offerWithPicture);
    expect(pictureTwinOf(offer, [offer])).toBeNull();
    expect(blankLabels(offerWithPicture)).toEqual(["Customer's first name", "Your message", "Discount code"]);
  });

  it("says a template's name the way a person would", () => {
    expect(templateTitle("order_out_for_delivery")).toBe("Order out for delivery");
  });
});

describe("what kind of message a bubble is", () => {
  it("names the ones nobody typed, and leaves a typed reply and a customer's message unlabelled", () => {
    expect(messageKindLabel("ORDER_SHIPPED")).toBe("Order update");
    expect(messageKindLabel("PROMOTION")).toBe("Offer");
    expect(messageKindLabel("AUTO_REPLY")).toBe("Automatic reply");
    expect(messageKindLabel("REPLY")).toBeNull();
    expect(messageKindLabel("INCOMING")).toBeNull();
  });
});

describe("a discount code arriving in a link", () => {
  it("is taken in capitals whatever way it was typed", () => {
    expect(codeFromLink("festive10")).toBe("FESTIVE10");
    expect(codeFromLink("  Welcome-10 ")).toBe("WELCOME-10");
  });

  it("is ignored when it could not be a code", () => {
    expect(codeFromLink(null)).toBeNull();
    expect(codeFromLink("")).toBeNull();
    expect(codeFromLink("ab")).toBeNull();
    expect(codeFromLink("<script>alert(1)</script>")).toBeNull();
    expect(codeFromLink("TEN PERCENT")).toBeNull();
  });
});
