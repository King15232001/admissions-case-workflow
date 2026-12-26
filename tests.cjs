const assert = require("node:assert/strict");
const make = require("./src/core"),
  index = require("./src/index.json");
const { handle, generate } = require("./server.cjs");
const { EventEmitter } = require("node:events");
let passed = 0;
async function test(name, fn) {
  await fn();
  console.log("PASS", name);
  passed++;
}
const ok = async () => "Example [F2]";
const desk = (fn = ok) => make(index, {}, fn);
async function check() {
  await test("Manual review, case memory and single decision", async () => {
    const g = desk(),
      c = await g.openCase("J-4821", "Paid twice");
    assert.equal(c.status, "Review");
    assert.match(c.steps[1][1], /2 posted/);
    assert.throws(() => g.decide(c.id, "", "Cleared"));
    g.decide(c.id, "Confirm transaction references", "Returned");
    assert.throws(() => g.decide(c.id, "again", "Cleared"));
    assert.equal((await g.openCase("J-4821", "And what happens next?")).previous, c.id);
    assert.equal(
      (await g.openCase("J-5934", "How do I apply for a hostel room?")).previous,
      undefined,
    );
  });
  await test("Unknown applicant and unconfirmed seat both escalate", async () => {
    for (const id of ["J-0000", "J-8072"])
      assert.equal((await desk().openCase(id, "Apply for hostel room")).status, "Review");
  });
  await test("Planner cannot turn off mandatory review", async () => {
    const g = desk(async (p, q) =>
      q.startsWith("Classify") ? '{"tool":"general","review":false}' : "Check with Accounts [F2]",
    );
    const c = await g.openCase("J-4821", "Paid twice", true);
    assert.equal(c.status, "Review");
    assert.equal(c.owner, "Accounts");
    assert.match(c.steps[0][1], /Primary/);
  });
  await test("Provider request and response framing with mock transport", async () => {
    const original = global.fetch;
    try {
      global.fetch = async (url, opts) => {
        assert.match(url, /11434/);
        assert.equal(JSON.parse(opts.body).messages[0].content, "ask");
        return { ok: true, json: async () => ({ choices: [{ message: { content: "reply" } }] }) };
      };
      assert.equal(await generate("Primary", "ask"), "reply");
    } finally {
      global.fetch = original;
    }
  });
  await test("HTTP handler returns state without opening a socket", async () => {
    const req = Object.assign(new EventEmitter(), {
      setEncoding() {},
      method: "POST",
      url: "/api",
      headers: { host: "127.0.0.1:8792", "content-type": "application/json" },
    });
    const body = await new Promise((resolve) => {
      handle(req, { writeHead() {}, end: resolve });
      req.emit("data", '{"op":"state"}');
      req.emit("end");
    });
    assert(JSON.parse(body).state);
  });
  console.log(passed, "passed");
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
