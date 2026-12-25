import { html, raw } from "hono/html";
import { PAGE_STYLES } from "./styles";

const SECTIONS = [
  { id: "photos", label: "写真", href: "/admin", site: "https://mizora.dev/diary/" },
  { id: "books", label: "本", href: "/admin/books", site: "https://mizora.dev/reading/" },
] as const;

export const layout = (opts: {
  title: string;
  section: (typeof SECTIONS)[number]["id"];
  body: ReturnType<typeof html>;
}) => {
  const current = SECTIONS.find((section) => section.id === opts.section) ?? SECTIONS[0];
  return html`<!doctype html>
		<html lang="ja">
			<head>
				<meta charset="UTF-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1.0" />
				<title>${opts.title} | mizora 管理</title>
				<meta name="robots" content="noindex" />
				<link rel="preconnect" href="https://fonts.googleapis.com" />
				<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
				<link
					href="https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@600&family=BIZ+UDPGothic:wght@400;700&display=swap"
					rel="stylesheet"
				/>
				<style>
					${raw(PAGE_STYLES)}
				</style>
			</head>
			<body>
				<header class="leader">
					<div class="leader-inner">
						<span class="leader-name">MIZORA</span>
						<nav aria-label="管理画面">
							${SECTIONS.map(
                (section) =>
                  html`<a href="${section.href}" ${section === current ? raw('aria-current="true"') : ""}
										>${section.label}</a
									>`,
              )}
						</nav>
						<a class="leader-site" href="${current.site}">公開ページ</a>
					</div>
				</header>
				<main>${opts.body}</main>
			</body>
		</html>`;
};
