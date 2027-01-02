let nextPasswordField = 0;

const eye = (visible: boolean) =>
  `<i class="bi bi-eye${visible ? "-slash" : ""}" aria-hidden="true"></i>`;

export function bindPasswordVisibility(scope: ParentNode) {
  scope
    .querySelectorAll<HTMLInputElement>('input[type="password"]')
    .forEach((input) => {
      const original = input.parentElement;
      if (
        !(original instanceof HTMLLabelElement) ||
        input.dataset.visibilityBound
      )
        return;
      input.dataset.visibilityBound = "true";
      input.id ||= `password-field-${++nextPasswordField}`;
      const field = document.createElement("div");
      field.className = "password-field";
      const label = document.createElement("label");
      label.htmlFor = input.id;
      const control = document.createElement("span");
      control.className = "password-control";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "password-toggle";
      button.setAttribute("aria-label", "Show password");
      button.setAttribute("aria-pressed", "false");
      button.innerHTML = eye(false);
      const nodes = Array.from(original.childNodes);
      const position = nodes.indexOf(input);
      for (const node of nodes.slice(0, position)) label.append(node);
      original.replaceWith(field);
      control.append(input, button);
      field.append(label, control, ...nodes.slice(position + 1));
      button.addEventListener("click", () => {
        const start = input.selectionStart;
        const end = input.selectionEnd;
        const visible = input.type === "password";
        input.type = visible ? "text" : "password";
        button.setAttribute(
          "aria-label",
          visible ? "Hide password" : "Show password",
        );
        button.setAttribute("aria-pressed", String(visible));
        button.innerHTML = eye(visible);
        if (start !== null && end !== null) input.setSelectionRange(start, end);
      });
    });
}
