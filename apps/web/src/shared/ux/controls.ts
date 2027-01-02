const calendarIcon = '<i class="bi bi-calendar3" aria-hidden="true"></i>';
const chevronIcon = '<i class="bi bi-chevron-down" aria-hidden="true"></i>';
let outsideDismissBound = false;
let controlsObserverBound = false;
let controlSequence = 0;

function emitInputEvents(input: HTMLInputElement | HTMLSelectElement) {
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function fieldLabel(input: HTMLInputElement | HTMLSelectElement) {
  const label = input.closest("label");
  if (!label) return "";
  return Array.from(label.childNodes)
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent ?? "")
    .join(" ")
    .trim();
}

function hideNative<T extends HTMLInputElement | HTMLSelectElement>(input: T) {
  input.classList.add("ui-native-control");
  input.setAttribute("aria-hidden", "true");
  input.tabIndex = -1;
}

function mountSelect(select: HTMLSelectElement) {
  if (select.dataset.uiMounted) return;
  select.dataset.uiMounted = "true";
  const wrapper = document.createElement("div");
  wrapper.className = "ui-select";
  select.before(wrapper);
  wrapper.append(select);
  hideNative(select);

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "ui-select-trigger";
  trigger.setAttribute("role", "combobox");
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-label", fieldLabel(select) || "Choose an option");
  const value = document.createElement("span");
  value.className = "ui-select-value";
  trigger.append(value);
  trigger.insertAdjacentHTML("beforeend", chevronIcon);
  wrapper.append(trigger);

  const menu = document.createElement("div");
  menu.className = "ui-select-menu";
  menu.id = `campus-select-menu-${++controlSequence}`;
  trigger.setAttribute("aria-controls", menu.id);
  menu.setAttribute("role", "listbox");
  menu.hidden = true;
  wrapper.append(menu);

  const sync = () => {
    const selected = select.options[select.selectedIndex];
    value.textContent = selected?.textContent ?? "Choose an option";
    trigger.disabled = select.disabled;
    menu.replaceChildren();
    Array.from(select.options).forEach((option) => {
      if (option.hidden) return;
      const item = document.createElement("button");
      item.type = "button";
      item.className = "ui-select-option";
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(option.selected));
      item.textContent = option.textContent ?? "";
      item.disabled = option.disabled;
      item.addEventListener("click", () => {
        select.value = option.value;
        emitInputEvents(select);
        sync();
        close();
        trigger.focus();
      });
      menu.append(item);
    });
  };
  const close = () => {
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    wrapper.classList.remove("open");
  };
  trigger.addEventListener("click", () => {
    if (trigger.disabled) return;
    const open = menu.hidden;
    menu.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
    wrapper.classList.toggle("open", open);
    if (open)
      menu.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  });
  trigger.addEventListener("keydown", (event) => {
    if (
      event.key === "ArrowDown" ||
      event.key === "Enter" ||
      event.key === " "
    ) {
      event.preventDefault();
      if (menu.hidden) trigger.click();
      else
        menu
          .querySelector<HTMLElement>(".ui-select-option:not(:disabled)")
          ?.focus();
    }
  });
  menu.addEventListener("keydown", (event) => {
    const options = Array.from(
      menu.querySelectorAll<HTMLButtonElement>(
        ".ui-select-option:not(:disabled)",
      ),
    );
    const index = options.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "Escape") {
      close();
      trigger.focus();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      options[
        (index + (event.key === "ArrowDown" ? 1 : options.length - 1)) %
          options.length
      ]?.focus();
    } else if (event.key === "Enter") {
      (document.activeElement as HTMLButtonElement | null)?.click();
    }
  });
  select.addEventListener("change", sync);
  new MutationObserver(sync).observe(select, {
    childList: true,
    subtree: true,
    attributes: true,
  });
  sync();
}

function localDateValue(input: HTMLInputElement) {
  if (!input.value) return new Date();
  const date = new Date(`${input.value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function mountDate(input: HTMLInputElement) {
  if (input.dataset.uiMounted) return;
  input.dataset.uiMounted = "true";
  const wrapper = document.createElement("div");
  wrapper.className = "ui-date";
  input.before(wrapper);
  wrapper.append(input);
  hideNative(input);
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "ui-date-trigger";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-label", fieldLabel(input) || "Choose a date");
  const text = document.createElement("span");
  trigger.append(text);
  trigger.insertAdjacentHTML("beforeend", calendarIcon);
  wrapper.append(trigger);
  const popover = document.createElement("div");
  popover.className = "ui-calendar";
  popover.id = `campus-calendar-${++controlSequence}`;
  trigger.setAttribute("aria-controls", popover.id);
  popover.hidden = true;
  popover.setAttribute("role", "dialog");
  popover.setAttribute("aria-label", "Choose a date");
  wrapper.append(popover);
  let month = localDateValue(input);
  const syncText = () => {
    if (!input.value)
      text.textContent =
        input.type === "datetime-local"
          ? "Choose date and time"
          : "Choose a date";
    else {
      const date = localDateValue(input);
      text.textContent = date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      if (input.type === "datetime-local" && input.value.includes("T")) {
        const [hours, minutes] = input.value
          .split("T")[1]
          .split(":")
          .map(Number);
        date.setHours(hours || 0, minutes || 0);
        text.textContent += ` · ${date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
      }
    }
  };
  const close = () => {
    popover.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  };
  const renderCalendar = () => {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const firstDay = new Date(year, monthIndex, 1).getDay();
    const days = new Date(year, monthIndex + 1, 0).getDate();
    const monthTitle = month.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });
    popover.innerHTML = `<div class="ui-calendar-head"><button type="button" class="ui-month-prev" aria-label="Previous month"><i class="bi bi-chevron-left" aria-hidden="true"></i></button><strong>${monthTitle}</strong><button type="button" class="ui-month-next" aria-label="Next month"><i class="bi bi-chevron-right" aria-hidden="true"></i></button></div><div class="ui-calendar-week" aria-hidden="true">${["S", "M", "T", "W", "T", "F", "S"].map((day) => `<span>${day}</span>`).join("")}</div><div class="ui-calendar-days">${Array.from({ length: firstDay }, () => '<span class="ui-calendar-blank"></span>').join("")}${Array.from(
      { length: days },
      (_, index) => {
        const day = index + 1;
        const iso = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const selected = input.value.slice(0, 10) === iso;
        const disabled =
          (input.min && iso < input.min.slice(0, 10)) ||
          (input.max && iso > input.max.slice(0, 10));
        return `<button type="button" class="ui-calendar-day ${selected ? "selected" : ""}" data-date="${iso}" ${disabled ? "disabled" : ""} aria-pressed="${selected}">${day}</button>`;
      },
    ).join(
      "",
    )}</div>${input.type === "datetime-local" ? `<label class="ui-calendar-time">Time <input type="text" inputmode="numeric" maxlength="5" pattern="(?:[01]\\d|2[0-3]):[0-5]\\d" placeholder="09:00" class="ui-time-input" value="${input.value.includes("T") ? input.value.split("T")[1].slice(0, 5) : "09:00"}"></label>` : ""}<div class="ui-calendar-foot"><button type="button" class="ui-calendar-cancel">Cancel</button><button type="button" class="ui-calendar-today">Today</button></div>`;
    popover.querySelector(".ui-month-prev")?.addEventListener("click", () => {
      month = new Date(year, monthIndex - 1, 1);
      renderCalendar();
    });
    popover.querySelector(".ui-month-next")?.addEventListener("click", () => {
      month = new Date(year, monthIndex + 1, 1);
      renderCalendar();
    });
    const choose = (iso: string) => {
      const proposedTime =
        popover.querySelector<HTMLInputElement>(".ui-time-input")?.value ??
        "09:00";
      const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(proposedTime)
        ? proposedTime
        : "09:00";
      if (
        (input.min && iso < input.min.slice(0, 10)) ||
        (input.max && iso > input.max.slice(0, 10))
      )
        return;
      input.value = input.type === "datetime-local" ? `${iso}T${time}` : iso;
      emitInputEvents(input);
      syncText();
      close();
      trigger.focus();
    };
    popover
      .querySelectorAll<HTMLButtonElement>("[data-date]")
      .forEach((day) =>
        day.addEventListener("click", () => choose(day.dataset.date!)),
      );
    popover
      .querySelector(".ui-calendar-cancel")
      ?.addEventListener("click", close);
    popover
      .querySelector(".ui-calendar-today")
      ?.addEventListener("click", () => {
        const today = new Date();
        choose(
          `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`,
        );
      });
  };
  trigger.addEventListener("click", () => {
    month = localDateValue(input);
    renderCalendar();
    const open = popover.hidden;
    popover.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
  });
  popover.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    close();
    trigger.focus();
  });
  input.addEventListener("change", syncText);
  syncText();
}

function mountFile(input: HTMLInputElement) {
  if (input.dataset.uiMounted) return;
  input.dataset.uiMounted = "true";
  const wrapper = document.createElement("div");
  wrapper.className = "ui-file";
  input.before(wrapper);
  wrapper.append(input);
  hideNative(input);
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "ui-file-trigger";
  trigger.disabled = input.disabled;
  trigger.setAttribute("aria-label", `Upload a file for ${fieldLabel(input) || "this field"}`);
  trigger.innerHTML =
    '<i class="bi bi-cloud-arrow-up" aria-hidden="true"></i><span><strong>Choose file</strong><small>or drop it here</small></span>';
  const list = document.createElement("div");
  list.className = "ui-file-list";
  list.setAttribute("aria-live", "polite");
  wrapper.append(trigger, list);
  trigger.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    list.replaceChildren();
    Array.from(input.files ?? []).forEach((file) => {
      const item = document.createElement("div");
      item.className = "ui-file-item";
      item.innerHTML = '<i class="bi bi-file-earmark" aria-hidden="true"></i>';
      const name = document.createElement("span");
      name.textContent = file.name;
      const size = document.createElement("small");
      size.textContent = `${Math.max(1, Math.round(file.size / 1024))} KB`;
      item.append(name, size);
      list.append(item);
    });
    if (!input.files?.length) {
      const empty = document.createElement("span");
      empty.className = "ui-file-empty";
      empty.textContent = "No files selected";
      list.append(empty);
    }
  });
  ["dragenter", "dragover"].forEach((eventName) =>
    wrapper.addEventListener(eventName, (event) => {
      event.preventDefault();
      wrapper.classList.add("dragging");
    }),
  );
  ["dragleave", "drop"].forEach((eventName) =>
    wrapper.addEventListener(eventName, (event) => {
      event.preventDefault();
      wrapper.classList.remove("dragging");
    }),
  );
  wrapper.addEventListener("drop", (event) => {
    const files = (event as DragEvent).dataTransfer?.files;
    if (!files?.length) return;
    const transfer = new DataTransfer();
    Array.from(files)
      .slice(0, input.multiple ? undefined : 1)
      .forEach((file) => transfer.items.add(file));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

export function mountSmartControls(root: HTMLElement) {
  if (!outsideDismissBound) {
    outsideDismissBound = true;
    document.addEventListener("click", (event) => {
      document
        .querySelectorAll<HTMLElement>(".ui-select.open, .ui-date")
        .forEach((wrapper) => {
          if (wrapper.contains(event.target as Node)) return;
          const menu = wrapper.querySelector<HTMLElement>(
            ".ui-select-menu, .ui-calendar",
          );
          const trigger = wrapper.querySelector<HTMLElement>(
            ".ui-select-trigger, .ui-date-trigger",
          );
          if (menu) menu.hidden = true;
          trigger?.setAttribute("aria-expanded", "false");
          wrapper.classList.remove("open");
        });
    });
  }
  const mountWithin = (scope: ParentNode) => {
    scope
      .querySelectorAll<HTMLSelectElement>("select:not([data-ui-mounted])")
      .forEach(mountSelect);
    scope
      .querySelectorAll<HTMLInputElement>(
        'input[type="date"]:not([data-ui-mounted]), input[type="datetime-local"]:not([data-ui-mounted])',
      )
      .forEach(mountDate);
    scope
      .querySelectorAll<HTMLInputElement>(
        'input[type="file"]:not([data-ui-mounted])',
      )
      .forEach(mountFile);
  };
  mountWithin(root);
  if (controlsObserverBound || !document.body) return;
  controlsObserverBound = true;
  new MutationObserver(() => mountWithin(document.body)).observe(
    document.body,
    {
      childList: true,
      subtree: true,
    },
  );
}
