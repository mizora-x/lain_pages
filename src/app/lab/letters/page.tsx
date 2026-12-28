import LetterGrid from "@/components/lab/LetterGrid";
import { pageMetadata } from "@/lib/metadata";
import { loveLetter } from "../loveLetter";

export const metadata = pageMetadata({
  title: "文字と物理",
  description: "文字を並べて作った形に、玉が落ちて跳ね返る。",
  path: "/lab/letters/",
});

export default function LettersPage() {
  return (
    <div className={`fixed inset-0 overflow-hidden bg-black ${loveLetter.className}`}>
      <LetterGrid />
    </div>
  );
}
