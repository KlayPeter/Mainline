export const portraitSize = 512;

export async function readPortrait(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error("请选择不超过 10 MB 的 JPG、PNG 或 WebP 图片。");
  }
  const source = new Image();
  const url = URL.createObjectURL(file);
  try {
    source.src = url;
    await source.decode();
    return source;
  } catch {
    throw new Error("无法打开这张图片，请换一张。");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface Crop {
  zoom: number;
  x: number;
  y: number;
}

export function pan(crop: Crop, width: number, height: number, dx: number, dy: number): Crop {
  const side = Math.min(width, height) / crop.zoom;
  const move = (value: number, length: number, delta: number) =>
    length <= side ? value : Math.max(0, Math.min(1, value - delta * side / (length - side)));
  return { zoom: crop.zoom, x: move(crop.x, width, dx), y: move(crop.y, height, dy) };
}

export function drawPortrait(canvas: HTMLCanvasElement, source: HTMLImageElement, crop: Crop, comic: boolean) {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("当前浏览器无法预览图片。");
  const { naturalWidth: width, naturalHeight: height } = source;
  const size = Math.min(width, height) / crop.zoom;
  context.fillStyle = "#ffe9be";
  context.fillRect(0, 0, portraitSize, portraitSize);
  context.drawImage(source, (width - size) * crop.x, (height - size) * crop.y,
    size, size, 0, 0, portraitSize, portraitSize);
  if (!comic) return;

  // Stagger the ink dots and preserve a separate shadow tone for warm midtones.
  const frame = context.getImageData(0, 0, portraitSize, portraitSize);
  const pixels = frame.data;
  const ink = [17, 16, 20];
  const teal = [26, 123, 139];
  const shadow = [174, 78, 46];
  const amber = [250, 159, 92];
  const highlight = [255, 201, 139];
  const paper = [255, 235, 196];
  const light = new Uint8Array(portraitSize ** 2);
  for (let i = 0; i < light.length; i++) {
    light[i] = (pixels[i * 4] * 3 + pixels[i * 4 + 1] * 6 + pixels[i * 4 + 2]) / 10;
  }
  for (let i = 0; i < light.length; i++) {
    const x = i % portraitSize;
    const y = Math.floor(i / portraitSize);
    const edge = (x > 1 && Math.abs(light[i] - light[i - 2]) > 45)
      || (y > 1 && Math.abs(light[i] - light[i - portraitSize * 2]) > 45);
    const dot = (x + y) % 6 === 0 && (x - y) % 6 === 0;
    const tone = light[i] - (dot ? 72 : 0);
    const warm = pixels[i * 4] > pixels[i * 4 + 2] + 12;
    let color = paper;
    if (edge || tone < 66) color = ink;
    else if (!warm && tone < 150) color = teal;
    else if (tone < 113) color = shadow;
    else if (tone < 163) color = amber;
    else if (tone < 204) color = highlight;
    pixels[i * 4] = color[0];
    pixels[i * 4 + 1] = color[1];
    pixels[i * 4 + 2] = color[2];
  }
  context.putImageData(frame, 0, 0);
}
