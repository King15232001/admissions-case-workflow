const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url"),
  fs = require("node:fs");
async function check() {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 1320, height: 910 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(10000);
    const click = (name) => p.getByRole("button", { name, exact: true }).click();
    const shot = async () => {
      if (!process.argv[2]) await p.evaluate(() => document.fonts.ready);
      if (!process.argv[2]) await p.screenshot({ path: "preview.png", fullPage: true });
    };
    p.on("pageerror", (e) => console.warn(e.message));
    await p.goto(process.argv[2] || pathToFileURL(process.cwd() + "/index.html").href);
    await p.waitForSelector("#note");
    await shot();
    await p.fill("#filter", "J-5934");
    assert.match(await p.innerText("#ticket"), /Residence/);
    await p.fill("#filter", "");
    await p.click(".link");
    await p.locator("#modal button").first().click();

    await click("New case");
    await click("Process case →");
    await p.waitForSelector("#note");
    await p.fill("#note", "Ask Accounts to check both references.");
    await click("Return to desk");
    await p.reload();
    assert.match(await p.innerText("#ticket"), /both references/);
    await click("New case");
    await click("Housing");
    await click("Process case →");
    assert.match(await p.innerText("#ticket"), /Ready/);
    await p.setViewportSize({ width: 390, height: 844 });
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390));
    assert.deepEqual(errors, []);
    console.log("PASS", await p.title());
  } finally {
    await b.close();
  }
}
check().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
