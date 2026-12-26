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
    '<button class="link" data-doc="' +
    id +
    '">' +
    id +
    " · " +
    esc(desk.get(id).title) +
    "</button>"
  );
}
document.addEventListener("click", (e) => {
  const doc = e.target.closest("[data-doc]");
  if (doc) openSource(doc.dataset.doc);
});
function inbox() {
  const list = desk.state.cases,
    c = list.find((c) => c.id === selected) || list[0];
  $("main").innerHTML =
    '<div class="grid case"><div><article><h2>New request</h2><div class="tools">' +
    cases
      .map(
        ([id], i) =>
          '<button class="minor" data-pick="' +
          i +
          '">' +
          ["Duplicate fee", "Housing", "Extension"][i] +
          "</button>",
      )
      .join("") +
    '</div><form id="new" class="divider"><label>Applicant <select id="app">' +
    cases.map(([id]) => "<option>" + id + "</option>").join("") +
    '<option>J-0000</option></select></label><textarea id="request" aria-label="Applicant request" maxlength="600" required rows="3">' +
    cases[0][1] +
    '</textarea><button class="primary">Process case →</button></form><p class="sub block">Use fictional details only. No reply is sent.</p></article>' +
    '<div class="spread divider"><h3>Case history</h3><small>' +
    list.filter((x) => x.status === "Review").length +
    ' pending</small></div><div class="list">' +
    list
      .map(
        (x) =>
          '<button class="' +
          (x.id === c.id ? "chosen" : "") +
          '" data-case="' +
          x.id +
          '"><span class="spread"><b>#' +
          x.id +
          " · " +
          x.app +
          '</b><span class="tag">' +
          x.status +
          "</span></span><p>" +
          esc(x.question.slice(0, 75)) +
          "</p></button>",
      )
      .join("") +
    '</div></div><article id="ticket"></article></div>';
  document.querySelectorAll("[data-pick]").forEach(
    (b) =>
      (b.onclick = () => {
        const [app, q] = cases[b.dataset.pick];
        $("app").value = app;
        $("request").value = q;
      }),
  );
  document.querySelectorAll("[data-case]").forEach(
    (b) =>
      (b.onclick = () => {
        selected = +b.dataset.case;
        inbox();
      }),
  );
  $("new").onsubmit = (e) => {
    e.preventDefault();
    run(async () => {
      const q = $("request").value.trim();
      if (!q) throw Error("Enter an applicant request.");
      const item = await exec("case", { q, app: $("app").value });
      selected = item.id;
      inbox();
    });
  };
  if (!c) {
    $("ticket").innerHTML =
      '<span class="eyebrow">Staff review</span><h2 class="block">Check a duplicate payment</h2><p class="block">Process the sample request to compare the account record with the policy. A financial issue always goes to a person.</p><div class="quote">The demo ledger has two payments for J-4821. It cannot tell whether a refund is due.</div>';
    return;
  }
  $("ticket").innerHTML =
    '<div class="spread"><span class="eyebrow">#' +
    c.id +
    " · " +
    c.app +
    " / " +
    esc(c.owner) +
    '</span><span class="tag">' +
    c.status +
    '</span></div><p class="prompt">' +
    esc(c.question) +
    "</p>" +
    (c.previous
      ? '<p class="sub block">Previous request for this applicant · #' + c.previous + "</p>"
      : "") +
    '<div class="divider">' +
    c.steps
      .map(
        ([name, detail]) =>
          '<div class="step"><b>' + esc(name) + "</b><span>" + esc(detail) + "</span></div>",
      )
      .join("") +
    '</div><div class="quote"><b>Draft reply</b><p class="block">' +
    esc(c.draft) +
    '</p></div><div class="tools">' +
    c.cites.map(ref).join("") +
    "</div>" +
    (c.status === "Review"
      ? '<form class="divider" id="review"><label>Staff review note<textarea required maxlength="600" rows="2" id="note" placeholder="Record what needs checking"></textarea></label><div class="row"><button class="primary" value="Cleared">Clear draft</button><button value="Returned">Return to desk</button></div></form>'
      : "") +
    '<button class="minor block" id="follow">Follow up on ' +
    c.app +
    "</button>";
  $("follow").onclick = () => {
    $("app").value = c.app;
    $("request").value = "";
    $("request").focus();
  };
  if ($("review"))
    $("review").onsubmit = (e) => {
      e.preventDefault();
      run(async () => {
        await exec("review", { id: c.id, note: $("note").value, action: e.submitter.value });
        inbox();
      });
    };
}

run(async () => {
  if (hosted) await exec("state");
  const intro = [
    "Admissions operations",
    "Applicant review queue",
    "Review payment disputes, room requests and offer extensions.",
  ];
  ["kicker", "heading", "intro"].forEach((k, i) => ($(k).textContent = intro[i]));
  inbox();
});
