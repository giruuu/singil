let terms, followed, filterDue;
const demoDay = "2026-12-20";
const symbol = (body) =>
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">' +
  body +
  "</svg>";
I.calendar = symbol(
  '<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"/>',
);
I.message = symbol(
  '<path d="M8 19l-5 3V8a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5H8ZM8 9h8m-8 5h5"/>',
);
I.bell = symbol(
  '<path d="M4 17h16l-2-4V9a6 6 0 0 0-12 0v4l-2 4Zm6 3q2 2 4 0"/>',
);
function initCollections() {
  terms = ["2026-12-17", demoDay, "", "2026-12-25", "2026-12-19"].map(
    (due, j) => ({
      due,
      limit: [150000, 100000, 0, 300000, 120000][j],
      alarm: j === 1 ? "09:00" : "",
    }),
  );
  followed = [];
  filterDue = 0;
  collections();
}
function daysLeft(j) {
  return terms[j].due
    ? (Date.parse(terms[j].due) - Date.parse(demoDay)) / 86400000
    : Infinity;
}
function dueLabel(j) {
  const d = daysLeft(j);
  return d === Infinity
    ? "No due date"
    : d === 0
      ? "Due today"
      : d < 0
        ? -d + " day" + (d === -1 ? "" : "s") + " overdue"
        : d === 1
          ? "Due tomorrow"
          : "Due in " + d + " days";
}
function shortDate(j) {
  return terms[j].due
    ? new Date(terms[j].due + "T12:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    : "Not set";
}
function group(j) {
  const d = daysLeft(j);
  return d < 0 ? 1 : d === 0 ? 2 : d === Infinity ? 4 : 3;
}
function owing(k) {
  return people
    .map((p, j) => j)
    .filter((j) => people[j][2] && (!k || group(j) === k))
    .sort((a, b) => daysLeft(a) - daysLeft(b));
}
const sumGroup = (k) => owing(k).reduce((n, j) => n + people[j][2], 0);
function markReminder(j) {
  followed[j] = true;
}
function followRow(j) {
  const [name, , amount] = people[j];
  return `<div class="follow"><button class="who" onclick="profile(${j})"><i>${name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join(
      "",
    )}</i><span>${name}<small class="due${group(j)}">${dueLabel(j)}</small>${followed[j] ? "<small>Reminder previewed</small>" : ""}</span><b>${cash(amount)}</b></button><button class="message" aria-label="Remind ${name}" onclick="remind(${j})">${followed[j] ? I.check : I.message}</button></div>`;
}
function collections(k = filterDue) {
  tab = 4;
  filterDue = k;
  const list = owing(k),
    labels = ["All", "Overdue", "Today", "Upcoming", "No date"];
  render(`<header class="colHead"><div><h1>Collections</h1><small>Sunday, December 20</small></div><button class="round" aria-label="Local alerts" onclick="alerts()">${I.bell}${terms.some((t, j) => t.alarm && people[j][2]) ? "<u></u>" : ""}</button></header>
 <section class="dueHero"><div class="arcs"></div><div class="line">Overdue balance<button aria-label="Toggle amounts" onclick="mask=!mask;collections()">${mask ? I.hidden : I.eye}</button></div>
 <strong>${cash(sumGroup(1))}</strong><small>${owing(1).length} overdue · ${owing().length} open accounts</small>
 <div class="split">${[2, 3].map((n) => `<button onclick="collections(${n})"><small>${n === 2 ? "Due today" : "Upcoming"}</small><b>${cash(sumGroup(n))}</b></button>`).join("")}</div></section>
 <div class="line followHeading"><h2>Follow-ups</h2><small>${list.length} of ${owing().length}</small></div>
 <div class="filters">${labels.map((l, i) => (i === 4 && !owing(4).length ? "" : `<button aria-pressed="${i === k}" onclick="collections(${i})">${l}</button>`)).join("")}</div>
 ${list.map(followRow).join("") || '<p class="hint">No matching balances. Try All.</p>'}`);
}
function alerts() {
  render(
    screenHeader("Local alerts", "collections()") +
      '<p class="hint">These alerts remind you to follow up. Customers won’t receive them. This preview doesn’t schedule notifications.</p><p class="mini">Scheduled</p>' +
      (owing()
        .filter((j) => terms[j].alarm)
        .map((j) =>
          btn(
            "<i>" +
              I.bell +
              "</i><span>" +
              people[j][0] +
              "<small>" +
              shortDate(j) +
              " · " +
              terms[j].alarm +
              "</small></span>" +
              I.right,
            "editTerms(" + j + ")",
            "row",
          ),
        )
        .join("") || "<small>No alerts set.</small>") +
      '<p class="mini">Choose a customer</p>' +
      owing()
        .filter((j) => !terms[j].alarm)
        .map((j) => btn(person(j) + I.plus, "editTerms(" + j + ")", "row"))
        .join(""),
  );
}
function termsCard(j) {
  const t = terms[j],
    b = people[j][2];
  return `<div class="termsBox"><div class="line"><h2>Payment terms</h2>${btn("Edit terms", "editTerms(" + j + ")", "link")}</div>
 ${pair("Due date", shortDate(j) + (t.alarm ? " · " + t.alarm : ""))}
 ${pair("Credit limit", t.limit ? cash(t.limit) : "No limit")}
 ${t.limit ? `<progress max="${t.limit}" value="${Math.min(t.limit, b)}"></progress><small>${cash(Math.abs(t.limit - b))} ${b > t.limit ? "over limit" : "available"}</small>` : ""}</div>
 ${b ? btn(I.message + " Prepare reminder", "remind(" + j + ")", "primary") : ""}`;
}
function dashboardDue() {
  return btn(
    "<i>" +
      I.calendar +
      "</i><span>Collections<small>" +
      cash(sumGroup(1)) +
      " overdue · " +
      cash(sumGroup(2)) +
      " today</small></span>" +
      I.right,
    "collections(0)",
    "row",
  );
}
