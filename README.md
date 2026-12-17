# MediaConvert Pro

A Vite + React project scaffolded from the uploaded MediaConvert Pro JSX.

## Run locally

1. Install Node.js 20 or newer.
2. Open this folder in a terminal.
3. Run `npm install`.
4. Run `npm run dev` and open the local URL printed by Vite.
5. Run `npm run build` to create the production site in `dist/`.

## Current processing limitations in the supplied source

The supplied browser processing code currently creates WAV for its audio-processing path and WEBM for its audio-to-video path. The format menus show more formats than the processing pipeline actually encodes. Also, the video-to-audio path relies on Web Audio decoding and is not a reliable general-purpose video demuxer. The URL importer depends on the remote host allowing browser CORS requests. A production-grade converter supporting all listed formats needs an FFmpeg/WebAssembly or server-side conversion pipeline.

All processing in the supplied implementation is intended to happen in the browser; large files may be limited by available memory and browser support.
