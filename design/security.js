    /* ---- Security prototype (simulated only: demo PIN 2468, nothing stored) ---- */
    const DEMO_PIN = "2468";
    let sec = { pin: false, face: false, locked: false, step: "", entry: "", first: "", err: "" };
    (function securityStyles() {
      if (document.querySelector("#sec-style")) return;
      const s = document.createElement("style");
      s.id = "sec-style";
      s.textContent =
        ".sec-card{display:flex;align-items:center;gap:12px;padding:14px 16px;border:1px solid #e1e6e1;border-radius:18px;background:white;margin-bottom:10px}" +
        ".sec-card span{flex:1;font-weight:650}.sec-card small{margin-top:2px}" +
        ".sec-toggle{width:52px;min-height:32px;height:32px;border-radius:16px;background:#d6e1db;position:relative;flex-shrink:0}" +
        ".sec-toggle::after{content:'';position:absolute;left:3px;top:3px;width:26px;height:26px;border-radius:50%;background:white;box-shadow:0 1px 3px #0003;transition:transform .18s}" +
        ".sec-toggle[aria-checked=true]{background:#005c4c}.sec-toggle[aria-checked=true]::after{transform:translateX(20px)}" +
        ".sec-toggle:disabled{opacity:.4;cursor:default}" +
        ".sec-badge{display:inline-block;font-size:12px;font-weight:650;padding:3px 9px;border-radius:10px;background:#e4efe8;color:#005a48}" +
        ".sec-badge.off{background:#ffebd5;color:#97430d}" +
        ".sec-demo{font-size:12px;color:#61736e;text-align:center;background:#eef3ee;border-radius:12px;padding:8px 10px;margin:14px 0 0}" +
        ".sec-pad{text-align:center}.sec-pad h1{margin-top:8px}" +
        ".sec-dots{display:flex;justify-content:center;gap:14px;margin:22px 0 8px}" +
        ".sec-dots b{width:14px;height:14px;border-radius:50%;border:2px solid #005c4c}.sec-dots b.on{background:#005c4c}" +
        ".sec-dots.shake{animation:sec-shake .32s}@keyframes sec-shake{25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}" +
        ".sec-msg{min-height:20px;font-size:13px}" +
        ".sec-keys{display:grid;grid-template-columns:repeat(3,64px);justify-content:center;gap:12px 22px;margin:14px 0 6px}" +
        ".sec-keys button{width:64px;height:64px;border-radius:50%;background:white;border:1px solid #e1e6e1;font-size:24px;font-weight:550}" +
        ".sec-keys button.plain{background:none;border:0;font-size:14px;color:#006753}" +
        ".sec-lock{background:linear-gradient(160deg,#003a35,#006452);color:white;margin:-20px;min-height:calc(100% + 40px);padding:44px 20px 20px}" +
        ".sec-lock small,.sec-lock .sec-msg{color:#d1eee4}.sec-lock .sec-dots b{border-color:#dbff84}.sec-lock .sec-dots b.on{background:#dbff84}" +
        ".sec-lock .sec-keys button{background:#ffffff1a;border-color:#ffffff26;color:white}.sec-lock .sec-keys button.plain{background:none;color:#dbff84}" +
        ".sec-lock .sec-demo{background:#ffffff14;color:#d1eee4}" +
        ".sec-face{width:96px;height:96px;margin:30px auto 14px;border-radius:28px;border:3px solid #005c4c;display:grid;place-items:center;font-size:40px;position:relative;overflow:hidden}" +
        ".sec-face::after{content:'';position:absolute;left:0;right:0;height:3px;background:#9fe05a;animation:sec-scan 1.1s ease-in-out infinite alternate}" +
        "@keyframes sec-scan{from{top:6px}to{top:84px}}" +
        "main.sec-locked nav{display:none}";
      document.head.appendChild(s);
    })();
    const lockSvg =
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
      faceSvg =
        '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9 16q3 2 6 0"/></svg>';

    function lockStatus() {
      if (!sec.pin) return "Off";
      return sec.face ? "PIN + Face ID" : "PIN on";
    }
    function resetSecurity() {
      sec = { pin: false, face: false, locked: false, step: "", entry: "", first: "", err: "" };
      root.classList.remove("sec-locked");
    }
    function security() {
      root.classList.remove("sec-locked");
      sec.step = "";
      render(
        screenHeader("Security", "settings()") +
          '<div class="center" style="margin:10px 0 20px"><i>' +
          lockSvg +
          "</i><h2>App lock</h2><small>Keep balances private when you hand over your phone.</small>" +
          '<p style="margin-top:10px"><span class="sec-badge' +
          (sec.pin ? "" : " off") +
          '">' +
          lockStatus() +
          "</span></p></div>" +
          '<div class="sec-card"><i>' +
          lockSvg +
          "</i><span>App PIN<small>" +
          (sec.pin ? "4-digit PIN is set" : "Ask for a PIN when Singil opens") +
          "</small></span>" +
          (sec.pin
            ? btn("Turn off", "secTurnOff()", "link")
            : btn("Set up", "secPin('setup')", "link")) +
          "</div>" +
          '<div class="sec-card"><i>' +
          faceSvg +
          "</i><span>Face ID<small>" +
          (sec.pin ? "Unlock faster, PIN stays as backup" : "Set up a PIN first") +
          '</small></span><button class="sec-toggle" role="switch" aria-label="Face ID" aria-checked="' +
          sec.face +
          '"' +
          (sec.pin ? "" : " disabled") +
          ' onclick="secFace()"></button></div>' +
          (sec.pin ? btn(lockSvg + " Lock now", "secLock()", "primary") : "") +
          '<p class="sec-demo">Prototype only. Uses demo PIN ' +
          DEMO_PIN +
          ". Nothing is saved or sent.</p>",
      );
    }
    function secPin(step) {
      sec.step = step;
      sec.entry = "";
      sec.err = "";
      if (step === "setup") sec.first = "";
      secPad();
    }
    function secPad(shake) {
      const titles = {
          setup: ["Create a PIN", "Enter demo PIN " + DEMO_PIN],
          confirm: ["Confirm your PIN", "Enter it once more"],
          unlock: ["Singil is locked", "Enter your PIN to continue"],
        },
        [title, hint] = titles[sec.step],
        locked = sec.step === "unlock",
        dots = [0, 1, 2, 3]
          .map((k) => '<b class="' + (k < sec.entry.length ? "on" : "") + '"></b>')
          .join(""),
        keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"]
          .map((d) => btn(d, "secKey('" + d + "')"))
          .join("") +
          (locked && sec.face
            ? btn("Face ID", "secFaceUnlock()", "plain")
            : "<span></span>") +
          btn("0", "secKey('0')") +
          btn("Delete", "secDel()", "plain");
      root.classList.toggle("sec-locked", locked);
      render(
        (locked ? '<div class="sec-pad sec-lock">' : screenHeader("", "security()") + '<div class="sec-pad">') +
          "<i" +
          (locked ? ' class="brand" style="margin:0 auto"' : ' style="margin:0 auto"') +
          ">" +
          (locked ? I.receipt : lockSvg) +
          "</i><h1>" +
          title +
          "</h1><small>" +
          hint +
          '</small><div class="sec-dots' +
          (shake ? " shake" : "") +
          '" role="img" aria-label="' +
          sec.entry.length +
          ' of 4 digits entered">' +
          dots +
          '</div><p class="sec-msg ' +
          (sec.err && !locked ? "error" : "") +
          '" aria-live="polite">' +
          sec.err +
          '</p><div class="sec-keys">' +
          keys +
          '</div><p class="sec-demo">Demo PIN: ' +
          DEMO_PIN +
          "</p></div>",
      );
    }
    function secKey(d) {
      if (sec.entry.length >= 4) return;
      sec.entry += d;
      sec.err = "";
      secPad();
      if (sec.entry.length === 4) setTimeout(secCheck, 160);
    }
    function secDel() {
      sec.entry = sec.entry.slice(0, -1);
      sec.err = "";
      secPad();
    }
    function secCheck() {
      const v = sec.entry;
      sec.entry = "";
      if (sec.step === "setup") {
        if (v !== DEMO_PIN) {
          sec.err = "For this prototype, use demo PIN " + DEMO_PIN + ".";
          return secPad(true);
        }
        sec.first = v;
        sec.step = "confirm";
        return secPad();
      }
      if (sec.step === "confirm") {
        if (v !== sec.first) {
          sec.err = "PINs don’t match. Try again.";
          return secPad(true);
        }
        sec.pin = true;
        sec.first = "";
        return secDone("PIN is on", "Singil will ask for it when it opens.", sec.face ? "security()" : "secOfferFace()", sec.face ? "Done" : "Continue");
      }
      if (sec.step === "unlock") {
        if (v !== DEMO_PIN) {
          sec.err = "Wrong PIN. Try again.";
          return secPad(true);
        }
        secUnlocked();
      }
    }
    function secDone(title, text, next, label) {
      root.classList.remove("sec-locked");
      render(
        '<div class="center"><i>' +
          I.check +
          "</i><h1>" +
          title +
          "</h1><small>" +
          text +
          "</small></div>" +
          btn(label, next, "primary"),
      );
    }
    function secOfferFace() {
      render(
        '<div class="center"><i>' +
          faceSvg +
          "</i><h1>Use Face ID?</h1><small>Unlock Singil with a glance. Your PIN still works anytime.</small></div>" +
          btn("Turn on Face ID", "secFaceScan('setup')", "primary") +
          btn("Not now", "security()", "link"),
      );
    }
    function secFace() {
      if (!sec.pin) return;
      if (sec.face) {
        sec.face = false;
        return security();
      }
      secFaceScan("setup");
    }
    function secFaceScan(purpose) {
      const locked = purpose === "unlock";
      root.classList.toggle("sec-locked", locked);
      render(
        '<div class="sec-pad' +
          (locked ? " sec-lock" : "") +
          '"><div class="sec-face" role="img" aria-label="Simulated Face ID scan">' +
          faceSvg.replace(/width="22" height="22"/, 'width="44" height="44"') +
          "</div><h2>" +
          (locked ? "Unlocking…" : "Checking Face ID…") +
          '</h2><small aria-live="polite">Simulated, no camera is used.</small></div>',
      );
      setTimeout(() => {
        if (!document.querySelector(".sec-face")) return;
        if (locked) return secUnlocked();
        sec.face = true;
        secDone("Face ID is on", "You can still unlock with your PIN.", "security()", "Done");
      }, 1200);
    }
    function secFaceUnlock() {
      secFaceScan("unlock");
    }
    function secTurnOff() {
      sec.pin = false;
      sec.face = false;
      security();
    }
    function secLock() {
      sec.locked = true;
      secPin("unlock");
    }
    function secUnlocked() {
      sec.locked = false;
      sec.entry = "";
      root.classList.remove("sec-locked");
      security();
    }
