// The admin looks like a photographer's workroom: published photos and book covers are frames
// on contact-sheet film, forms are a lab's printed order slip, and red grease pencil marks
// what is selected. Every page is built from .film/.frame, .slip/.cell and .circled.

const svg = (body: string) => `url("data:image/svg+xml,${encodeURIComponent(body)}")`;

const SPROCKET = svg(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 10"><rect x="4" y="0.5" width="10" height="9" rx="2" fill="#f4f6f4"/></svg>',
);

// Stretched over whatever it circles; the stroke keeps its width.
const pencilCircle = (width: number) =>
  svg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M62 5C36 0 7 14 4 46c-3 34 22 50 50 49 29-1 45-22 42-52C93 16 68 3 38 9" fill="none" stroke="#d9281e" stroke-width="${width}" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`,
  );

export const PAGE_STYLES = `
:root {
	--paper: #f4f6f4;
	--slip: #fff;
	--ink: #17191a;
	--soft: #5a615d;
	--film: #111213;
	--edge: #f3ad3d;
	--print: #00643f;
	--print-tint: #e3efe8;
	--pencil: #d9281e;
	--gutter: max(1rem, 4vw);
	color-scheme: light;
}
* { box-sizing: border-box; min-width: 0; }
[hidden] { display: none !important; }
html { background: var(--paper); scroll-padding-top: 1rem; }
body {
	margin: 0; color: var(--ink); -webkit-text-size-adjust: 100%;
	font: 1rem/1.6 "BIZ UDPGothic", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif;
}
main { max-width: 80rem; margin: 0 auto; padding: 2.25rem var(--gutter) 6rem; }
h1, h2, p, ul { margin: 0; padding: 0; }
ul { list-style: none; }
h1 { font-size: 2.25rem; line-height: 1.2; }
h2 { font-size: 1.375rem; line-height: 1.35; }
a { color: inherit; }
img { display: block; max-width: 100%; }
:focus-visible { outline: 3px solid var(--print); outline-offset: 2px; }

/* Film leader across the top: navigation */
.leader { position: relative; background: var(--film); color: #fff; padding: 1.5rem var(--gutter); }
.leader::before, .leader::after, .frame::before, .frame::after {
	content: ""; position: absolute; left: 0; right: 0; height: 0.625rem;
	background: ${SPROCKET} 0 0 / 1.125rem 100% round;
}
.leader::before { top: 0.5rem; }
.leader::after { bottom: 0.5rem; }
.leader :focus-visible, .film :focus-visible, .frame:focus-visible { outline-color: var(--edge); }
.leader-inner { max-width: 80rem; margin: 0 auto; display: flex; align-items: center; gap: 1.5rem; }
.leader-name { font: 600 1.125rem/1 "Barlow Semi Condensed", sans-serif; color: var(--edge); }
.leader nav { display: flex; }
.leader a { display: flex; align-items: center; min-height: 2.75rem; padding: 0 1rem; text-decoration: none; }
.leader nav a { font-size: 1.125rem; font-weight: 700; color: #b9bdba; }
.leader nav a:hover, .leader nav a[aria-current] { color: #fff; }
.leader nav a[aria-current] { box-shadow: inset 0 -3px var(--edge); }
.leader-site { margin-left: auto; margin-right: -1rem; font-size: 0.875rem; }
.leader-site:hover { text-decoration: underline; }

/* Buttons */
button, input, textarea { font: inherit; color: inherit; }
button { cursor: pointer; }
.primary, .secondary {
	display: inline-flex; align-items: center; justify-content: center; min-height: 3rem;
	padding: 0 1.75rem; border: 2px solid var(--print); border-radius: 0; font-weight: 700;
	text-decoration: none; white-space: nowrap;
}
.primary { background: var(--print); color: #fff; }
.primary:hover:not(:disabled) { background: #004a2e; border-color: #004a2e; }
.primary:disabled { opacity: 0.45; cursor: progress; }
.secondary { color: var(--print); }
.secondary:hover { background: var(--print-tint); }
.danger {
	min-height: 2.75rem; padding: 0 0.5rem; margin: 0 -0.5rem; border: 0; background: none;
	font-size: 0.875rem; color: var(--soft); text-decoration: underline; text-underline-offset: 0.2em;
}
.danger:hover { color: var(--pencil); }

.page-head {
	display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
	gap: 1rem; margin-bottom: 2.25rem;
}
.total { font-size: 1rem; font-weight: 400; color: var(--soft); }
.back { margin-bottom: 1rem; }
.back a { display: inline-flex; align-items: center; min-height: 2.75rem; text-decoration: none; }
.back a:hover { text-decoration: underline; }
.back ~ .quick-add, .back ~ .notice { max-width: 60rem; }
.back a::before { content: "←"; margin-right: 0.5em; }
.empty { padding: 2rem 0; color: var(--soft); }

/* Film */
.film { display: flex; flex-wrap: wrap; }
.frame {
	position: relative; display: block; padding: 1.5rem 0.25rem 2.375rem; background: var(--film);
	color: var(--edge); text-decoration: none; font: 600 0.8125rem/1 "Barlow Semi Condensed", sans-serif;
}
.frame::before { top: 0.4375rem; }
.frame::after { bottom: 1.3125rem; }
.frame img { background: #2a2c2d; }
.frame-no { position: absolute; left: 0.625rem; bottom: 0.3125rem; }
.frame-stamp { position: absolute; right: 0.625rem; bottom: 0.3125rem; }
.blank {
	display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.375rem;
	background: #2a2c2d; color: #c8ccc9; text-align: center;
	font: 400 0.8125rem/1.5 "BIZ UDPGothic", sans-serif;
}

/* Photos */
.rolls {
	display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-flow: dense;
	gap: 2.5rem 1.25rem; align-items: start;
}
.roll { --frames: 1; grid-column: span var(--frames); }
.frames-2, .frames-3, .frames-4 { --frames: 2; }
.roll .film { display: grid; grid-template-columns: repeat(var(--frames), minmax(0, 1fr)); }
.roll .frame img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; }
.roll-text { padding-top: 0.75rem; }
.roll-text h2 { font-size: 1.0625rem; }
.roll-text p { font-size: 0.875rem; color: var(--soft); }
.roll-foot { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.roll-foot time { font: 600 1rem/1 "Barlow Semi Condensed", sans-serif; }

.alert { margin-bottom: 2.25rem; padding: 1.25rem; border: 2px solid var(--pencil); background: var(--slip); }
.alert h2 { font-size: 1.0625rem; color: var(--pencil); }
.alert li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 1rem; }

/* Order slip */
.slip { max-width: 60rem; border: 2px solid var(--print); background: var(--slip); }
.slip h1 { padding: 0.75rem 1.25rem; background: var(--print); color: #fff; font-size: 1.75rem; }
.cells { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; }
.cell { margin: 0; padding: 0.625rem 1.25rem 0.5rem; border: 0; box-shadow: 0 0 0 1px var(--print); }
.cell.full { grid-column: 1 / -1; }
.cell > label, .cell > legend, .quick-add label {
	display: block; padding: 0; font-size: 0.8125rem; font-weight: 700; color: var(--print);
}
.cell > legend { float: left; width: 100%; }
.choices { clear: both; }
.cell:focus-within { background: var(--print-tint); }
input:not([type=radio]), textarea {
	display: block; width: 100%; min-height: 2.75rem; padding: 0.25rem 0; border: 0;
	border-radius: 0; background: transparent; outline: none; font-size: 1.0625rem;
}
textarea { min-height: 6rem; resize: vertical; }
::placeholder { color: #6f7672; opacity: 1; }

.choices { display: flex; flex-wrap: wrap; margin-left: -0.75rem; }
.choice { position: relative; cursor: pointer; }
.choice input { position: absolute; inset: 0; opacity: 0; margin: 0; cursor: pointer; }
.choice .circled { min-width: 2.75rem; min-height: 2.75rem; padding: 0 0.75rem; }
.circled { position: relative; display: flex; align-items: center; justify-content: center; }
.choice input:checked + .circled::after, [aria-pressed=true] .circled::after {
	content: ""; position: absolute; background: ${pencilCircle(2.5)} center / 100% 100% no-repeat;
	pointer-events: none;
}
.choice input:checked + .circled::after { inset: 0.125rem 0; }
.choice input:checked + .circled { font-weight: 700; }
.choice input:focus-visible + .circled { outline: 3px solid var(--print); }

.slip details { border-top: 1px solid var(--print); }
.slip summary {
	display: flex; align-items: center; min-height: 3rem; padding: 0 1.25rem; cursor: pointer;
	font-size: 0.875rem; font-weight: 700; color: var(--print);
}
.slip summary::before { content: "＋"; margin-right: 0.5em; }
.slip details[open] summary::before { content: "−"; }
.slip details .cells { border-top: 1px solid var(--print); }
.slip-foot {
	display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 0.5rem 1.25rem;
	padding: 1.25rem; border-top: 1px solid var(--print);
}
.slip-with-cover { display: grid; grid-template-columns: 13rem minmax(0, 1fr); }
.cover-preview { padding: 1.25rem; align-self: start; }
.cover-preview .frame { width: 100%; }
.cover-preview img { width: 100%; }
.cover-preview .blank { aspect-ratio: 5 / 7; }
.discard { margin-top: 1.5rem; }

/* Photo upload */
.film-upload { padding: 1.25rem; }
.film-upload .film { display: contents; }
.film-upload img { height: 10rem; width: auto; }
.dropzone { flex: 1 1 16rem; cursor: pointer; }
.dropzone .blank { height: 10rem; }
.dropzone b { font-size: 1.125rem; color: #fff; }
.dropzone:hover .blank, .dropzone.over .blank { background: #44494a; color: #fff; }
.frame-remove {
	position: absolute; top: 1.5rem; right: 0.25rem; width: 2.75rem; height: 2.75rem; padding: 0;
	border: 0; background: rgba(17, 18, 19, 0.75); color: #fff; font-size: 1.5rem; line-height: 1;
}
.frame-remove:hover { background: var(--pencil); }
.sheet-count { font-size: 0.875rem; }
.progress { flex: 1 1 6rem; height: 0.375rem; background: var(--print-tint); }
.progress span { display: block; width: 0; height: 100%; background: var(--pencil); transition: width 0.25s; }
#upload-status { flex-basis: 100%; font-size: 0.875rem; text-align: right; }
#upload-status:empty { display: none; }

/* Books */
.quick-add {
	display: grid; grid-template-columns: minmax(0, 1fr) auto; margin-bottom: 1.5rem;
	border: 2px solid var(--print); background: var(--slip);
}
.quick-add label { grid-column: 1; padding: 0.625rem 1.25rem 0; }
.quick-add input { padding: 0 1.25rem 0.25rem; }
.quick-add .primary { grid-area: 1 / 2 / span 2; min-height: 100%; }
.quick-add:focus-within { background: var(--print-tint); }
.notice { margin-bottom: 1.5rem; padding: 0.875rem 1.25rem; border: 2px solid var(--pencil); background: var(--slip); }
.finder { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem 2rem; }
.finder input { flex: 1 1 16rem; max-width: 28rem; border-bottom: 2px solid var(--ink); }
.finder input:focus { border-color: var(--print); }
.finder nav { display: flex; gap: 1.5rem; }
.finder nav a { display: flex; align-items: center; min-height: 2.75rem; text-underline-offset: 0.25em; }
.book-section { margin-top: 2.5rem; }
.book-section h2 { margin-bottom: 0.875rem; }
.books { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.75rem, 1fr)); row-gap: 1.75rem; }
.book { display: flex; flex-direction: column; }
.book .frame { padding-bottom: 1.5rem; }
.book .frame::after { bottom: 0.4375rem; }
.book .frame img, .book .blank { width: 100%; aspect-ratio: 5 / 7; object-fit: cover; }
.book-text { flex: 1; display: flex; flex-direction: column; padding: 0.625rem 0.75rem 0 0.25rem; }
.book-title, .book-author { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
.book-title {
	-webkit-line-clamp: 2; font-size: 0.875rem; font-weight: 700; line-height: 1.45; text-decoration: none;
}
.book-title:hover { text-decoration: underline; }
.book-author { -webkit-line-clamp: 1; font-size: 0.8125rem; color: var(--soft); }
.rating { font-size: 0.8125rem; color: var(--pencil); }
.status-form { display: flex; gap: 0.125rem; }
.status-form button {
	flex: 0 1 auto; min-height: 2.75rem; padding: 0; border: 0; background: none;
	font-size: 0.8125rem; color: var(--soft); white-space: nowrap;
}
.status-form .circled { height: 1.875rem; padding: 0 0.375rem; }
.status-form button:hover { color: var(--ink); text-decoration: underline; }
.status-form [aria-pressed=true] { color: var(--ink); font-weight: 700; }
[aria-pressed=true] .circled::after { inset: 0 -0.0625rem; }
.book:target .book-text { background: var(--print-tint); }
.bookmarklet { display: flex; align-items: center; gap: 1rem; max-width: 60rem; margin-top: 2rem; font-size: 0.875rem; }
.bookmarklet a {
	flex: none; padding: 0.625rem 1rem; border: 2px solid var(--ink); font-weight: 700;
	text-decoration: none; cursor: grab;
}

@media (min-width: 60rem) {
	.rolls { grid-template-columns: repeat(4, minmax(0, 1fr)); }
	.frames-3 { --frames: 3; }
	.frames-4 { --frames: 4; }
}
@media (max-width: 40rem) {
	main { padding-top: 1.5rem; }
	h1 { font-size: 1.875rem; }
	.leader-inner { gap: 0.5rem; }
	.rolls { column-gap: 0.75rem; }
	.cell, .slip h1, .slip summary, .slip-foot, .quick-add label, .quick-add input { padding-inline: 1rem; }
	.cell.half { grid-column: 1 / -1; }
	.slip-with-cover { grid-template-columns: minmax(0, 1fr); }
	.slip-with-cover > .cells { border-top: 1px solid var(--print); }
	.cover-preview { width: 9.5rem; padding: 1rem; }
	.film-upload { padding: 1rem; }
	.film-upload img, .dropzone .blank { height: 8rem; }
	.slip-foot .primary { flex: 1 1 100%; order: 1; }
	.quick-add { grid-template-columns: minmax(0, 1fr); }
	.quick-add .primary { grid-area: auto; min-height: 3rem; }
	.books { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	.bookmarklet { align-items: flex-start; flex-direction: column; }
}
@media (prefers-reduced-motion: reduce) { .progress span { transition: none; } }
`;
