import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { ModalDialog } from "../../components/ModalDialog";
import { useOnboardingProfile } from "../onboarding/OnboardingContext";
import { drawPortrait, pan, portraitSize, readPortrait, type Crop } from "./portrait";

export default function PortraitEditor({ disabled }: { disabled: boolean }) {
  const { profile, saveAvatarImage } = useOnboardingProfile();
  const picker = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; crop: Crop } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [comic, setComic] = useState(true);
  const [crop, setCrop] = useState({ zoom: 1, x: 0.5, y: 0.5 });
  const open = Boolean(source || removing);
  const width = source?.naturalWidth ?? 0;
  const height = source?.naturalHeight ?? 0;

  useEffect(() => {
    if (!source || !canvas.current) return;
    try {
      drawPortrait(canvas.current, source, crop, comic);
    } catch {
      setError("图片预览失败，请换一张图片。");
      setSource(null);
    }
  }, [source, crop, comic]);

  async function choose(file: File) {
    setBusy(true);
    setError("");
    try {
      const image = await readPortrait(file);
      setCrop({ zoom: 1, x: 0.5, y: 0.5 });
      setComic(true);
      setSource(image);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "无法打开图片。");
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setRemoving(false);
    setSource(null);
    setError("");
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      const preview = canvas.current;
      let image = preview?.toDataURL("image/jpeg", 0.86);
      if (preview && image && image.length > 350_000) image = preview.toDataURL("image/jpeg", 0.7);
      if (!removing && !image) throw new Error();
      await saveAvatarImage(image ?? null);
      close();
    } catch {
      setError("保存失败，请确认本地服务已连接后重试。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="portrait-picker">
      <input hidden ref={picker} type="file" accept="image/jpeg,image/png,image/webp" aria-label="选择角色图片"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void choose(file);
        }} />
      <button type="button" className="primary-button" disabled={disabled || busy} onClick={() => picker.current?.click()}>
        {profile?.avatarImage ? "更换图片" : "上传角色图片"}
      </button>
      {profile?.avatarImage && (
        <button type="button" className="text-button" disabled={disabled || busy}
          onClick={() => { setError(""); setRemoving(true); }}>恢复默认角色</button>
      )}
      {!open && error && <p role="alert">{error}</p>}
      {open && createPortal(
        <ModalDialog ariaLabelledBy="portrait-title" busy={busy} onClose={close} dialogClassName="task-composer portrait-editor">
          <h2 id="portrait-title">{removing ? "恢复默认角色？" : "调整角色图片"}</h2>
          {removing ? <p>当前自定义图片将被移除，恢复上次的穿搭和动态姿态。</p> : (
            <>
              <canvas width={portraitSize} height={portraitSize} ref={canvas} aria-label="角色预览"
                onPointerDown={(event) => {
                  if (!event.isPrimary || busy) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  drag.current = { x: event.clientX, y: event.clientY, crop };
                }}
                onLostPointerCapture={() => { drag.current = null; }}
                onPointerMove={(event) => {
                  const start = drag.current;
                  if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
                  const size = event.currentTarget.clientWidth;
                  setCrop(pan(start.crop, width, height, (event.clientX - start.x) / size, (event.clientY - start.y) / size));
                }}
              />
              <small>放大后拖动图片，或用下方滑杆调整位置。</small>
              <label><input type="checkbox" checked={comic} disabled={busy} onChange={() => setComic(!comic)} /> 美漫印刷效果</label>
              {(["zoom", "x", "y"] as const).map((key) => (
                <label key={key}>{({ zoom: "缩放", x: "左右", y: "上下" })[key]}
                  <input type="range" min={key === "zoom" ? 1 : 0} max={key === "zoom" ? 4 : 1} step={0.01}
                    disabled={busy || (crop.zoom === 1 && ((key === "x" && width <= height) || (key === "y" && height <= width)))}
                    value={crop[key]} onChange={(event) => setCrop({ ...crop, [key]: event.target.valueAsNumber })} />
                </label>
              ))}
              <p>只保存裁剪图，随本地备份导出。自定义图片固定显示，恢复默认角色后可换装和切换姿态。</p>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <footer>
            <button className="text-button" type="button" disabled={busy} onClick={close}>取消</button>
            <button className="primary-button" type="button" disabled={busy} onClick={() => void save()}>
              {busy ? "保存中…" : removing ? "确认恢复" : "保存角色"}
            </button>
          </footer>
        </ModalDialog>,
        document.querySelector(".app-shell") ?? document.body,
      )}
    </div>
  );
}
