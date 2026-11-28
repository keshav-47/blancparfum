/** WhatsApp's own limits for a picture it is asked to send. */
export const LARGEST_PICTURE_BYTES = 5 * 1024 * 1024;
const KINDS_WHATSAPP_SENDS = ["image/jpeg", "image/png"];

/** A phone photo is far larger than a chat needs; beyond these it is made smaller before it is sent. */
const LONGEST_EDGE = 1600;
const SMALL_ENOUGH_BYTES = 1024 * 1024;

export class NotAPictureWhatsAppSends extends Error {}

/** The size a picture is brought down to: its longest edge at most `longest`, its shape kept. */
export const fitted = (width: number, height: number, longest = LONGEST_EDGE): { width: number; height: number } => {
  const scale = Math.min(1, longest / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
};

/**
 * Gets a picture ready for WhatsApp, which takes JPEG and PNG up to 5 MB. A large photo
 * is scaled down and saved as a JPEG in the browser, so that a photo straight from a
 * phone camera goes through and uploads in a moment.
 *
 * @throws NotAPictureWhatsAppSends for anything else, an iPhone's HEIC file for instance
 */
export const readyForWhatsApp = async (file: File): Promise<Blob> => {
  const known = KINDS_WHATSAPP_SENDS.includes(file.type);
  const asItIs = known && file.size <= SMALL_ENOUGH_BYTES;
  if (asItIs) return file;

  try {
    const bitmap = await createImageBitmap(file);
    const size = fitted(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const pen = canvas.getContext("2d");
    if (!pen) throw new Error("no canvas");
    // A JPEG has no transparency; what was see-through becomes white, not black
    pen.fillStyle = "#ffffff";
    pen.fillRect(0, 0, size.width, size.height);
    pen.drawImage(bitmap, 0, 0, size.width, size.height);
    bitmap.close?.();

    const smaller = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    if (smaller && smaller.size <= LARGEST_PICTURE_BYTES) return smaller;
  } catch {
    // The browser could not open the file as a picture, or cannot draw. What it is decides below.
  }

  if (known && file.size <= LARGEST_PICTURE_BYTES) return file;
  throw new NotAPictureWhatsAppSends(
    known
      ? "This picture is larger than the 5 MB WhatsApp takes. Save a smaller copy and try again."
      : "WhatsApp sends JPEG and PNG pictures. Save this one as a JPEG and try again.",
  );
};
