// PyTorch GRU export order: reset, update, candidate. One hidden layer.
export function classifier(buffer) {
  const weights = new Float32Array(buffer);
  let offset = 0;
  const take = (n) => weights.subarray(offset, (offset += n));
  const ix = take(384 * 98),
    hh = take(384 * 128),
    ib = take(384),
    hb = take(384),
    out = take(128 * 100),
    bias = take(100);
  if (offset !== weights.length) throw Error("Invalid model size");
  function dot(w, j, x, b) {
    let v = b;
    for (let k = 0; k < x.length; k++) v += w[j * x.length + k] * x[k];
    return v;
  }
  const sigmoid = (x) => 1 / (1 + Math.exp(-x));
  return (frames) => {
    let h = new Float32Array(128),
      mean = new Float32Array(128);
    for (const x of frames) {
      const i = (j) => dot(ix, j, x, ib[j]),
        recurrent = (j) => dot(hh, j, h, hb[j]);
      const next = new Float32Array(128);
      for (let j = 0; j < 128; j++) {
        const r = sigmoid(i(j) + recurrent(j)),
          z = sigmoid(i(j + 128) + recurrent(j + 128));
        next[j] =
          z * h[j] + (1 - z) * Math.tanh(i(j + 256) + r * recurrent(j + 256));
        mean[j] += next[j] / frames.length;
      }
      h = next;
    }
    return Array.from(bias, (b, j) => dot(out, j, mean, b));
  };
}

export function features(p, hands) {
  const midpoint = [(p[11].x + p[12].x) / 2, (p[11].y + p[12].y) / 2];
  const scale = Math.max(0.08, p[11].x - p[12].x);
  const relative = (q) => [
    (q.x - midpoint[0]) / scale,
    (q.y - midpoint[1]) / scale,
  ];
  let v = [0, 13, 14, 15, 16].flatMap((i) => relative(p[i]));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const cost = (i, j) => dist(hands[i][0], p[j]);
  const slots = [];
  if (hands.length === 2) {
    const first = cost(0, 15) + cost(1, 16) < cost(0, 16) + cost(1, 15) ? 0 : 1;
    slots.push(hands[first], hands[1 - first]);
  } else if (hands.length) slots[cost(0, 15) < cost(0, 16) ? 0 : 1] = hands[0];
  for (let i = 0; i < 2; i++) {
    const hand = slots[i];
    if (!hand) {
      v.push(...Array(44).fill(0));
      continue;
    }
    const base = hand[0],
      size = Math.max(0.02, ...hand.map((q) => dist(q, base)));
    v.push(
      ...relative(base),
      ...hand.flatMap((q) => [(q.x - base.x) / size, (q.y - base.y) / size]),
    );
  }
  return v.map((x) => Math.min(2, Math.max(-2, x)));
}

export function predict(run, frames, words) {
  const sequence = Array.from({ length: 16 }, (_, i) => {
    const pos = Math.max(0, ((i + 0.5) * frames.length) / 16 - 0.5),
      j = Math.floor(pos);
    return frames[j].map(
      (x, k) => x + ((frames[j + 1]?.[k] ?? x) - x) * (pos - j),
    );
  });
  const logits = run(sequence),
    max = Math.max(...logits);
  const exp = logits.map((x) => Math.exp(x - max)),
    sum = exp.reduce((a, b) => a + b);
  return words
    .map((w, i) => [w, (exp[i] / sum) * 100])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
}
