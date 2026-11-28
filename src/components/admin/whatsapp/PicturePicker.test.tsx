import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PicturePicker from "@/components/admin/whatsapp/PicturePicker";

const api = vi.hoisted(() => ({ uploadPicture: vi.fn() }));
vi.mock("@/api/whatsappApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/whatsappApi")>()),
  ...api,
}));

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const onChange = vi.fn();
const photo = new File([new Uint8Array(1200)], "parcel.jpg", { type: "image/jpeg" });
const choose = (file: File) => fireEvent.change(screen.getByLabelText("Add a picture"), { target: { files: [file] } });

beforeEach(() => {
  api.uploadPicture.mockReset();
  toast.mockReset();
  onChange.mockReset();
  // The test browser has no memory addresses for files
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
});

describe("choosing a picture for a WhatsApp message", () => {
  it("hands the picture to WhatsApp at once and reports the id it was given", async () => {
    api.uploadPicture.mockResolvedValue({ id: "1479537139650973", type: "image/jpeg" });
    render(<PicturePicker picture={null} onChange={onChange} />);

    choose(photo);

    await waitFor(() => expect(onChange).toHaveBeenCalledWith({ id: "1479537139650973", type: "image/jpeg", preview: "blob:preview" }));
    expect(api.uploadPicture).toHaveBeenCalledWith(photo);
  });

  it("does not upload what WhatsApp cannot send, and says why", async () => {
    render(<PicturePicker picture={null} onChange={onChange} />);

    choose(new File([new Uint8Array(900)], "IMG_0042.HEIC", { type: "image/heic" }));

    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(toast.mock.calls[0][0].title).toContain("WhatsApp sends JPEG and PNG pictures");
    expect(api.uploadPicture).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows the server's reason when the upload is refused", async () => {
    api.uploadPicture.mockRejectedValue({ response: { data: { message: "WhatsApp is not connected yet. See WhatsApp, then Setup." } } });
    render(<PicturePicker picture={null} onChange={onChange} />);

    choose(photo);

    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(toast.mock.calls[0][0].title).toBe("WhatsApp is not connected yet. See WhatsApp, then Setup.");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows the chosen picture and lets it be taken off again", () => {
    render(<PicturePicker picture={{ id: "1479537139650973", type: "image/jpeg", preview: "blob:preview" }} onChange={onChange} />);

    expect(screen.getByAltText("The picture that will be sent")).toHaveAttribute("src", "blob:preview");
    fireEvent.click(screen.getByRole("button", { name: "Remove the picture" }));

    expect(onChange).toHaveBeenCalledWith(null);
  });
});
