/* ---- Payment reminders (design prototype: simulated share only — nothing is sent, copied, stored or networked) ---- */
let rem = {
  j: -1,
  lang: "tl",
  tone: "friendly",
  ch: "sms",
  text: "",
  edited: false,
  undo: "",
  step: "edit",
  marked: false,
};
const REM_CH = {
  sms: ["SMS", "Text message"],
  messenger: ["Messenger", "Chat app"],
  other: ["Other app", "Any messaging app"],
};
const REM_MON = [
  "Ene",
  "Peb",
  "Mar",
  "Abr",
  "May",
  "Hun",
  "Hul",
  "Ago",
  "Set",
  "Okt",
  "Nob",
  "Dis",
];
const remEsc = (s) =>
  String(s == null ? "" : s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const remSvg = (d) =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  d +
  "</svg>";
const REM_I = {
  sms: remSvg(
    '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-5 4.5V16H6.5"/><path d="M8 8.5h8M8 12h5"/>',
  ),
  messenger: remSvg(
    '<path d="M12 3C7 3 3 6.7 3 11.3c0 2.6 1.3 4.9 3.3 6.4V21l3-1.7c.9.3 1.8.4 2.7.4 5 0 9-3.7 9-8.3S17 3 12 3Z"/><path d="m7.5 13.5 3-3 2.5 2 3.5-3"/>',
  ),
  other: remSvg(
    '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4M8.2 13.2l7.6 4"/>',
  ),
  bell: remSvg(
    '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  ),
  edit: remSvg(
    '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
  ),
  undo: remSvg(
    '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  ),
};

(function reminderStyles() {
  if (document.querySelector("#rem-style")) return;
  const s = document.createElement("style");
  s.id = "rem-style";
  s.textContent =
    ".rem-who{display:flex;align-items:center;gap:12px}.rem-who>div{flex:1;min-width:0}.rem-who b{display:block;font-size:16px;overflow-wrap:anywhere}" +
    ".rem-who .rem-amt{text-align:right;flex:none}.rem-who .rem-amt b{font-size:17px}" +
    ".rem-due{display:inline-block;margin-top:6px;font-size:12px;font-weight:650;padding:3px 9px;border-radius:10px;background:#e4efe8;color:#005a48}" +
    ".rem-due.late{background:#ffebd5;color:#97430d}" +
    ".rem-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;background:#e7eee9;border-radius:14px}" +
    ".rem-seg button{min-height:40px;border-radius:11px;font-size:14px;color:#35574c}" +
    ".rem-seg button[aria-pressed=true]{background:white;color:#004c40;box-shadow:0 1px 3px #00332a1f}" +
    ".rem-opts{display:grid;grid-template-columns:1fr 1fr;gap:10px}.rem-opts label{margin:16px 0 6px;font-size:13px;color:#50736b}" +
    ".rem-lab{display:flex;align-items:flex-end;justify-content:space-between;gap:8px}.rem-lab label{margin-bottom:8px}" +
    ".rem-lab button{min-height:36px;font-size:13px;margin-bottom:2px}" +
    ".rem-meta{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:#61736e;margin-top:6px}" +
    ".rem-ta{min-height:128px;line-height:1.45;font-size:15px}" +
    ".rem-ch{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}" +
    ".rem-ch button{flex-direction:column;gap:4px;min-height:74px;padding:8px 4px;border:1px solid #dbe4de;border-radius:16px;background:white;font-size:13px;color:#35574c}" +
    ".rem-ch button small{margin:0;font-size:11px;font-weight:500;line-height:1.2}" +
    ".rem-ch button[aria-pressed=true]{border:2px solid #005c4c;background:#eef7f1;color:#004c40}" +
    ".rem-phone{background:#eef2ef;border:1px solid #dbe4de;border-radius:22px;overflow:hidden;margin:6px 0 4px}" +
    ".rem-bar{display:flex;align-items:center;gap:10px;padding:10px 14px;background:white;border-bottom:1px solid #e1e8e3}" +
    ".rem-bar i{width:34px;height:34px;font-size:12px}.rem-bar div{flex:1;min-width:0;font-weight:650;font-size:14px;overflow-wrap:anywhere}.rem-bar small{margin:0;font-size:11px}" +
    ".rem-thread{padding:16px 12px 14px;display:flex;flex-direction:column;align-items:flex-end;gap:5px;min-height:110px}" +
    ".rem-bubble{max-width:88%;padding:10px 13px;border-radius:18px 18px 5px 18px;background:#005c4c;color:white;font-size:14px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}" +
    ".rem-phone.messenger .rem-bubble{background:#2f6fde}.rem-phone.other .rem-bubble{background:#3d4b47}" +
    ".rem-bubble:empty::before{content:'Your message will appear here';opacity:.6;font-style:italic}" +
    ".rem-stamp{font-size:11px;color:#61736e}" +
    ".rem-sim{display:flex;gap:8px;align-items:flex-start;font-size:12px;line-height:1.45;color:#5a6b66;background:#fff6e9;border:1px dashed #efc999;border-radius:12px;padding:9px 11px;margin-top:12px}" +
    ".rem-sim svg{flex:none;color:#97430d;margin-top:1px}" +
    ".rem-two{display:flex;gap:10px}.rem-two button{flex:1}" +
    ".rem-ghost{width:100%;min-height:50px;border-radius:16px;border:1px solid #cfdcd4;background:white;color:#004c40}" +
    "@media (max-width:365px){.rem-opts{grid-template-columns:1fr;gap:0}.rem-ch{gap:6px}.rem-ch button small{display:none}.rem-ch button{min-height:62px}.rem-bubble{max-width:94%}}";
  document.head.appendChild(s);
})();

function remDue(j) {
  const t = (typeof terms !== "undefined" && terms[j]) || {},
    label = typeof dueLabel === "function" ? String(dueLabel(j) || "") : "";
  let days = null;
  if (t.due && /^\d{4}-\d{2}-\d{2}$/.test(t.due)) {
    const d = new Date(t.due + "T00:00:00"),
      now = new Date(demoDay + "T12:00:00");
    now.setHours(0, 0, 0, 0);
    const m = label.match(/(\d+)\s*day/i);
    days = m
      ? (/overdue|late/i.test(label) ? -1 : 1) * +m[1]
      : /today/i.test(label)
        ? 0
        : Math.round((d - now) / 864e5);
    return {
      label,
      days,
      en: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      tl: REM_MON[d.getMonth()] + " " + d.getDate(),
    };
  }
  return { label, days, en: "", tl: "" };
}

function remCompose(j, lang, tone) {
  const [name, , bal] = people[j],
    first = String(name).trim().split(/\s+/)[0] || name,
    amt = money(bal),
    d = remDue(j),
    n = d.days == null ? null : Math.abs(d.days),
    late = d.days != null && d.days < 0;
  if (lang === "tl") {
    const due =
      d.days == null
        ? ""
        : late
          ? ", na overdue na po nang " + n + " araw mula noong " + d.tl
          : d.days === 0
            ? ", na dapat po mabayaran ngayong araw"
            : ", na dapat po mabayaran sa " + d.tl;
    return tone === "firm"
      ? "Magandang araw, " +
          first +
          ". Paalala po na may natitira pa kayong balanse na " +
          amt +
          due +
          ". Pakibayaran po sa lalong madaling panahon. Salamat po."
      : "Hi " +
          first +
          "! Paalala lang po na may balanse kayong " +
          amt +
          due +
          ". Kapag may pagkakataon na po kayo, puwede na pong magbayad. Maraming salamat po!";
  }
  const due =
    d.days == null
      ? ""
      : late
        ? ", which was due on " +
          d.en +
          " (" +
          n +
          (n === 1 ? " day" : " days") +
          " ago)"
        : d.days === 0
          ? ", due today"
          : ", due on " + d.en;
  return tone === "firm"
    ? "Hello " +
        first +
        ". This is a reminder that you have an outstanding balance of " +
        amt +
        due +
        ". Please settle it as soon as possible. Thank you."
    : "Hi " +
        first +
        "! Just a friendly reminder that your balance is " +
        amt +
        due +
        ". Whenever you're ready, you can settle it with us. Thank you!";
}

function remind(j) {
  rem = {
    j,
    lang: "tl",
    tone: "friendly",
    ch: "sms",
    text: "",
    edited: false,
    undo: "",
    step: "edit",
    marked: false,
  };
  rem.step = "edit";
  rem.marked = false;
  if (!rem.edited || !rem.text) rem.text = remCompose(j, rem.lang, rem.tone);
  remEdit();
}

function remInitials(name) {
  return remEsc(
    String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0] || "")
      .join("")
      .toUpperCase(),
  );
}

function remWho(j) {
  const [name, phone, bal] = people[j],
    d = remDue(j);
  return (
    '<div class="panel rem-who"><i>' +
    remInitials(name) +
    "</i><div><b>" +
    remEsc(name) +
    "</b><small>Mobile •• " +
    remEsc(phone) +
    "</small>" +
    (d.label
      ? '<span class="rem-due' +
        (d.days != null && d.days < 0 ? " late" : "") +
        '">' +
        remEsc(d.label) +
        "</span>"
      : "") +
    '</div><div class="rem-amt"><small>Balance</small><b>' +
    remEsc(money(bal)) +
    "</b></div></div>"
  );
}

function remSeg(key, opts) {
  return (
    '<div class="rem-seg" role="group">' +
    opts
      .map(
        ([v, t]) =>
          '<button type="button" aria-pressed="' +
          (rem[key] === v) +
          '" onclick="remSet(\'' +
          key +
          "','" +
          v +
          "')\">" +
          t +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}

function remCount(text) {
  const uni = /[^\n\r\x20-\x7E]/.test(text),
    len = [...text].length,
    per = uni ? (len > 70 ? 67 : 70) : len > 160 ? 153 : 160,
    parts = Math.max(1, Math.ceil(len / per));
  return (
    len +
    " characters" +
    (rem.ch === "sms"
      ? " · about " + parts + " SMS part" + (parts > 1 ? "s" : "")
      : "")
  );
}

function remEdit() {
  const j = rem.j,
    bal = people[j][2],
    ok = bal > 0 && rem.text.trim().length > 0;
  render(
    screenHeader("Payment reminder", "collections()") +
      remWho(j) +
      (bal > 0
        ? ""
        : '<p class="hint" style="margin-top:12px">' +
          remEsc(people[j][0]) +
          " has no balance right now, so there is nothing to remind.</p>") +
      '<div class="rem-opts"><div><label>Language</label>' +
      remSeg("lang", [
        ["tl", "Filipino"],
        ["en", "English"],
      ]) +
      "</div><div><label>Tone</label>" +
      remSeg("tone", [
        ["friendly", "Friendly"],
        ["firm", "Firm"],
      ]) +
      "</div></div>" +
      '<div class="rem-lab"><label for="rem-msg">Message</label>' +
      (rem.undo
        ? btn(REM_I.undo + " Undo", "remUndo()", "link")
        : rem.edited
          ? btn("Reset to template", "remReset()", "link")
          : "") +
      "</div>" +
      '<textarea id="rem-msg" class="rem-ta" maxlength="480" oninput="remInput(this.value)" aria-describedby="rem-count">' +
      remEsc(rem.text) +
      "</textarea>" +
      '<div class="rem-meta"><span id="rem-count" aria-live="polite">' +
      remCount(rem.text) +
      "</span><span>" +
      (rem.edited ? "Edited" : "Template") +
      "</span></div>" +
      '<p class="mini">Send via</p><div class="rem-ch" role="group" aria-label="Channel">' +
      Object.keys(REM_CH)
        .map(
          (k) =>
            '<button type="button" aria-pressed="' +
            (rem.ch === k) +
            "\" onclick=\"remSet('ch','" +
            k +
            "')\">" +
            REM_I[k] +
            REM_CH[k][0] +
            "<small>" +
            REM_CH[k][1] +
            "</small></button>",
        )
        .join("") +
      "</div>" +
      '<p class="mini">Preview</p>' +
      remPhone(false) +
      '<button class="primary" id="rem-go" onclick="remReview()"' +
      (ok ? "" : " disabled") +
      ">Review reminder " +
      I.right +
      "</button>",
  );
}

function remPhone(review) {
  const [name, phone] = people[rem.j];
  return (
    '<div class="rem-phone ' +
    rem.ch +
    '"><div class="rem-bar"><i>' +
    remInitials(name) +
    "</i><div>" +
    remEsc(name) +
    "<small>" +
    (rem.ch === "sms"
      ? "Mobile •• " + remEsc(phone)
      : rem.ch === "messenger"
        ? "Messenger chat"
        : "Choose an app on your phone") +
    "</small></div>" +
    REM_I[rem.ch] +
    '</div><div class="rem-thread"><div class="rem-bubble" id="rem-bubble">' +
    remEsc(rem.text) +
    "</div>" +
    '<span class="rem-stamp">' +
    (review ? "Ready to send · simulated" : "Draft") +
    "</span></div></div>"
  );
}

function remInput(v) {
  rem.text = v;
  rem.edited = true;
  rem.undo = "";
  const b = document.querySelector("#rem-bubble"),
    c = document.querySelector("#rem-count"),
    go = document.querySelector("#rem-go");
  if (b) b.textContent = v;
  if (c) c.textContent = remCount(v);
  if (go) go.disabled = !(people[rem.j][2] > 0 && v.trim());
}

function remSet(key, v) {
  if (!["lang", "tone", "ch"].includes(key) || rem[key] === v) return;
  rem[key] = v;
  if (key !== "ch") {
    if (rem.edited) rem.undo = rem.text;
    rem.text = remCompose(rem.j, rem.lang, rem.tone);
    rem.edited = false;
  }
  remEdit();
}

function remUndo() {
  if (!rem.undo) return;
  rem.text = rem.undo;
  rem.undo = "";
  rem.edited = true;
  remEdit();
}

function remReset() {
  rem.undo = rem.text;
  rem.text = remCompose(rem.j, rem.lang, rem.tone);
  rem.edited = false;
  remEdit();
}

function remReview() {
  if (!(people[rem.j][2] > 0) || !rem.text.trim()) return remEdit();
  rem.step = "review";
  const [name] = people[rem.j],
    ch = REM_CH[rem.ch][0];
  render(
    screenHeader("Review", "remEdit()") +
      '<div class="ticket" style="margin-top:0"><div class="line"><span>To</span><b>' +
      remEsc(name) +
      "</b></div>" +
      '<div class="line"><span>Via</span><b>' +
      ch +
      "</b></div>" +
      '<div class="line"><span>Balance</span><b>' +
      remEsc(money(people[rem.j][2])) +
      "</b></div>" +
      '<div class="line"><span>Language · tone</span><b>' +
      (rem.lang === "tl" ? "Filipino" : "English") +
      " · " +
      (rem.tone === "firm" ? "Firm" : "Friendly") +
      "</b></div></div>" +
      remPhone(true) +
      '<p class="rem-sim">' +
      REM_I.bell +
      "<span>Prototype only: confirming will <b>not</b> open " +
      ch +
      " or send anything. It just records that " +
      remEsc(name) +
      " was reminded today.</span></p>" +
      '<button class="primary" onclick="remConfirm()">' +
      REM_I[rem.ch] +
      " Simulate send via " +
      ch +
      "</button>" +
      btn(REM_I.edit + " Edit message", "remEdit()", "rem-ghost"),
  );
}

function remConfirm() {
  if (rem.step !== "review") return;
  rem.step = "done";
  if (!rem.marked && typeof markReminder === "function") {
    markReminder(rem.j);
    rem.marked = true;
  }
  const [name] = people[rem.j],
    j = rem.j;
  rem = {
    j: -1,
    lang: rem.lang,
    tone: rem.tone,
    ch: rem.ch,
    text: "",
    edited: false,
    undo: "",
    step: "done",
    marked: true,
  };
  render(
    '<div class="center"><i>' +
      I.check +
      "</i><h2>Reminder recorded</h2><small>" +
      remEsc(name) +
      " · " +
      REM_CH[rem.ch][0] +
      " (simulated)</small></div>" +
      '<p class="hint">Nothing was actually sent. In the real app this step would hand the message to your phone&#39;s ' +
      REM_CH[rem.ch][0] +
      " app for you to send yourself.</p>" +
      btn("Back to collections", "collections()", "primary") +
      btn(
        "Send another reminder to " + remEsc(String(name).split(" ")[0]),
        "remind(" + j + ")",
        "rem-ghost",
      ),
  );
}
