"use client";

import type { DiaryEntry } from "@/data/diary";
import {
  MONTHS,
  PHOTO_ROTATIONS,
  STICKER_ROTATIONS,
  STICKY_COLORS,
  STICKY_ROTATIONS,
  TAPE_COLORS,
  WEEKDAYS,
} from "./constants";
import DateSticker from "./DateSticker";
import DescriptionNote from "./DescriptionNote";
import PolaroidPhoto from "./PolaroidPhoto";
import TitleTicket from "./TitleTicket";

// Photo width by how many are pinned side by side, relative to the card, so
// one photo fills its card and three still fit on a phone.
const PHOTO_SIZES = ["w-[min(15rem,62cqw)]", "w-[min(12rem,41cqw)]", "w-[min(10rem,30cqw)]"];

interface DiaryCardProps {
  entry: DiaryEntry;
  index: number;
  onPhotoClick: (entry: DiaryEntry, photoIndex: number) => void;
}

export default function DiaryCard({ entry, index, onPhotoClick }: DiaryCardProps) {
  const d = new Date(`${entry.date}T00:00:00`);
  const month = MONTHS[d.getMonth()];
  const day = String(d.getDate()).padStart(2, "0");
  const weekday = WEEKDAYS[d.getDay()];

  const visibleCount = Math.min(3, entry.photos.length);
  const extra = entry.photos.length - 3;

  return (
    <article className="@container relative">
      <div className="relative flex items-start gap-4 mb-6">
        <DateSticker
          month={`${month} ’${entry.date.slice(2, 4)}`}
          day={day}
          weekday={weekday}
          rotation={STICKER_ROTATIONS[index % STICKER_ROTATIONS.length]}
        />
        <TitleTicket title={entry.title ?? ""} index={index} />
      </div>

      <div className="relative flex flex-nowrap items-start pl-1">
        {entry.photos.slice(0, 3).map((photo, i) => {
          const rotation = PHOTO_ROTATIONS[(index * 3 + i) % PHOTO_ROTATIONS.length];
          const showOverflowTag = i === 2 && extra > 0;
          return (
            <div
              key={photo.src}
              style={{
                transform: `rotate(${rotation}deg)`,
                marginLeft: i === 0 ? 0 : "-1.75rem",
                marginTop: i % 2 === 0 ? 0 : "0.75rem",
                zIndex: 10 + (visibleCount - i),
                position: "relative",
              }}
            >
              <PolaroidPhoto
                photo={photo}
                cardIndex={index}
                photoIndex={i}
                rotation={rotation}
                sizeClass={PHOTO_SIZES[visibleCount - 1]}
                extra={extra}
                showOverflowTag={showOverflowTag}
                onClick={() => onPhotoClick(entry, i)}
              />
            </div>
          );
        })}
      </div>

      {entry.description && (
        <DescriptionNote
          description={entry.description}
          rotation={STICKY_ROTATIONS[index % STICKY_ROTATIONS.length]}
          tapeColor={TAPE_COLORS[(index + 2) % TAPE_COLORS.length]}
          stickyColor={STICKY_COLORS[index % STICKY_COLORS.length]}
        />
      )}
    </article>
  );
}
