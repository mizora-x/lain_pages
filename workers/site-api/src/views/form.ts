import { html, raw } from "hono/html";

type Content = ReturnType<typeof html> | string;

// One ruled cell of the slip. `size` is how much of the row it takes on a wide screen.
export const cell = (opts: {
  id: string;
  label: Content;
  control: Content;
  size?: "half" | "full";
}) => html`
	<div class="cell ${opts.size ?? "full"}">
		<label for="${opts.id}">${opts.label}</label>
		${opts.control}
	</div>
`;

export const textCell = (opts: {
  name: string;
  label: string;
  value?: string | null;
  type?: "text" | "date";
  size?: "half" | "full";
  required?: boolean;
}) =>
  cell({
    id: opts.name,
    label: opts.label,
    size: opts.size,
    control: html`<input
			id="${opts.name}"
			type="${opts.type ?? "text"}"
			name="${opts.name}"
			value="${opts.value ?? ""}"
			autocomplete="off"
			${opts.required ? "required" : ""}
		/>`,
  });

// Printed choices, answered by circling one of them.
export const choiceCell = (opts: {
  name: string;
  label: string;
  options: ReadonlyArray<readonly [value: string, label: string]>;
  selected: string;
  size?: "half" | "full";
}) => html`
	<fieldset class="cell ${opts.size ?? "full"}">
		<legend>${opts.label}</legend>
		<div class="choices">
			${opts.options.map(
        ([value, label]) => html`<label class="choice">
					<input
						type="radio"
						name="${opts.name}"
						value="${value}"
						${value === opts.selected ? "checked" : ""}
					/><span class="circled">${label}</span>
				</label>`,
      )}
		</div>
	</fieldset>
`;

// The message sits in a data attribute, so a quote in a title cannot break the script.
export const confirmSubmit = (message: string) =>
  html`data-confirm="${message}" onsubmit="${raw("return confirm(this.dataset.confirm)")}"`;
