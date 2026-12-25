import { html } from "hono/html";
import bookmarkletScript from "../browser/bookmarklet.ts?browser";
import type { Book } from "../data/books";
import type { BookDraft } from "../services/lookup-book";
import { renderBookForm, STATUS_OPTIONS } from "./books";
import { layout } from "./layout";

const renderQuickAdd = (source = "") => html`
	<form class="quick-add" method="GET" action="/admin/books/new">
		<label for="quick-add-source">Amazon の URL / ISBN から追加</label>
		<div class="quick-add-row">
			<input
				id="quick-add-source"
				type="text"
				name="q"
				value="${source}"
				placeholder="https://amzn.asia/d/… / 978…"
				autocomplete="off"
				required
			/>
			<button type="submit">Look up</button>
		</div>
	</form>
`;

const renderNotice = (source: string, draft: BookDraft, sameBook: Book | null) => {
  if (sameBook) {
    return html`<p class="notice">
			同じ本が登録済みかもしれません:
			<a href="/admin/books/${sameBook.id}/edit">${sameBook.title}</a>
		</p>`;
  }
  if (!source || (draft.title && draft.author)) return "";
  return html`<p class="notice">
		${
      draft.amazon_url || draft.isbn
        ? "見つからなかった項目があります。空欄を埋めてください（Kindle 版と洋書は、下のブックマークレットなら全項目が入ります）。"
        : "本を特定できませんでした。Amazon の商品ページの URL か ISBN を入れてください。"
    }
	</p>`;
};

// Wrapped in a function so a second click on the same page does not redeclare its constants.
const bookmarkletHref = (newBookUrl: string) =>
  `javascript:${encodeURIComponent(
    `void(newBookUrl=>{${bookmarkletScript}})(${JSON.stringify(newBookUrl)})`,
  )}`;

export const renderAdminBooks = (books: Book[]) => {
  return layout({
    title: "books admin — photo-diary",
    section: "Reading Log",
    issue: `${books.length} Books`,
    body: html`
				<p class="back"><a href="/admin">← Photo Admin</a></p>
				${renderQuickAdd()}
				<a class="new-entry-cta" href="/admin/books/new">+ New Book</a>
				${
          books.length === 0
            ? html`<p class="empty">No books yet — start with a new one.</p>`
            : html`<ul class="books">
							${books.map(
                (b) =>
                  html`<li>
										<span class="cover">
											${b.cover_url ? html`<img src="${b.cover_url}" alt="" loading="lazy" />` : ""}
										</span>
										<form class="status-form" method="POST" action="/admin/books/${b.id}/status">
											<select name="status" onchange="this.form.requestSubmit()">
												${STATUS_OPTIONS.map(
                          ([v, label]) =>
                            html`<option value="${v}" ${b.status === v ? "selected" : ""}>
															${label}
														</option>`,
                        )}
											</select>
										</form>
										<span class="title"
											>${b.title}${
                        b.author ? html`<span class="author">${b.author}</span>` : ""
                      }</span
										>
										<span class="rating">${b.rating ? "★".repeat(b.rating) : ""}</span>
										<span class="edit"><a href="/admin/books/${b.id}/edit">Edit</a></span>
										<span class="del">
											<form
												method="POST"
												action="/admin/books/${b.id}/delete"
												onsubmit="return confirm('Delete “${b.title}”?')"
											>
												<button type="submit">Delete</button>
											</form>
										</span>
									</li>`,
              )}
						</ul>`
        }
			`,
  });
};

export const renderNewBook = (opts: {
  source: string;
  draft: BookDraft;
  categories: string[];
  sameBook: Book | null;
  newBookUrl: string;
}) => {
  return layout({
    title: "new book — photo-diary",
    section: "New Book",
    issue: "Draft",
    body: html`
				<p class="back"><a href="/admin/books">← Reading Log</a></p>
				${renderQuickAdd(opts.source)}
				${renderNotice(opts.source, opts.draft, opts.sameBook)}
				${renderBookForm({
          action: "/admin/books",
          submitLabel: "Add Book",
          book: opts.draft,
          categories: opts.categories,
        })}
				<p class="bookmarklet">
					<a href="${bookmarkletHref(opts.newBookUrl)}">本棚に追加</a>
					をブックマークバーにドラッグしておくと、Amazon の本のページで押すだけでこの画面が埋まった状態で開きます。
				</p>
			`,
  });
};

export const renderEditBook = (book: Book, categories: string[]) => {
  const id = book.id;
  return layout({
    title: `edit — ${book.title}`,
    section: "Edit Book",
    issue: `#${book.id}`,
    body: html`
				<p class="back"><a href="/admin/books">← Reading Log</a></p>
				${renderBookForm({
          action: `/admin/books/${id}`,
          submitLabel: "Save",
          book,
          categories,
          showAll: true,
        })}
			`,
  });
};
