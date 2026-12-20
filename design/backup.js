let localBackup = null;

function resetBackup() {
  localBackup = null;
}

function backupStatus() {
  return localBackup ? "Saved at " + localBackup.time : "No backup yet";
}

function backupCounts(data) {
  return `<div class="panel line">
    <div><small>${I.users} Customers</small><b>${data.people.length}</b></div>
    <div><small>${I.history} Transactions</small><b>${data.events.length}</b></div>
  </div>`;
}

function backups(message = "") {
  tab = -1;
  render(
    screenHeader("Backup & restore", "settings()") +
    `<section>
      <div class="line"><h2>Local backup</h2><i class="lime">${I.history}</i></div>
      <p>${backupStatus()}</p>
      <small>This demo keeps one copy until you reload or reset it.</small>
    </section>` +
    (message ? `<p class="line green" role="status" style="justify-content:start;margin-top:14px">${I.check} ${message}</p>` : "") +
    "<aside><h2>Current records</h2></aside>" +
    backupCounts({ people, events }) +
    btn(localBackup ? "Update backup" : "Create backup",
      localBackup ? "previewBackup(false)" : "saveBackup()", "primary") +
    (localBackup
      ? btn(`<i>${I.history}</i><span>Restore backup<small>Preview saved records first</small></span>${I.right}`,
          "previewBackup(true)", "row")
      : "<small>Create a backup to enable restore.</small>")
  );
}

function previewBackup(restore) {
  if (!localBackup) return backups();
  render(
    screenHeader(restore ? "Restore backup" : "Update backup", "backups()") +
    `<aside><h2>Saved backup</h2><small>${localBackup.time}</small></aside>` +
    backupCounts(localBackup) +
    "<aside><h2>Current records</h2></aside>" +
    backupCounts({ people, events }) +
    `<p class="warm" style="padding:14px;border-radius:14px;margin-top:18px;font-size:14px;line-height:1.45">
      ${restore
        ? "This will replace all current customers and transactions with the saved copy. Changes since the backup will be lost."
        : "This will replace the saved backup with your current records. The previous copy will be lost."}
    </p>` +
    btn(restore ? "Replace records & restore" : "Replace backup",
      restore ? "restoreBackup()" : "saveBackup()", "primary") +
    btn("Cancel", "backups()", "link")
  );
}

function saveBackup() {
  localBackup = structuredClone({
    people,
    events,
    time: new Date().toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" }),
  });
  backups("Backup saved");
}

function restoreBackup() {
  if (!localBackup) return backups();
  ({ people, events } = structuredClone(localBackup));
  q = "";
  who = 0;
  backups("Backup restored");
}
