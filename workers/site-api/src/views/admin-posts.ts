import { html, raw } from "hono/html";
import uploadScript from "../browser/upload.ts?browser";
import type { PostWithImages } from "../data/posts";
import { formatStamp } from "../utils";
import { cell, confirmSubmit, textCell } from "./form";
import { layout } from "./layout";

const renderPost = (post: PostWithImages) => {
  const name = post.title || post.caption || "無題";
  return html`<li class="roll frames-${Math.min(post.images.length, 4)}">
		<div class="film">
			${post.images.map(
        (image, i) => html`<a class="frame" href="/images/${image.key}">
					<img src="/images/${image.key}" alt="${name} ${i + 1}枚目" loading="lazy" />
					<span class="frame-no">${i + 1}</span>
					<span class="frame-stamp">${formatStamp(image.taken_at)}</span>
				</a>`,
      )}
		</div>
		<div class="roll-text">
			<h2>${name}</h2>
			${post.title && post.caption ? html`<p>${post.caption}</p>` : ""}
			<div class="roll-foot">
				<time datetime="${post.posted_on}">${post.posted_on.replaceAll("-", ".")}</time>
				<form
					method="POST"
					action="/admin/posts/${post.id}/delete"
					${confirmSubmit(`「${name}」と写真${post.images.length}枚を削除しますか？`)}
				>
					<button class="danger" type="submit">削除</button>
				</form>
			</div>
		</div>
	</li>`;
};

export const renderAdminPosts = (
  posts: PostWithImages[],
  pendingDeletions: number[] = [],
  pendingUploads: { id: number; title: string; created_at: string }[] = [],
) => {
  return layout({
    title: "写真",
    section: "photos",
    body: html`
				<div class="page-head">
					<h1>写真 <span class="total">${posts.length}件</span></h1>
					<a class="primary" href="/admin/new">写真を追加</a>
				</div>
				${
          pendingUploads.length > 0
            ? html`<section class="alert" aria-label="保存中・未完了の投稿">
							<h2>保存中・未完了の投稿</h2>
							<p>
								まだ公開されていません。送信元の画面で保存が終了・中断していることを確認してから削除してください。
							</p>
							<ul>
								${pendingUploads.map(
                  (post) => html`<li>
										<span>#${post.id} ${post.title || "無題"}（${post.created_at}）</span>
										<form
											method="POST"
											action="/admin/posts/${post.id}/delete"
											${confirmSubmit("アップロードが終了・中断していることを確認しましたか？")}
										>
											<button class="danger" type="submit">未完了の投稿を削除</button>
										</form>
									</li>`,
                )}
							</ul>
						</section>`
            : ""
        }
				${
          pendingDeletions.length > 0
            ? html`<section class="alert" aria-label="写真の削除が完了していない投稿">
							<h2>写真の削除が完了していない投稿</h2>
							<p>削除した投稿や保存に失敗した投稿の写真が残っています。削除を再試行してください。</p>
							<ul>
								${pendingDeletions.map(
                  (id) => html`<li>
										<span>投稿 #${id}</span>
										<form method="POST" action="/admin/posts/${id}/delete">
											<button class="danger" type="submit">削除を再試行</button>
										</form>
									</li>`,
                )}
							</ul>
						</section>`
            : ""
        }
				${
          posts.length === 0
            ? html`<p class="empty">まだ写真がありません。「写真を追加」から最初の1枚を載せられます。</p>`
            : html`<ul class="rolls">
							${posts.map(renderPost)}
						</ul>`
        }
			`,
  });
};

export const renderDeleteFailure = (id: number) =>
  layout({
    title: "削除を再試行",
    section: "photos",
    body: html`
			<p class="back"><a href="/admin">写真の一覧</a></p>
			<h1>削除を完了できませんでした</h1>
			<p>しばらくしてから、もう一度お試しください。</p>
			<form method="POST" action="/admin/posts/${id}/delete">
				<button class="primary" type="submit">削除を再試行</button>
			</form>
		`,
  });

export const renderNewPost = (today: string, submissionKey: string) => {
  return layout({
    title: "写真を追加",
    section: "photos",
    body: html`
				<p class="back"><a href="/admin">写真の一覧</a></p>
				<form
					id="new-post-form"
					class="slip"
					action="/admin/posts"
					method="POST"
					enctype="multipart/form-data"
				>
					<input type="hidden" name="submission_key" value="${submissionKey}" autocomplete="off" />
					<h1>写真を追加</h1>
					<div class="film film-upload">
						<div id="thumbs" class="film"></div>
						<div id="dropzone" class="frame dropzone" role="button" tabindex="0">
							<span class="blank"><b>写真を選ぶ</b>ここに落としても追加できます</span>
						</div>
					</div>
					<input id="file-input" type="file" name="images" accept="image/*" multiple hidden />
					<div class="cells">
						${textCell({ name: "title", label: "題名", size: "half" })}
						${textCell({
              name: "posted_on",
              label: "日付",
              type: "date",
              value: today,
              size: "half",
              required: true,
            })}
						${cell({
              id: "caption",
              label: "ひとこと",
              control: html`<textarea id="caption" name="caption"></textarea>`,
            })}
					</div>
					<div class="slip-foot">
						<span class="sheet-count">写真 <b id="count">0</b> 枚</span>
						<div class="progress"><span id="progress-bar"></span></div>
						<button class="primary" type="submit">投稿する</button>
						<p id="upload-status" role="status"></p>
					</div>
				</form>
				<script type="module">
					${raw(uploadScript)}
				</script>
			`,
  });
};
