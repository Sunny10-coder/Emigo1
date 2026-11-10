import { useEffect, useRef, useState } from "react";
import { ImagePlus, RefreshCw, Zap, ZapOff } from "lucide-react";
import { cropSquareJpeg, shareJpegFile } from "@/lib/emigo/images";
import { addTogetherPhoto, listFriends, saveMemory, sharePhoto } from "@/lib/emigo/server";
import type { Friend } from "@/lib/emigo/types";
import { CreamButton, FriendPick, errText } from "./bits";
import type { Bag, View } from "./nav";

export function CameraScreen({ bag, view }: { bag: Bag; view: Extract<View, { name: "camera" }> }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [flash, setFlash] = useState(false);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [zoom, setZoom] = useState(1);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [friends, setFriends] = useState<Friend[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [step, setStep] = useState<"live" | "crop" | "send">("live");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [keep, setKeep] = useState(false);
  const [burst, setBurst] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void listFriends().then(setFriends).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (step !== "live") return;
    let stop = false;
    async function start() {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: facing },
        });
        if (stop) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setError("");
      } catch {
        if (!stop) setError("Camera is blocked. You can still choose a photo from your library.");
      }
    }
    void start();
    return () => {
      stop = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [facing, step]);

  async function useBlob(blob: Blob) {
    const next = await createImageBitmap(blob, { imageOrientation: "from-image" });
    bitmap?.close();
    setBitmap(next);
    setZoom(1);
    setPreview(cropSquareJpeg(next, 1, 900, 0.8));
    setStep("crop");
  }

  async function capture() {
    const video = videoRef.current;
    if (!video) return;
    if (flash) {
      const track = streamRef.current?.getVideoTracks()[0];
      const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
      if (track && caps?.torch) {
        await track.applyConstraints({ advanced: [{ torch: true } as MediaTrackConstraintSet] });
      } else {
        setBurst(true);
        window.setTimeout(() => setBurst(false), 120);
      }
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1080;
    canvas.height = video.videoHeight || 1440;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) return;
    await useBlob(blob);
    const track = streamRef.current?.getVideoTracks()[0];
    const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
    if (track && caps?.torch) {
      await track.applyConstraints({ advanced: [{ torch: false } as MediaTrackConstraintSet] }).catch(() => undefined);
    }
  }

  async function publish() {
    if (!bitmap) return;
    setBusy(true);
    setError("");
    try {
      const imageData = cropSquareJpeg(bitmap, zoom, 1280, 0.84);
      const thumbData = cropSquareJpeg(bitmap, zoom, 480, 0.8);
      if (view.mode === "memory") {
        await saveMemory({ data: { imageData, thumbData, caption } });
        bag.say("Saved to memories. This was not shared.");
      } else if (view.mode === "together" && view.togetherId) {
        await addTogetherPhoto({ data: { id: view.togetherId, imageData, thumbData } });
        bag.say("Your half is in. Theirs stays hidden until they send theirs.");
      } else {
        if (picked.length === 0) throw new Error("Choose at least one friend.");
        await sharePhoto({
          data: {
            imageData,
            thumbData,
            caption,
            recipientIds: picked,
            saveMemory: keep,
            askId: view.askId,
            kind: "photo",
          },
        });
        bag.say("Shared. Their feed and widget can pick it up on the next sync.");
      }
      await bag.reloadHome();
      bag.back();
    } catch (caught) {
      setError(errText(caught));
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" onClick={bag.back} className="text-sm text-muted">
          Close
        </button>
        <p className="text-sm font-semibold">
          {view.mode === "memory" ? "Private memory" : view.mode === "together" ? "Together photo" : "New photo"}
        </p>
        <span className="w-10" />
      </div>
      {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
      {step === "live" ? (
        <div className="relative overflow-hidden rounded-card bg-card">
          <video ref={videoRef} playsInline muted autoPlay className="frame-tall w-full object-cover" />
          {burst ? <div className="absolute inset-0 bg-on-photo" /> : null}
          <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-6">
            <button type="button" aria-label="Library" className="grid size-12 place-items-center rounded-full bg-ink/70 text-on-photo" onClick={() => fileRef.current?.click()}>
              <ImagePlus className="size-5" />
            </button>
            <button type="button" aria-label="Shutter" className="grid size-20 place-items-center rounded-full border-4 border-on-photo" onClick={() => void capture()}>
              <span className="size-14 rounded-full bg-on-photo" />
            </button>
            <button type="button" aria-label="Flip camera" className="grid size-12 place-items-center rounded-full bg-ink/70 text-on-photo" onClick={() => setFacing(facing === "environment" ? "user" : "environment")}>
              <RefreshCw className="size-5" />
            </button>
          </div>
          <button
            type="button"
            aria-label={flash ? "Flash on" : "Flash off"}
            className="absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-ink/70 text-on-photo"
            onClick={() => setFlash((value) => !value)}
          >
            {flash ? <Zap className="size-5" /> : <ZapOff className="size-5" />}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void useBlob(file).catch((caught) => setError(errText(caught)));
            }}
          />
        </div>
      ) : null}
      {step === "crop" && preview ? (
        <div>
          <img src={preview} alt="Crop preview" className="w-full rounded-card object-cover" />
          <label className="mt-4 block text-sm text-muted">
            Crop
            <input
              type="range"
              min={1}
              max={2.2}
              step={0.05}
              value={zoom}
              onChange={(event) => {
                const next = Number(event.target.value);
                setZoom(next);
                if (bitmap) setPreview(cropSquareJpeg(bitmap, next, 900, 0.75));
              }}
              className="mt-2 w-full accent-sun"
            />
          </label>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button type="button" className="h-12 rounded-full border border-line" onClick={() => setStep("live")}>
              Retake
            </button>
            <button
              type="button"
              className="h-12 rounded-full bg-cream font-semibold text-cream-fg"
              onClick={() => setStep(view.mode === "memory" || view.mode === "together" ? "send" : "send")}
            >
              Use photo
            </button>
          </div>
        </div>
      ) : null}
      {step === "send" ? (
        <div className="space-y-4">
          <img src={preview} alt="" className="w-full rounded-card" />
          {view.mode === "share" || view.mode === "ask" ? (
            <>
              <FieldLike label="Caption" value={caption} onChange={setCaption} />
              <p className="text-sm text-muted">These friends will receive it. Saving a copy does not change who can see it.</p>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={keep} onChange={(event) => setKeep(event.target.checked)} />
                Also keep a private memory
              </label>
              <FriendPick
                friends={friends}
                selected={picked}
                onToggle={(id) =>
                  setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
                }
              />
            </>
          ) : (
            <FieldLike label="Caption" value={caption} onChange={setCaption} />
          )}
          {busy ? <p className="text-sm text-muted">Uploading…</p> : null}
          <CreamButton disabled={busy} onClick={() => void publish()}>
            {view.mode === "memory" ? "Save memory" : "Share"}
          </CreamButton>
          {view.mode === "share" || view.mode === "ask" ? (
            <>
              <button
                type="button"
                disabled={busy || !bitmap}
                className="h-12 w-full rounded-full border border-line font-semibold"
                onClick={() => {
                  if (!bitmap) return;
                  void shareJpegFile(cropSquareJpeg(bitmap, zoom, 1600, 0.9), caption)
                    .then((result) => {
                      if (result === "shared") bag.say("Choose Google Drive, then who can open the photo.");
                      if (result === "saved") bag.say("Photo saved. Add it to Drive and choose who can view it.");
                    })
                    .catch((caught) => bag.say(errText(caught)));
                }}
              >
                Share to Drive
              </button>
              <p className="text-sm text-muted">Opens Google Drive, Messages, or any app. You choose who can open the photo. Friends inside Emigo still use Share.</p>
            </>
          ) : null}
          <button type="button" className="w-full text-sm text-muted" onClick={() => setStep("crop")}>
            Back to crop
          </button>
        </div>
      ) : null}
    </div>
  );
}

function FieldLike({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-sm text-muted">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 h-12 w-full rounded-2xl border border-line bg-nav px-3 text-base text-fg outline-none" />
    </label>
  );
}
