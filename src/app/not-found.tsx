import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/background/Background";
import { DesktopIcon } from "@/components/desktop/DesktopIcon";
import "@/components/desktop/desktop.css";
import "@/components/desktop/desktop-icons.css";
import "./not-found.css";

export const metadata: Metadata = {
  title: "404 — ページが見つかりません",
  description: "お探しのページは見つかりませんでした。",
};

export default function NotFound() {
  return (
    <div className="lx-page lx-wired lx-missing" lang="ja">
      <div className="lx-desktop">
        <div className="lx-wired-scenery" aria-hidden="true">
          <img className="lx-wired-wallpaper" src="/assets/wired-sky-v2.webp" alt="" />
          <span className="lx-wired-label">WIRED / 切断</span>
        </div>
        <Background className="lx-rain" color="rgba(56,67,61,.28)" count={80} />
        <header className="lx-panel">
          <Link href="/" className="lx-apps">
            ◉ デスクトップ
          </Link>
          <span className="lx-panel-name">接続先が見つかりません</span>
        </header>
        <nav className="lx-icons" aria-label="デスクトップ">
          <Link href="/">
            <DesktopIcon kind="profile" />
            プロフィール
          </Link>
          <Link href="/reading">
            <DesktopIcon kind="reading" />
            読書記録
          </Link>
          <Link href="/diary">
            <DesktopIcon kind="diary" />
            写真日記
          </Link>
        </nav>
        <main className="lx-window">
          <div className="lx-titlebar">
            <span className="lx-missing-title">▣ エラー</span>
          </div>
          <div className="lx-terminal">
            <p className="lx-command">
              mizora@wired:~$ <span>open ./this-page</span>
            </p>
            <div className="lx-profile">
              <div className="lx-avatar" aria-hidden="true">
                ?<span>●</span>
              </div>
              <div>
                <p className="lx-profile-kicker">PAGE NOT FOUND</p>
                <h1 className="lx-neon" aria-label="404">
                  <span className="lx-neon-ink" aria-hidden="true">
                    404
                  </span>
                  <span className="lx-neon-echo lx-neon-echo-a" aria-hidden="true">
                    404
                  </span>
                  <span className="lx-neon-echo lx-neon-echo-b" aria-hidden="true">
                    404
                  </span>
                </h1>
                <p>ページが見つかりません</p>
              </div>
            </div>
            <div className="lx-console">
              <p>open: ./this-page: Not found</p>
              <p>URL が間違っているか、ページが削除された可能性があります。</p>
              <Link href="/">
                <span aria-hidden="true">mizora@wired:~$ </span>
                <span className="lx-missing-home">デスクトップに戻る ↵</span>
              </Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
