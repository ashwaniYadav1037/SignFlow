import "@fontsource-variable/manrope";
import "./style.css";
import {
  createIcons,
  ScanLine,
  BookOpen,
  History,
  CircleHelp,
  Settings,
  Languages,
  ChevronDown,
  Scan,
  AudioLines,
  Video,
  FlipHorizontal,
  Maximize,
  Activity,
  TextAlignStart,
  Trash2,
  Volume2,
  Copy,
  Download,
  ShieldCheck,
  Layers,
  Info,
  X,
} from "lucide";
import { classifier, features, predict } from "./model.js";
createIcons({
  icons: {
    ScanLine,
    BookOpen,
    History,
    CircleHelp,
    Settings,
    Languages,
    ChevronDown,
    Scan,
    AudioLines,
    Video,
    FlipHorizontal,
    Maximize,
    Activity,
    TextAlignStart,
    Trash2,
    Volume2,
    Copy,
    Download,
    ShieldCheck,
    Layers,
    Info,
    X,
  },
});
const $ = (s) => document.querySelector(s),
  canvas = $("canvas"),
  video = $("video"),
  dialog = $("dialog"),
  article = $("article");
const words = await fetch("./words.json").then((r) => r.json());
let timer,
  stream,
  models,
  mirror = false,
  captions = true,
  threshold = 55,
  records = JSON.parse(localStorage.signflow || "[]"),
  examples;
const cap = (s) => s[0].toUpperCase() + s.slice(1);
function toast(message) {
  clearTimeout(timer);
  $("#notice").textContent = message;
  timer = setTimeout(() => ($("#notice").textContent = ""), 5000);
}
function result(rows = [], caption = "Show a sign") {
  const word = rows[0]?.[0] || "—";
  $("strong").textContent = word;
  $("strong").style.fontSize = word.length > 6 ? "29px" : "";
  $("#score").textContent = rows.length ? Math.round(rows[0][1]) + "%" : "—";
  $("#cc span").textContent = caption;
  $("#matches").innerHTML = (
    rows.length
      ? rows
      : [
          ["—", 0],
          ["—", 0],
          ["—", 0],
        ]
  )
    .map(
      ([w, n]) =>
        `<div class="match"><span style="font-size:${w.length > 8 ? 11 : 14}px" title="${w}">${w}</span><div><i style="width:${n}%"></i></div><b>${Math.round(n)}%</b></div>`,
    )
    .join("");
}
$("#wave").innerHTML = Array.from(
  { length: 24 },
  (_, i) =>
    `<i style="height:${6 + Math.abs(Math.sin(i * 0.58) * Math.sin(i * 0.15)) * 48}px"></i>`,
).join("");
const paths = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [5, 9, 10, 11, 12],
  [9, 13, 14, 15, 16],
  [13, 17, 18, 19, 20],
  [17, 0],
];
function draw(c, points, lines = paths, box = true) {
  const ctx = c.getContext("2d"),
    k = c.width / 760;
  ctx.strokeStyle = "#b2ffef";
  ctx.lineWidth = 1.65 * k;
  ctx.lineJoin = "round";
  ctx.shadowColor = "#166958";
  ctx.shadowBlur = 3 * k;
  for (const line of lines) {
    ctx.beginPath();
    for (const i of line) ctx.lineTo(...points[i]);
    ctx.stroke();
  }
  for (const [x, y] of points) {
    ctx.beginPath();
    ctx.arc(x, y, 3.9 * k, 0, Math.PI * 2);
    ctx.fillStyle = "#61f6ce";
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 1.35 * k;
    ctx.stroke();
  }
  if (!box) return;
  const xs = points.map((a) => a[0]),
    ys = points.map((a) => a[1]);
  ctx.strokeStyle = "#dbfff7";
  ctx.lineWidth = 2 * k;
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const x = (a < 0 ? Math.min(...xs) : Math.max(...xs)) + a * 17 * k,
        y = (b < 0 ? Math.min(...ys) : Math.max(...ys)) + b * 17 * k;
      ctx.beginPath();
      ctx.moveTo(x - a * 14 * k, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y - b * 14 * k);
      ctx.stroke();
    }
}
function demo() {
  canvas.width = 1536;
  canvas.height = 1024;
  draw(canvas, [
    [380, 568],
    [433, 529],
    [475, 493],
    [518, 459],
    [555, 447],
    [454, 420],
    [476, 367],
    [493, 332],
    [504, 307],
    [414, 405],
    [430, 350],
    [442, 306],
    [448, 278],
    [381, 408],
    [386, 361],
    [389, 323],
    [391, 294],
    [350, 430],
    [339, 393],
    [330, 365],
    [324, 340],
  ]);
  result(
    [
      ["Hello", 96],
      ["Help", 3],
      ["Thanks", 1],
    ],
    "Hello",
  );
  $("#mode").textContent = "Demo mode";
  $("#tracking b").textContent = "21 landmarks";
}
demo();
$("#landmarks").onchange = (e) =>
  (canvas.hidden = $("#tracking").hidden = !e.target.checked);
function flip() {
  $("#media").style.transform = mirror ? "scaleX(-1)" : "";
  $("#mirror").classList.toggle("active", mirror);
}
$("#mirror").onclick = () => {
  mirror = !mirror;
  flip();
};
$("#expand").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $("#camera").requestFullscreen();
  } catch {
    toast("Full screen is unavailable in this browser.");
  }
};
function transcript(s) {
  $("#text").textContent = s;
  $("#text").scrollTop = $("#text").scrollHeight;
}
$("#clear").onclick = () => transcript("");
for (const id of ["speak", "copy", "save"])
  $("#" + id).onclick = async () => {
    const s = $("#text").textContent;
    if (!s) return toast("Your transcript is empty.");
    try {
      if (id === "copy") {
        await navigator.clipboard.writeText(s);
        toast("Transcript copied");
      }
      if (id === "speak") {
        speechSynthesis.cancel();
        const voice = new SpeechSynthesisUtterance(s);
        voice.lang = "en-US";
        voice.onerror = () => toast("Speech playback unavailable.");
        speechSynthesis.speak(voice);
      }
      if (id === "save") {
        const a = document.createElement("a");
        a.href = "data:text/plain;charset=utf-8," + encodeURIComponent(s);
        a.download = "SignFlow.txt";
        a.click();
      }
    } catch {
      toast("This browser blocked the requested action.");
    }
  };
function modal(title, body) {
  article.innerHTML = "<h2>" + title + "</h2>" + body;
  if (!dialog.open) dialog.showModal();
}
$("#help").onclick = () =>
  modal(
    "Using SignFlow",
    `<p>Demo mode shows a sample photo and illustrative scores. Hello is a demo example only.</p><p>Choose a sign from the library. Start the camera, face it in good light, and keep your head, shoulders and both hands visible.</p><p>Sign one word over about a second, then lower your hands out of view between words. Stable matches above the threshold enter your transcript. Stop to save a session in this browser.</p><p>This experimental model can make mistakes and cannot interpret continuous ASL.</p>`,
  );
$("#info").onclick = $("#language").onclick = () => {
  modal(
    "American Sign Language",
    `<p>ASL is the available language. MediaPipe tracks hands and upper-body motion. A PyTorch GRU compares each sequence with 100 WLASL words.</p><p>Validation accuracy was 64.3% on 168 isolated clips. The percentages are model scores. Live accuracy may vary substantially.</p><button>Browse 100 signs →</button>`,
  );
  $("article button").onclick = library;
};
$("#settings").onclick = () => {
  modal(
    "Settings",
    `<label class="row">Live captions<input type="checkbox" ${captions ? "checked" : ""}></label><label class="row">Confidence threshold <output>${threshold}%</output></label><input type="range" min="20" max="95" step="5" value="${threshold}" aria-label="Confidence threshold"><p>Raise the threshold to accept fewer uncertain predictions.</p>`,
  );
  $("article input").onchange = (e) =>
    ($("#cc").hidden = !(captions = e.target.checked));
  $("article [type=range]").oninput = (e) => {
    threshold = +e.target.value;
    $("output").textContent = threshold + "%";
  };
};
$("#home").onclick = () => window.scrollTo(0, 0);
$("#historyBtn").onclick = function historyView() {
  modal(
    "Session history",
    "<p>" +
      (records.length
        ? "Last 30 stopped sessions, stored on this device."
        : "No saved sessions yet. Stop a camera session with a transcript to save it here.") +
      "</p>",
  );
  for (const [i, r] of records.entries()) {
    const row = document.createElement("div");
    row.className = "entry";
    const text = document.createElement("p");
    text.textContent = new Date(r.time).toLocaleString() + " · " + r.text;
    const del = document.createElement("button");
    del.textContent = "Delete";
    del.onclick = () => {
      records.splice(i, 1);
      localStorage.signflow = JSON.stringify(records);
      historyView();
    };
    row.append(text, del);
    article.append(row);
  }
};
function library() {
  modal(
    "Sign library",
    '<input type="search" placeholder="Search 100 ASL signs" aria-label="Search signs"><div id="list"></div>',
  );
  const render = () => {
    const list = $("#list");
    list.replaceChildren();
    words.forEach((word, i) => {
      if (!word.includes($("article input").value.toLowerCase().trim())) return;
      const btn = document.createElement("button");
      btn.textContent = word;
      btn.onclick = () => example(i);
      list.append(btn);
    });
    if (!list.childElementCount) list.textContent = "No signs found";
  };
  $("article input").oninput = render;
  render();
}
$("#library").onclick = library;
async function example(index) {
  modal(
    cap(words[index]),
    '<p>WLASL motion example · front view</p><canvas width="600" height="410"></canvas><button>← All signs</button>',
  );
  $("article button").onclick = library;
  const c = $("article canvas");
  examples ??= await fetch("./examples.json").then((r) => r.json());
  let frame = 0;
  function animate() {
    if (!dialog.open || !c.isConnected) return;
    const data = examples[index][frame++ % 24];
    const points = data.map(([x, y]) => [
      300 + (x - 500) * 0.49,
      10 + y * 0.39,
    ]);
    c.getContext("2d").clearRect(0, 0, 600, 410);
    draw(
      c,
      points.slice(0, 9),
      [
        [1, 0, 2],
        [7, 5, 3, 4, 6, 8],
      ],
      false,
    );
    for (const i of [9, 30])
      if (data[i][0]) draw(c, points.slice(i, i + 21), paths, false);
    setTimeout(animate, 85);
  }
  animate();
}
async function init() {
  const { FilesetResolver, HandLandmarker, PoseLandmarker } =
    await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks(new URL("./wasm", document.baseURI).href);
  const options = (name) => ({
    baseOptions: { modelAssetPath: "./" + name + ".task" },
    runningMode: "VIDEO",
  });
  const hand = await HandLandmarker.createFromOptions(files, {
    ...options("hand_landmarker"),
    numHands: 2,
  });
  const pose = await PoseLandmarker.createFromOptions(
    files,
    options("pose_landmarker_lite"),
  );
  return {
    hand,
    pose,
    run: classifier(await fetch("./model.bin").then((r) => r.arrayBuffer())),
  };
}
function stop() {
  if (!stream) return;
  stream.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  const text = $("#text").textContent;
  if (text) {
    records = [{ text, time: Date.now() }, ...records].slice(0, 30);
    try {
      localStorage.signflow = JSON.stringify(records);
    } catch {
      toast("Session could only be saved in memory.");
    }
  }
  $("#scene").classList.remove("live");
  $("#start span").textContent = "Start camera";
  mirror = false;
  flip();
  demo();
}
$("#start").onclick = async () => {
  if (stream) return stop();
  const btn = $("#start");
  btn.disabled = true;
  $("#start span").textContent = "Starting…";
  let source;
  try {
    source = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: 960, height: 640 },
      audio: false,
    });
    video.srcObject = source;
    await video.play();
    models ??= await init();
    stream = source;
    source.getVideoTracks()[0].onended = stop;
    $("#start span").textContent = "Stop camera";
    $("#scene").classList.add("live");
    mirror = true;
    flip();
    transcript("");
    result();
    track(source);
  } catch (err) {
    source?.getTracks().forEach((t) => t.stop());
    $("#start span").textContent = "Start camera";
    console.error(err);
    toast(
      source
        ? "Unable to load recognition. Reload and try again."
        : "Camera unavailable. Check camera access and open in a secure browser tab.",
    );
  } finally {
    btn.disabled = false;
  }
};
function track(source) {
  const { hand, pose, run } = models;
  let frames = [],
    last = 0,
    lastSeen = 0,
    check = 0,
    candidate = "",
    count = 0,
    accepted = "",
    fps = 0,
    second = performance.now();
  function tick(t) {
    if (stream !== source) return;
    requestAnimationFrame(tick);
    if (t - last < 48 || video.readyState < 2) return;
    last = t;
    fps++;
    if (t - second >= 1000) {
      $("#mode").textContent =
        "Live · " + Math.round((fps * 1000) / (t - second)) + " FPS";
      fps = 0;
      second = t;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const hands = hand.detectForVideo(video, t).landmarks;
    const p = pose.detectForVideo(video, t).landmarks[0];
    for (const h of hands)
      draw(
        canvas,
        h.map((q) => [q.x * canvas.width, q.y * canvas.height]),
      );
    $("#tracking b").textContent = hands.length * 21 + " landmarks";
    if (!hands.length || !p) {
      if (t - lastSeen > 350) {
        frames = [];
        candidate = accepted = "";
        count = 0;
        result([], p ? "Show a sign" : "Face the camera");
      }
      return;
    }
    lastSeen = t;
    const tips = hands.flatMap((h) => [h[0], h[8], h[12]]);
    frames.push([t, features(p, hands), tips]);
    while (t - frames[0][0] > 1450) frames.shift();
    if (frames.length < 5 || t - frames[0][0] < 450 || t - check < 135) return;
    check = t;
    // Require displacement of a wrist or fingertip, ignoring detector jitter.
    const moved = frames.some(
      ([, , prev]) =>
        prev.length === tips.length &&
        tips.some(
          (q, i) => Math.hypot(q.x - prev[i].x, q.y - prev[i].y) > 0.045,
        ),
    );
    if (!moved && !accepted) {
      count = 0;
      result([], "Show a sign");
      return;
    }
    const rows = predict(
      run,
      frames.map((f) => f[1]),
      words,
    );
    const [word, score] = rows[0];
    count = score < threshold ? 0 : word === candidate ? count + 1 : 1;
    candidate = word;
    if (count >= 3 && !accepted) {
      accepted = cap(word);
      transcript(($("#text").textContent + " " + accepted).trim());
    }
    result(rows, accepted || "Recognizing…");
  }
  $("#mode").textContent = "Live";
  requestAnimationFrame(tick);
}
