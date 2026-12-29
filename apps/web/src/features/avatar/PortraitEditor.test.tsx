import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import PortraitEditor from "./PortraitEditor";
import { drawPortrait, pan, portraitSize, readPortrait } from "./portrait";

const save = vi.fn();
vi.mock("../onboarding/OnboardingContext", () => ({
  useOnboardingProfile: () => ({ profile: { avatarImage: "saved" }, saveAvatarImage: save }),
}));

afterEach(() => {
  vi.restoreAllMocks();
  save.mockReset();
});

it("pans within the crop on each available axis and clamps drags past the edge", () => {
  const start = { x: 0.5, y: 0.5, zoom: 1 };
  expect(pan(start, 1000, 500, 0.25, 1)).toEqual({ ...start, x: 0.25 });
  expect(pan(start, 500, 1000, 1, -1)).toEqual({ ...start, y: 1 });
  expect(pan({ ...start, zoom: 2 }, 500, 500, 1, 0.3)).toEqual({ x: 0, y: 0.2, zoom: 2 });
});

it("crops to a square and applies the print treatment only when enabled", () => {
  const canvas = document.createElement("canvas");
  const source = new Image();
  Object.defineProperties(source, { naturalWidth: { value: 800 }, naturalHeight: { value: 400 } });
  const data = new Uint8ClampedArray(portraitSize ** 2 * 4);
  data.set([136, 110, 85, 255], 4);
  const context = {
    drawImage: vi.fn(), fillRect: vi.fn(), getImageData: () => ({ data }), putImageData: vi.fn(),
  };
  Object.defineProperty(canvas, "getContext", { value: () => context });
  const crop = { x: 1, y: 0.5, zoom: 2 };
  drawPortrait(canvas, source, crop, false);
  expect(context.drawImage).toHaveBeenCalledWith(source, 600, 100, 200, 200, 0, 0, 512, 512);
  expect(context.putImageData).not.toHaveBeenCalled();
  drawPortrait(canvas, source, crop, true);
  expect(context.putImageData).toHaveBeenCalledOnce();
  expect([...data.slice(4, 8)]).toEqual([250, 159, 92, 255]);
});

it("rejects non-image and oversized files before decoding", async () => {
  await expect(readPortrait(new File(["no"], "bad.svg", { type: "image/svg+xml" }))).rejects.toThrow("10 MB");
  const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "big.jpg", { type: "image/jpeg" });
  await expect(readPortrait(big)).rejects.toThrow("10 MB");
});

it("keeps the previous portrait on invalid selection, cancelled reset and failed save", async () => {
  render(<PortraitEditor disabled={false} />);
  fireEvent.change(screen.getByLabelText("选择角色图片"), { target: { files: [new File([], "bad")] } });
  expect(await screen.findByRole("alert")).toHaveTextContent("10 MB");
  fireEvent.click(screen.getByText("恢复默认角色"));
  fireEvent.click(screen.getByText("取消"));
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("恢复默认角色"));
  save.mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(screen.getByText("确认恢复"));
  expect(await screen.findByRole("alert")).toHaveTextContent("保存失败");
  fireEvent.click(screen.getByText("确认恢复"));
  expect(save).toHaveBeenLastCalledWith(null);
  await screen.findByRole("button", { name: "恢复默认角色" });
  expect(screen.queryByRole("dialog")).toBeNull();
});
