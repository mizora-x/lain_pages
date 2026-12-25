import { html } from "hono/html";
import type { Book } from "../data/books";
import { cell, choiceCell, textCell } from "./form";

const KIND_OPTIONS: Array<[Book["kind"], string]> = [
  ["book", "書籍"],
  ["article", "記事"],
];
export const STATUS_OPTIONS: Array<[Book["status"], string]> = [
  ["to_read", "積読"],
  ["reading", "読書中"],
  ["done", "読了"],
];
const RATING_OPTIONS: Array<[string, string]> = [
  ["", "なし"],
  ...["1", "2", "3", "4", "5"].map((n): [string, string] => [n, n]),
];

export const renderBookForm = (opts: {
  title: string;
  action: string;
  submitLabel: string;
  book?: Partial<Book>;
  categories: string[];
  showAll?: boolean;
}) => {
  const b = opts.book ?? {};
  return html`
		<form class="slip" method="POST" action="${opts.action}">
			<h1>${opts.title}</h1>
			<div class="slip-with-cover">
				<div class="film cover-preview">
					<div class="frame">
						${
              b.cover_url
                ? html`<img src="${b.cover_url}" alt="表紙" />`
                : html`<span class="blank">表紙なし</span>`
            }
					</div>
				</div>
				<div class="cells">
					${textCell({ name: "title", label: "題名", value: b.title, required: true })}
					${textCell({ name: "author", label: "著者", value: b.author })}
					${choiceCell({
            name: "status",
            label: "状態",
            options: STATUS_OPTIONS,
            selected: b.status ?? "to_read",
            size: "half",
          })}
					${choiceCell({
            name: "rating",
            label: "評価",
            options: RATING_OPTIONS,
            selected: b.rating ? String(b.rating) : "",
            size: "half",
          })}
					${cell({
            id: "category",
            label: "カテゴリ",
            control: html`<input
								id="category"
								type="text"
								name="category"
								list="categories"
								autocomplete="off"
								value="${b.category ?? ""}"
							/>
							<datalist id="categories">
								${opts.categories.map((category) => html`<option value="${category}"></option>`)}
							</datalist>`,
          })}
					${cell({
            id: "note",
            label: "メモ",
            control: html`<textarea id="note" name="note">${b.note ?? ""}</textarea>`,
          })}
				</div>
			</div>
			<details ${opts.showAll ? "open" : ""}>
				<summary>その他の項目</summary>
				<div class="cells">
					${textCell({ name: "started_on", label: "読み始めた日", type: "date", value: b.started_on, size: "half" })}
					${textCell({ name: "finished_on", label: "読み終えた日", type: "date", value: b.finished_on, size: "half" })}
					${textCell({ name: "publisher", label: "出版社", value: b.publisher, size: "half" })}
					${textCell({ name: "isbn", label: "ISBN", value: b.isbn, size: "half" })}
					${textCell({ name: "amazon_url", label: "Amazon の URL", value: b.amazon_url })}
					${textCell({ name: "cover_url", label: "表紙の URL", value: b.cover_url })}
					${choiceCell({
            name: "kind",
            label: "種類",
            options: KIND_OPTIONS,
            selected: b.kind ?? "book",
          })}
				</div>
			</details>
			<div class="slip-foot">
				<button class="primary" type="submit">${opts.submitLabel}</button>
			</div>
		</form>
	`;
};
