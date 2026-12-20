function editTerms(j) {
  const [name, , balance] = people[j];
  const saved = terms[j] || {};
  const presets = ["Today", "Tomorrow", "In 7 days", "In 30 days"];
  const dates = [0, 1, 7, 30].map((days) =>
    new Date(Date.UTC(2026, 11, 20 + days)).toISOString().slice(0, 10),
  );

  render(
    screenHeader("Payment terms", "profile(" + j + ")") +
      `
    <style>
      #termsForm { overflow-wrap:anywhere }
      #termsForm .row { flex-wrap:wrap }
      #termsForm .row label { margin:0 }
      #termsForm .chips { display:grid; grid-template-columns:repeat(4,1fr); margin:8px 0 }
      #termsForm .chips button { font-size:13px; padding:4px; line-height:1.15 }
      #termsForm input { min-width:0; min-height:46px; padding:10px 12px }
      #termsForm input[type=checkbox] { width:21px; height:21px; min-height:0; margin:0; accent-color:var(--g) }
      #termsForm .summary { background:#e6f1e9; padding:12px 14px; border-radius:16px }
      #termsForm .link { font-size:14px }
      #termsForm .primary { margin-bottom:0 }
      @media(max-width:365px) { #termsForm .chips { grid-template-columns:1fr 1fr } }
    </style>
    <form id="termsForm">
      <div class="summary">
        <b id="termsCustomer"></b>
        <div class="row"><small>Current balance</small><b>${money(balance)}</b></div>
      </div>
      <div class="row" style="margin-top:6px">
        <label for="termsDue">Due date</label>
        <button type="button" class="link" id="clearDue">No due date</button>
      </div>
      <input id="termsDue" type="date">
      <div class="chips">${presets.map((label) => `<button type="button">${label}</button>`).join("")}</div>
      <label style="display:flex;gap:9px;align-items:center;min-height:44px;margin:0">
        <input type="checkbox" id="termsNotify"> Remind me on the due date
      </label>
      <input id="termsTime" type="time" aria-label="Local reminder time">
      <small id="termsHint"></small>
      <label for="termsLimit" style="margin-top:16px">Credit limit in pesos</label>
      <div class="entry"><span style="font-size:18px">₱</span>
        <input id="termsLimit" inputmode="decimal" placeholder="No limit" style="padding-left:38px" aria-describedby="termsCredit">
      </div>
      <div class="summary row" style="margin-top:8px" aria-live="polite" id="termsCredit">
        <span></span><b></b>
      </div>
      <button class="primary" type="submit">${I.check} Save changes</button>
      <button class="link" type="button" id="clearTerms">Clear all terms</button>
    </form>`,
  );

  const form = document.getElementById("termsForm");
  const field = (id) => form.querySelector("#" + id);
  const due = field("termsDue"),
    limit = field("termsLimit");
  const notify = field("termsNotify"),
    time = field("termsTime");
  const credit = field("termsCredit");
  const chips = form.querySelectorAll(".chips button");
  field("termsCustomer").textContent = name;
  due.value = saved.due || "";
  limit.value = saved.limit ? (saved.limit / 100).toFixed(2) : "";
  notify.checked = Boolean(saved.alarm);
  time.value = saved.alarm || "09:00";

  function refresh() {
    chips.forEach((chip, index) => {
      const selected = due.value === dates[index];
      chip.classList.toggle("selected", selected);
      chip.setAttribute("aria-pressed", String(selected));
    });
    notify.disabled = !due.value;
    if (!due.value) notify.checked = false;
    time.hidden = time.disabled = !notify.checked;
    time.required = notify.checked;
    field("termsHint").textContent = due.value
      ? "Local time · Demo only. No notification will be sent."
      : "Choose a due date to enable a reminder.";

    const value = limit.value.trim();
    const valid = !value || /^\d{1,9}(\.\d{1,2})?$/.test(value);
    const cents = Math.round(Number(value) * 100);
    const over = cents > 0 && cents < balance;
    limit.setAttribute("aria-invalid", String(!valid));
    credit.style.color = !valid || over ? "#a63725" : "var(--g)";
    credit.style.background = !valid || over ? "#fceae5" : "#e6f1e9";
    credit.firstElementChild.textContent = !valid
      ? "Enter up to 9 digits and 2 decimal places."
      : over
        ? "Over limit by"
        : "Available credit";
    credit.lastElementChild.textContent = !valid
      ? ""
      : cents
        ? money(Math.abs(cents - balance))
        : "Unlimited";
    form.querySelector(".primary").disabled = !valid;
    return valid ? cents : null;
  }

  chips.forEach((chip, index) => {
    chip.onclick = () => {
      due.value = dates[index];
      refresh();
    };
  });
  field("clearDue").onclick = () => {
    due.value = "";
    refresh();
  };
  field("clearTerms").onclick = () => {
    limit.value = due.value = "";
    time.value = "09:00";
    refresh();
  };
  form.oninput = form.onchange = refresh;
  form.onsubmit = (event) => {
    event.preventDefault();
    const cents = refresh();
    if (cents === null || !form.reportValidity()) return;
    terms[j] = {
      due: due.value,
      limit: cents,
      alarm: notify.checked ? time.value : "",
    };
    profile(j);
  };
  refresh();
}
