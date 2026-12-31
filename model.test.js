import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { classifier, features, predict } from "./model.js";

const words = JSON.parse(fs.readFileSync("public/words.json"));
const run = classifier(fs.readFileSync("public/model.bin").buffer);
test("bundle matches the library and maps landmark sequences to ranked probabilities", () => {
  const clips = JSON.parse(fs.readFileSync("public/examples.json"));
  assert.equal(new Set(words).size, 100);
  assert.equal(clips.length, 100);
  let hits = 0;
  for (const [index, clip] of clips.entries()) {
    const sequence = clip.map((frame) => {
      const points = frame.map(([x, y]) => ({ x: x / 1000, y: y / 1000 }));
      const pose = [];
      [0, 7, 8, 11, 12, 13, 14, 15, 16].forEach(
        (n, i) => (pose[n] = points[i]),
      );
      const hands = [points.slice(9, 30), points.slice(30)].filter(
        (h) => h[0].x,
      );
      const x = features(pose, hands);
      assert.equal(x.length, 98);
      assert.ok(x.every(Number.isFinite));
      return x;
    });
    const rows = predict(run, sequence, words);
    assert.equal(rows.length, 3);
    assert.ok(rows[0][1] >= rows[1][1] && rows[1][1] >= rows[2][1]);
    if (rows[0][0] === words[index]) hits++;
  }
  // Training examples check serialization and preprocessing, not generalization.
  assert.ok(hits > 70, "unexpectedly low agreement: " + hits);
});
