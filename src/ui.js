const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const hosted = location.protocol === "http:" && location.host === "127.0.0.1:8792";
const cache = "admissions-case-workflow-v1";
let local = {},
  persistent = true;
try {
  local = JSON.parse(localStorage.getItem(cache) || "{}");
} catch {
  persistent = false;
}
function save(s) {
  try {
    localStorage.setItem(cache, JSON.stringify(s));
  } catch {
    persistent = false;
  }
}
const simulate = null;
const desk = createDesk(index, hosted ? {} : local, simulate, hosted ? () => {} : save);
let busy = false;
let selected = 0;
const cases = [
  ["J-4821", "I paid the same fee twice. Can Accounts check the duplicate payment?"],
  ["J-5934", "How do I apply for a hostel room?"],
  ["J-8072", "Can I get an extension to accept my offer?"],
];
function showError(e) {
  $("alert").textContent = e?.message || String(e);
}
async function exec(op, params = {}) {
  if (!hosted) {
    if (op === "case") return desk.openCase(params.app, params.q);
    if (op === "review") return desk.decide(params.id, params.note, params.action);
  }
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, ...params }),
  });
  const obj = await res.json();
  Object.assign(desk.state, obj.state);
  if (obj.error) throw Error(obj.error);
  return obj.result;
}
async function run(fn) {
  if (busy) return;
  busy = true;
  $("alert").textContent = "";
  $("mode").textContent = "Working…";
  try {
    await fn();
  } catch (e) {
    showError(e);
  } finally {
    busy = false;
    $("mode").textContent = hosted ? "Local service" : persistent ? "Simulation" : "Session only";
  }
}
function openSource(id) {
  const d = desk.get(id);
  $("modal").innerHTML =
    '<div class="spread"><span class="eyebrow">' +
    esc(d.book) +
    '</span><button class="minor" onclick="this.closest(\'dialog\').close()">Close</button></div>' +
    index.docs
      .filter((x) => x.book === d.book)
      .map(
        (x) =>
          '<div class="' +
          (x.id === id ? "quote" : "divider") +
          '" id="doc' +
          x.id +
          '"><b>' +
          x.id +
          " · " +
          esc(x.title) +
          '</b><p class="block">' +
          esc(x.body) +
          "</p></div>",
      )
      .join("") +
    '<div class="divider sub">' +
    esc(d.file) +
    " · " +
    esc(d.owner) +
    " · " +
    esc(d.date) +
    "</div>";
  $("modal").showModal();
  $("doc" + id).scrollIntoView({ block: "center" });
}
function ref(id) {
  return (
    '<button class="link" data-doc="' + id + '">' + id + " · " + esc(desk.get(id).title) + "</button>"
  );
}
document.addEventListener("click", (e) => {
  const doc = e.target.closest("[data-doc]");
  if (doc) openSource(doc.dataset.doc);
});

let tab = "All cases";
const states = [tab, "Review", "Ready", "Cleared", "Returned"];
function pick(i) {
  $("app").value = cases[i][0];
  $("request").value = cases[i][1];
}
function compose(app) {
  pick(0);
  if (app) {
    $("app").value = app;
    $("request").value = "";
  }
  $("compose").showModal();
  $("request").focus();
}
function reset() {
  tab = states[0];
  $("filter").value = "";
}
$("new").onsubmit = (e) => {
  e.preventDefault();
  if (busy) return;
  const q = $("request").value.trim();
  if (!q) {
    $("request").value = "";
    $("request").reportValidity();
    return;
  }
  $("compose").close();
  run(async () => {
    const item = await exec("case", { q, app: $("app").value });
    selected = item.id;
    reset();
    inbox();
  });
};
function statusBadge(c) {
  return `<span class="tag status ${esc(c.status)}">${esc(c.status)}</span>`;
}
function inbox() {
  const all = desk.state.cases,
    s = $("filter").value.trim().toLowerCase();
  const list = all.filter(
    (c) =>
      (tab === states[0] || c.status === tab) &&
      [c.app, c.question, c.owner, "#" + c.id].join(" ").toLowerCase().includes(s),
  );
  const c = list.find((x) => x.id === selected) || list[0];
  $("counts").innerHTML = states
    .map(
      (k, i) =>
        `<button class="${tab === k ? "on" : ""}" onclick="tab=states[${i}];inbox()">${k}<b>${i ? all.filter((x) => x.status === k).length : all.length}</b></button>`,
    )
    .join("");
  $("list").innerHTML =
    list
      .map(
        (x) =>
          `<button class="${x.id === c.id ? "chosen" : ""}" onclick="selected=${x.id};inbox();if(innerWidth<740)$('ticket').scrollIntoView()"><div class="between"><strong>#${x.id} &nbsp;·&nbsp; ${esc(x.app)}</strong>${statusBadge(x)}</div><p>${esc(x.question)}</p><small class="flex"><svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /> </svg> ${esc(x.owner)}</small></button>`,
      )
      .join("") || '<p class="empty">No cases here.</p>';
  if (!c) {
    $("ticket").innerHTML =
      '<section class="box"><h2>No matching cases</h2><p class="divider">Try another filter or create a request.</p><button onclick="reset();inbox()">View all cases</button></section>';
    return;
  }
  const symbols = [
    '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><rect width="8" height="8" x="3" y="3" rx="2" /> <path d="M7 11v4a2 2 0 0 0 2 2h4" /> <rect width="8" height="8" x="13" y="13" rx="2" /> </svg>',
    '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3" /> <path d="M3 5v14a9 3 0 0 0 18 0V5" /> <path d="M3 12a9 3 0 0 0 18 0" /> </svg>',
    '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="M12 5v16" /> <path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z" /> </svg>',
    '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="M13 21h8" /> <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /> </svg>',
    '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /> <path d="m9 12 2 2 4-4" /> </svg>',
    '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="m16 11 2 2 4-4" /> <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /> <circle cx="9" cy="7" r="4" /> </svg>',
  ];
  $("ticket").innerHTML =
    `<article class="box"><div class="between"><h2>Case #${c.id}</h2>${statusBadge(c)}</div>
 <div class="applicant"><div class="avatar"><svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><circle cx="12" cy="8" r="5" /> <path d="M20 21a8 8 0 0 0-16 0" /> </svg></div><div><b>${esc(c.app)}</b><br><small>Applicant · ${esc(c.owner)}</small></div><button style="margin-left:auto" id="follow" onclick="compose('${esc(c.app)}')"><svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="M20 18v-2a4 4 0 0 0-4-4H4" /> <path d="m9 17-5-5 5-5" /> </svg> Follow up</button></div>
 <p class="prompt">${esc(c.question)}</p>${c.previous ? `<button class="bare" onclick="reset();selected=${c.previous};inbox()">Previous case #${c.previous} <svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="M7 7h10v10" /> <path d="M7 17 17 7" /> </svg></button>` : ""}
 <div class="draft"><b class="flex"><svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" /> <path d="M14 2v5a1 1 0 0 0 1 1h5" /> <path d="M10 9H8" /> <path d="M16 13H8" /> <path d="M16 17H8" /> </svg> Draft reply</b><p>${esc(c.draft)}</p>${c.cites.map(ref).join("")}</div>
 ${c.status === "Review" ? `<form id="review"><label>Staff review note<textarea id="note" required maxlength="600" rows="3" placeholder="Record what needs checking"></textarea></label><div class="flex wrap"><button class="primary" value="Cleared"><svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /> </svg> Clear draft</button><button value="Returned">Return to desk</button></div></form>` : `<p class="dim">Status · ${esc(c.status)}. No reply has been sent.</p>`}</article>
 <section class="box timeline"><h3>Workflow trace</h3>${c.steps.map(([name, detail], i) => `<div class="step ${i === 4 && c.issues.length ? "flag" : ""}">${symbols[i]}<div><b>${esc(name)}</b><p>${esc(detail)}</p></div></div>`).join("")}</section>`;
  if ($("review"))
    $("review").onsubmit = (e) => {
      e.preventDefault();
      run(async () => {
        await exec("review", { id: c.id, note: $("note").value, action: e.submitter.value });
        reset();
        selected = c.id;
        inbox();
      });
    };
}
run(async () => {
  if (hosted) await exec("state");
  else if (!desk.state.cases.length) {
    for (const [app, q] of [
      ["J-0000", "Please check my seat confirmation."],
      ...cases.slice().reverse(),
    ])
      await exec("case", { app, q });
  }
  inbox();
});
