const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = require("node:url").pathToFileURL(
  require("node:path").join(__dirname, "toppra.html"),
).href;
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({
      viewport: { width: 450, height: 900 },
      deviceScaleFactor: 2.4,
      locale: "zh-CN",
      colorScheme: "light",
      reducedMotion: "reduce",
      offline: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const calls = [];
    p.on("request", (r) => {
      if (!r.url().startsWith("file:")) calls.push(r.url());
    });
    await p.goto(base + "#poster");
    assert(await p.locator(".answer-copy").isVisible());
    const height = await p
      .locator("main")
      .evaluate((e) => Math.ceil(e.getBoundingClientRect().height));
    if (process.argv.includes("--poster")) {
      await p.locator("main").screenshot({ path: "Robot-Reflex-TOPPRA.png" });
      await p
        .locator("main")
        .screenshot({
          path: ".oil-ui/reflex/shots/top-poster.png",
          scale: "css",
        });
    }
    console.log("独立样张高度", height);
    await p.goto(base);
    await p.reload();
    await p.setViewportSize({ width: 390, height: 844 });
    if (process.argv.includes("--poster"))
      await p.screenshot({
        path: ".oil-ui/reflex/shots/top-live.png",
        scale: "css",
      });
    for (let i = 0; i < 6; i++) {
      const dist = i % 2 === 0 ? 60 : 40;
      const optimal = dist / 20 + 1,
        longer = dist / 10;
      assert(await p.isDisabled("#confirm"));
      await p
        .locator(".answers button")
        .nth(i % 3)
        .click();
      await p.click("#confirm");
      assert((await p.innerText("#result")).includes(String(optimal) + " 秒"));
      assert.equal(await p.locator(".miss").count(), i % 3 === 1 ? 0 : 1);
      assert(await p.isVisible("#time"));
      if (!i && process.argv.includes("--poster"))
        await p.screenshot({
          path: ".oil-ui/reflex/shots/top-result.png",
          scale: "css",
          fullPage: true,
        });
      const samples = await p.evaluate(() => {
        const time = document.querySelector("#time");
        return Array.from({ length: 1 + Number(time.max) * 50 }, (_, ix) => {
          time.value = String(ix / 50);
          time.dispatchEvent(new Event("input"));
          return ["block", "slow-block"].map(
            (id) =>
              document.getElementById(id).transform.baseVal.consolidate().matrix
                .e,
          );
        });
      });
      for (const ix of [0, 1]) {
        assert.equal(samples[0][ix], 40);
        assert.equal(samples.at(-1)[ix], 320);
        for (let j = 1; j < samples.length; j++) {
          const v = (((samples[j][ix] - samples[j - 1][ix]) * dist) / 280) * 50;
          assert(v >= -0.001 && v <= 20.001);
          const a =
            j > 1
              ? (((samples[j][ix] -
                  2 * samples[j - 1][ix] +
                  samples[j - 2][ix]) *
                  dist) /
                  280) *
                2500
              : 0;
          assert(Math.abs(a) <= 20.05);
        }
      }
      assert.equal(samples[optimal * 50][0], 320);
      assert(samples[optimal * 50 - 2][0] < 320);
      assert(samples[optimal * 50][1] < 320);
      assert.equal(samples.length, 1 + longer * 50);
      if (i === 1) {
        await p.click("#play");
        await p.waitForFunction(
          () =>
            Number(document.querySelector("#time").value) > 0 &&
            Number(document.querySelector("#time").value) < 2,
        );
        await p.click("#play");
        assert.equal(await p.innerText("#play"), "播放");
      }
      for (const w of [320, 360, 390, 430, 768, 1440]) {
        await p.setViewportSize({ width: w, height: 720 });
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          ),
          0,
        );
      }
      await p.click("#reset");
    }
    assert.deepEqual(calls, []);
    assert.deepEqual(errors, []);
    console.log(
      "不联网单文件、两段距离、六次选择、全程速度和加速度上限、暂停重播与防溢出通过",
    );
  } finally {
    await browser.close();
  }
})();
