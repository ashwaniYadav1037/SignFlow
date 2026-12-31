# SignFlow

Recognize **100 isolated American Sign Language (ASL) signs** in your browser. SignFlow tracks hand and upper-body movement, ranks possible words, and adds stable predictions to a transcript.

[**Deploy to Vercel**](https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2FashwaniYadav1037%2FSignFlow&framework=vite) · [Model and training notes](docs/model.md)

![SignFlow in demo mode with hand landmarks, ranked predictions and transcript](docs/preview.png)

## Try it

Open **Sign library** and search for **drink** to see the motion. Select **Start camera**, keep your shoulders and hands in view, then sign one word at a time. Lower your hands between words. The opening “Hello” image and scores are illustrative.

- Show landmarks, live captions, and the three highest-scoring matches.
- Adjust the confidence threshold, mirror the camera, or enter fullscreen.
- Speak, copy, or download transcripts. The browser saves the last 30 sessions locally.

## Tech stack

| Layer | Tools |
| --- | --- |
| Interface | JavaScript, HTML, CSS, Vite, Lucide |
| Camera and tracking | MediaPipe Hand and Pose Landmarkers, WebAssembly |
| Training | Python, OpenCV, NumPy, PyTorch GRU, WLASL-100 |
| Inference | JavaScript running the exported GRU on-device |

## Run locally

Use Node.js 22.12+ and npm. The trained model is included.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Run `npm test` to check the model bundle or `npm run build` to create `dist/`.

## Deploy on Vercel

Import this repository with the project root set to `./`. [Vercel configuration](vercel.json) installs dependencies with `npm ci`, builds with Vite, and serves `dist/`. No API keys are required. Once connected, pushes to `main` trigger production deployments.

## Scope and data

The model scored **64.3% top-1** and **76.2% top-3** on 168 validation clips used for checkpoint selection. Webcam performance varies. SignFlow cannot translate continuous ASL.

Camera frames stay on-device. Speech playback may use remote voices. The landmark examples are subject to the [WLASL terms](public/C-UDA-1.0.pdf) for academic, noncommercial computational use. See [credits and redistribution conditions](public/NOTICE.txt).
