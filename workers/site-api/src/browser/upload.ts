// Browser code for /admin/new. views/admin-posts.ts inlines it into the page through
// the `?browser` import (see vite.config.mts).
import exifr from "exifr";
import { fitWithinMaxEdge, formatStamp, toJpegName, toTakenAt } from "./photo";

const JPEG_QUALITY = 0.85;

type Item = { file: File; url: string; takenAt: string };

function byId<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`#${id} is missing`);
  return element;
}

const form = byId("new-post-form", HTMLFormElement);
const fileInput = byId("file-input", HTMLInputElement);
const dropzone = byId("dropzone", HTMLElement);
const thumbs = byId("thumbs", HTMLElement);
const count = byId("count", HTMLElement);
const status = byId("upload-status", HTMLElement);
const progressBar = byId("progress-bar", HTMLElement);
const submitButton = form.querySelector<HTMLButtonElement>("button[type=submit]");

const items: Item[] = [];

function setProgress(percent: number, message: string) {
  progressBar.style.width = `${percent}%`;
  status.textContent = message;
}

function setSubmitting(submitting: boolean) {
  if (submitButton) submitButton.disabled = submitting;
}

function createThumb(item: Item, index: number) {
  const card = document.createElement("div");
  card.className = "frame";

  const number = document.createElement("span");
  number.className = "frame-no";
  number.textContent = String(index + 1);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "frame-remove";
  remove.setAttribute("aria-label", `${index + 1}枚目を外す`);
  remove.textContent = "×";
  remove.addEventListener("click", () => {
    URL.revokeObjectURL(item.url);
    items.splice(index, 1);
    render();
  });

  const image = document.createElement("img");
  image.src = item.url;
  image.alt = "";
  card.append(number, remove, image);

  if (item.takenAt) {
    const stamp = document.createElement("span");
    stamp.className = "frame-stamp";
    stamp.textContent = formatStamp(item.takenAt);
    card.append(stamp);
  }
  return card;
}

function render() {
  thumbs.replaceChildren(...items.map(createThumb));
  count.textContent = String(items.length);
}

async function addFiles(files: FileList) {
  const added = Array.from(files)
    .filter((file) => file.type.startsWith("image/"))
    .map((file): Item => ({ file, url: URL.createObjectURL(file), takenAt: "" }));
  if (!added.length) return;
  items.push(...added);
  render();
  for (const item of added) {
    try {
      const meta = await exifr.parse(item.file, ["DateTimeOriginal"]);
      item.takenAt = toTakenAt(meta?.DateTimeOriginal);
    } catch {
      // No readable EXIF: upload without taken_at.
    }
  }
  render();
}

function loadImage(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`${file.name} を読み込めません`));
    };
    image.src = url;
  });
}

// Redrawing through a canvas also drops all EXIF, including GPS.
async function toResizedJpeg(file: File) {
  const image = await loadImage(file);
  const { width, height } = fitWithinMaxEdge(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
  );
  if (!blob) throw new Error(`${file.name} を変換できません`);
  return new File([blob], toJpegName(file.name), { type: "image/jpeg" });
}

async function submit() {
  const selected = [...items];
  const total = selected.length;
  setProgress(4, `縮小中 0/${total}`);

  // Take the form's own fields as they are; only the file input is replaced by resized photos.
  const body = new FormData(form);
  body.delete("images");
  for (const [i, item] of selected.entries()) {
    const jpeg = await toResizedJpeg(item.file);
    body.append("images", jpeg, jpeg.name);
    body.append("taken_at", item.takenAt);
    setProgress(4 + Math.round(((i + 1) / total) * 66), `縮小中 ${i + 1}/${total}`);
  }

  setProgress(78, "送信中…");
  const res = await fetch("/admin/posts", { method: "POST", body });
  if (!res.ok) {
    // 409 explains what to do about a submission that was already received.
    const message =
      res.status === 409
        ? ((await res.json()) as { error: string }).error
        : `投稿できませんでした（${res.status}）。もう一度お試しください。`;
    setProgress(0, message);
    setSubmitting(false);
    return;
  }
  setProgress(100, "投稿しました");
  window.location.assign("/admin");
}

fileInput.addEventListener("change", () => {
  // addFiles copies the FileList before its first await, so clearing the input is safe.
  if (fileInput.files) addFiles(fileInput.files);
  fileInput.value = "";
});
dropzone.addEventListener("click", () => fileInput.click());
dropzone.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  fileInput.click();
});
for (const type of ["dragenter", "dragover"]) {
  dropzone.addEventListener(type, (event) => {
    event.preventDefault();
    dropzone.classList.add("over");
  });
}
for (const type of ["dragleave", "dragend"]) {
  dropzone.addEventListener(type, () => dropzone.classList.remove("over"));
}
dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("over");
  if (event.dataTransfer) addFiles(event.dataTransfer.files);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!items.length) {
    setProgress(0, "写真を1枚以上選んでください");
    return;
  }
  setSubmitting(true);
  try {
    await submit();
  } catch (error) {
    setProgress(0, `投稿できませんでした: ${error instanceof Error ? error.message : error}`);
    setSubmitting(false);
  }
});
