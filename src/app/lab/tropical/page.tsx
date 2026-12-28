import { Caveat } from "next/font/google";
import Tropical from "@/components/lab/Tropical";
import { pageMetadata } from "@/lib/metadata";

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-caveat",
  weight: "400",
  display: "swap",
});

export const metadata = pageMetadata({
  title: "トロピカル",
  description: "架空のビーチクラブをテーマにしたデザインデモ。",
  path: "/lab/tropical/",
});

export default function TropicalPage() {
  return (
    <div className={caveat.variable}>
      <Tropical />
    </div>
  );
}
