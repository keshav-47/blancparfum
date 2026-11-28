import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { uploadPicture, serverMessage } from "@/api/whatsappApi";
import { NotAPictureWhatsAppSends, readyForWhatsApp } from "@/lib/pictures";
import { useToast } from "@/hooks/use-toast";

/** A picture WhatsApp has been handed and can send, with a copy to show while writing the message. */
export interface PickedPicture {
  /** The id WhatsApp gave the picture. */
  id: string;
  type: string;
  /** An address of the chosen file that works in this browser tab only. */
  preview: string;
}

interface Props {
  picture: PickedPicture | null;
  onChange: (picture: PickedPicture | null) => void;
  disabled?: boolean;
  /** Says what choosing does, for a screen reader and as the button's hint. */
  label?: string;
  /** With "button" the control is a labelled button instead of an icon. */
  look?: "icon" | "button";
}

/**
 * Chooses a picture to go with a WhatsApp message. The file is handed to WhatsApp at once,
 * which is what lets the same picture go to one customer or to hundreds; nothing reaches
 * a customer until the message itself is sent.
 */
const PicturePicker = ({ picture, onChange, disabled = false, label = "Add a picture", look = "icon" }: Props) => {
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  // The preview is a piece of memory the browser holds until told to let go
  const preview = picture?.preview;
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const chosen = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const ready = await readyForWhatsApp(file);
      const uploaded = await uploadPicture(ready);
      onChange({ ...uploaded, preview: URL.createObjectURL(ready) });
    } catch (error) {
      toast({
        title: error instanceof NotAPictureWhatsAppSends
          ? error.message
          : serverMessage(error) ?? "The picture could not be uploaded. Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      // Choosing the same file again after removing it must count as a choice
      if (input.current) input.current.value = "";
    }
  };

  if (picture) {
    return (
      <div className="relative inline-block flex-shrink-0">
        <img src={picture.preview} alt="The picture that will be sent" className="h-10 w-10 rounded-md border border-border object-cover" />
        <button
          type="button"
          onClick={() => onChange(null)}
          disabled={disabled}
          aria-label="Remove the picture"
          className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-foreground text-background"
        >
          <X size={10} />
        </button>
      </div>
    );
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label={label}
        onChange={(e) => chosen(e.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={disabled || uploading}
        title={label}
        className={look === "button"
          ? "inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-[11px] uppercase tracking-[0.13em] font-body font-medium text-muted-foreground transition-colors hover:border-foreground hover:text-foreground disabled:opacity-60"
          : "flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-foreground hover:text-foreground disabled:opacity-60"}
      >
        <ImagePlus size={15} aria-hidden />
        {look === "button" && <span>{uploading ? "Uploading…" : label}</span>}
        {look === "icon" && uploading && <span className="sr-only">Uploading…</span>}
      </button>
    </>
  );
};

export default PicturePicker;
