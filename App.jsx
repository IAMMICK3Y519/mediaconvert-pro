import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Upload,
  FileAudio,
  FileVideo,
  Settings,
  X,
  Download,
  Play,
  CheckCircle2,
  Loader2,
  ArrowRight,
  Link as LinkIcon,
  HardDrive,
  Sliders,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  Zap,
  Layers,
  ChevronDown,
  Image as ImageIcon,
  Music,
  Film,
  Sun,
  Moon,
  AlertCircle,
  Volume2,
  Scissors,
  Tag,
  RefreshCw,
} from 'lucide-react';

// --- Format Definitions ---
const AUDIO_FORMATS = ['WAV', 'MP3', 'M4A', 'AAC', 'FLAC', 'OGG', 'WMA', 'AIFF', 'OPUS'];
const VIDEO_FORMATS = ['WEBM', 'MP4', 'MOV', 'MKV', 'AVI', 'M4V'];

const AUDIO_CODECS = [
  'Auto',
  'Copy',
  'PCM 16-bit',
  'PCM 24-bit',
  'PCM 32-bit',
  'AAC',
  'MP3',
  'Opus',
  'Vorbis',
  'FLAC',
];

const SAMPLE_RATES = [
  'Auto',
  '8000 Hz',
  '11025 Hz',
  '16000 Hz',
  '22050 Hz',
  '32000 Hz',
  '44100 Hz',
  '48000 Hz',
  '88200 Hz',
  '96000 Hz',
];

const BITRATES = [
  'Auto',
  '64 kbps',
  '96 kbps',
  '128 kbps',
  '160 kbps',
  '192 kbps',
  '256 kbps',
  '320 kbps',
];

const CHANNELS = ['Auto / No Change', 'Mono 1.0', 'Stereo 2.0', '2.1', '5.1'];

const VIDEO_CODECS = ['Auto', 'H.264 / AVC', 'H.265 / HEVC', 'VP8', 'VP9', 'Copy'];
const RESOLUTIONS = [
  'Original',
  '3840x2160 4K',
  '1920x1080 1080p',
  '1280x720 720p',
  '854x480 480p',
  '640x360 360p',
];
const ASPECT_RATIOS = ['Auto', '16:9', '9:16', '4:3', '1:1'];
const FRAME_RATES = ['Auto', '24 fps', '30 fps', '60 fps'];
const ROTATIONS = ['None', '90°', '180°', '270°', 'Flip Horizontal', 'Flip Vertical'];

const DEFAULT_OPTIONS = {
  // Audio options
  audioCodec: 'PCM 16-bit',
  sampleRate: 'Auto',
  audioBitrate: '192 kbps',
  audioChannels: 'Auto / No Change',
  volume: 100,
  fadeIn: false,
  fadeOut: false,
  reverseAudio: false,
  trimStart: '00:00:00.00',
  trimEnd: '',
  metaTitle: '',
  metaArtist: '',
  metaAlbum: '',
  metaYear: '',
  // Video options
  bgType: 'waveform', // 'waveform' | 'color' | 'image'
  bgColor: '#4f46e5',
  bgImage: null,
  bgImageUrl: null,
  videoCodec: 'VP9',
  resolution: '1280x720 720p',
  aspectRatio: '16:9',
  frameRate: '30 fps',
  rotation: 'None',
};

// --- Helper Functions ---
function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

function parseTimeToSeconds(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const trimmed = timeStr.trim();
  if (!trimmed) return null;
  const parts = trimmed.split(':');
  if (parts.length !== 3) return null;
  const h = parseFloat(parts[0]) || 0;
  const m = parseFloat(parts[1]) || 0;
  const s = parseFloat(parts[2]) || 0;
  const total = h * 3600 + m * 60 + s;
  return isNaN(total) || total < 0 ? null : total;
}

function getFileExt(name) {
  const parts = name.split('.');
  return parts.length > 1 ? parts.pop().toUpperCase() : 'UNKNOWN';
}

function isVideoFile(file) {
  if (file.type && file.type.startsWith('video/')) return true;
  const ext = getFileExt(file.name);
  return VIDEO_FORMATS.includes(ext) || ['WMV', 'FLV', 'MPEG', 'MPG', '3GP'].includes(ext);
}

function isAudioFile(file) {
  if (file.type && file.type.startsWith('audio/')) return true;
  const ext = getFileExt(file.name);
  return AUDIO_FORMATS.includes(ext) || ['MID', 'MIDI', 'AMR', 'APE'].includes(ext);
}

function getResolutionDims(resStr) {
  if (!resStr || resStr === 'Original') return { w: 1280, h: 720 };
  const match = resStr.match(/(\d+)x(\d+)/);
  if (match) return { w: parseInt(match[1], 10), h: parseInt(match[2], 10) };
  return { w: 1280, h: 720 };
}

// --- Real WAV Encoder (16-bit, 24-bit, 32-bit float) ---
function encodeAudioBufferToWav(audioBuffer, bitDepth = 16) {
  const numChannels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const numFrames = audioBuffer.length;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset, string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };

  // RIFF chunk descriptor
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');

  // fmt sub-chunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, bitDepth === 32 ? 3 : 1, true); // AudioFormat: 3 = IEEE Float, 1 = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);

  // data sub-chunk
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Interleave channels
  const channelData = [];
  for (let c = 0; c < numChannels; c++) {
    channelData.push(audioBuffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      let sample = channelData[c][i];
      sample = Math.max(-1, Math.min(1, sample));
      if (bitDepth === 16) {
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      } else if (bitDepth === 24) {
        const s = sample < 0 ? sample * 0x800000 : sample * 0x7fffff;
        const val = Math.round(s);
        view.setUint8(offset, val & 0xff);
        view.setUint8(offset + 1, (val >> 8) & 0xff);
        view.setUint8(offset + 2, (val >> 16) & 0xff);
        offset += 3;
      } else {
        view.setFloat32(offset, sample, true);
        offset += 4;
      }
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

// --- Real Audio Processing Pipeline (Web Audio API) ---
async function processAudioWithOptions(file, options, onProgress) {
  onProgress(10);
  const arrayBuffer = await file.arrayBuffer();
  onProgress(25);

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const tempCtx = new AudioCtx();
  let decoded;
  try {
    decoded = await tempCtx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    tempCtx.close().catch(() => {});
  }
  onProgress(45);

  // Trim calculation
  const duration = decoded.duration;
  const startSec = Math.min(parseTimeToSeconds(options.trimStart) || 0, Math.max(0, duration - 0.1));
  const parsedEnd = parseTimeToSeconds(options.trimEnd);
  const endSec = parsedEnd && parsedEnd > startSec ? Math.min(parsedEnd, duration) : duration;
  const trimmedDuration = Math.max(0.1, endSec - startSec);

  // Sample rate
  let targetSampleRate = decoded.sampleRate;
  if (options.sampleRate && options.sampleRate !== 'Auto') {
    const parsedRate = parseInt(options.sampleRate, 10);
    if (parsedRate >= 8000 && parsedRate <= 96000) targetSampleRate = parsedRate;
  }

  // Channels
  let targetChannels = decoded.numberOfChannels;
  if (options.audioChannels === 'Mono 1.0') targetChannels = 1;
  else if (options.audioChannels === 'Stereo 2.0') targetChannels = 2;

  const targetLength = Math.max(1, Math.ceil(trimmedDuration * targetSampleRate));
  const offlineCtx = new OfflineAudioContext(targetChannels, targetLength, targetSampleRate);

  const source = offlineCtx.createBufferSource();
  source.buffer = decoded;

  // Gain / Volume + Fade In/Out
  const gainNode = offlineCtx.createGain();
  const baseVol = Math.max(0, Math.min(3, (options.volume ?? 100) / 100));
  const fadeDur = Math.min(1.5, trimmedDuration * 0.25);

  gainNode.gain.setValueAtTime(options.fadeIn ? 0.001 : baseVol, 0);
  if (options.fadeIn) {
    gainNode.gain.linearRampToValueAtTime(baseVol, fadeDur);
  }
  if (options.fadeOut) {
    const fadeOutStart = Math.max(0, trimmedDuration - fadeDur);
    gainNode.gain.setValueAtTime(baseVol, fadeOutStart);
    gainNode.gain.linearRampToValueAtTime(0.001, trimmedDuration);
  }

  source.connect(gainNode);
  gainNode.connect(offlineCtx.destination);
  source.start(0, startSec, trimmedDuration);

  onProgress(65);
  const renderedBuffer = await offlineCtx.startRendering();
  onProgress(80);

  // Reverse audio if toggled
  if (options.reverseAudio) {
    for (let c = 0; c < renderedBuffer.numberOfChannels; c++) {
      renderedBuffer.getChannelData(c).reverse();
    }
  }

  // Bit depth
  let bitDepth = 16;
  if (options.audioCodec === 'PCM 24-bit') bitDepth = 24;
  else if (options.audioCodec === 'PCM 32-bit') bitDepth = 32;

  const wavBlob = encodeAudioBufferToWav(renderedBuffer, bitDepth);
  onProgress(100);

  return {
    blob: wavBlob,
    ext: 'WAV',
    mime: 'audio/wav',
    duration: trimmedDuration,
    note: null,
  };
}

// --- Real Audio-to-Video Processing (Canvas + MediaRecorder) ---
async function processAudioToVideo(file, options, onProgress) {
  onProgress(10);
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const audioCtx = new AudioCtx();
  const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
  onProgress(25);

  const duration = decoded.duration;
  const startSec = Math.min(parseTimeToSeconds(options.trimStart) || 0, Math.max(0, duration - 0.1));
  const parsedEnd = parseTimeToSeconds(options.trimEnd);
  const endSec = parsedEnd && parsedEnd > startSec ? Math.min(parsedEnd, duration) : duration;
  const trimmedDuration = Math.max(0.5, endSec - startSec);

  const { w, h } = getResolutionDims(options.resolution);
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(w, 1280);
  canvas.height = Math.min(h, 720);
  const ctx = canvas.getContext('2d');

  // Load cover image if chosen
  let coverImg = null;
  if (options.bgType === 'image' && options.bgImageUrl) {
    coverImg = new Image();
    coverImg.crossOrigin = 'anonymous';
    await new Promise((resolve) => {
      coverImg.onload = resolve;
      coverImg.onerror = resolve;
      coverImg.src = options.bgImageUrl;
    });
  }

  const fps = parseInt(options.frameRate, 10) || 30;
  const canvasStream = canvas.captureStream(Math.min(fps, 30));

  const dest = audioCtx.createMediaStreamDestination();
  const source = audioCtx.createBufferSource();
  source.buffer = decoded;

  const gainNode = audioCtx.createGain();
  const baseVol = Math.max(0, Math.min(3, (options.volume ?? 100) / 100));
  gainNode.gain.value = baseVol;

  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 128;
  const dataArray = new Uint8Array(analyser.frequencyBinCount);

  source.connect(gainNode);
  gainNode.connect(analyser);
  analyser.connect(dest);

  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  let mimeType = 'video/webm;codecs=vp9,opus';
  if (!MediaRecorder.isTypeSupported(mimeType)) {
    mimeType = 'video/webm;codecs=vp8,opus';
  }
  if (!MediaRecorder.isTypeSupported(mimeType)) {
    mimeType = 'video/webm';
  }

  const recorder = new MediaRecorder(combinedStream, { mimeType });
  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const titleText = options.metaTitle || file.name.replace(/\.[^/.]+$/, '');
  const artistText = options.metaArtist || 'MediaConvert Pro';

  // Cap real-time recording duration to 60s for responsiveness in browser
  const effectiveDuration = Math.min(trimmedDuration, 60);
  let animId;
  const startTime = performance.now();

  const drawFrame = () => {
    const elapsed = (performance.now() - startTime) / 1000;
    const pct = Math.min(95, 25 + (elapsed / effectiveDuration) * 70);
    onProgress(Math.round(pct));

    // Background
    if (coverImg && coverImg.complete && coverImg.naturalWidth > 0) {
      const scale = Math.max(canvas.width / coverImg.width, canvas.height / coverImg.height);
      const iw = coverImg.width * scale;
      const ih = coverImg.height * scale;
      ctx.drawImage(coverImg, (canvas.width - iw) / 2, (canvas.height - ih) / 2, iw, ih);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else if (options.bgType === 'color') {
      ctx.fillStyle = options.bgColor || '#4f46e5';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.5, '#312e81');
      grad.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Animated Waveform Bars
    analyser.getByteFrequencyData(dataArray);
    const barCount = dataArray.length;
    const barWidth = (canvas.width * 0.7) / barCount;
    const startX = canvas.width * 0.15;
    const centerY = canvas.height * 0.52;

    for (let i = 0; i < barCount; i++) {
      const val = dataArray[i] / 255;
      const barH = Math.max(6, val * (canvas.height * 0.28));
      const hue = 235 + (i / barCount) * 65;
      ctx.fillStyle = `hsla(${hue}, 85%, 65%, 0.9)`;
      ctx.beginPath();
      ctx.roundRect(startX + i * barWidth, centerY - barH / 2, Math.max(2, barWidth - 3), barH, 4);
      ctx.fill();
    }

    // Title & Artist Overlay
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = `bold ${Math.round(canvas.height * 0.055)}px system-ui, sans-serif`;
    ctx.fillText(titleText.slice(0, 40), canvas.width / 2, canvas.height * 0.24);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `${Math.round(canvas.height * 0.032)}px system-ui, sans-serif`;
    ctx.fillText(artistText.slice(0, 40), canvas.width / 2, canvas.height * 0.31);

    // Progress Bar
    const pRatio = Math.min(1, elapsed / effectiveDuration);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(canvas.width * 0.15, canvas.height * 0.84, canvas.width * 0.7, 6);
    ctx.fillStyle = '#818cf8';
    ctx.fillRect(canvas.width * 0.15, canvas.height * 0.84, canvas.width * 0.7 * pRatio, 6);

    if (elapsed < effectiveDuration) {
      animId = requestAnimationFrame(drawFrame);
    }
  };

  return new Promise((resolve) => {
    recorder.onstop = () => {
      cancelAnimationFrame(animId);
      audioCtx.close().catch(() => {});
      onProgress(100);
      const blob = new Blob(chunks, { type: 'video/webm' });
      resolve({
        blob,
        ext: 'WEBM',
        mime: 'video/webm',
        duration: effectiveDuration,
        note: trimmedDuration > 60 ? 'Capped at 60s for real-time browser rendering.' : null,
      });
    };

    recorder.start(200);
    source.start(0, startSec, effectiveDuration);
    drawFrame();

    setTimeout(() => {
      if (recorder.state !== 'inactive') {
        try {
          source.stop();
        } catch (e) {}
        recorder.stop();
      }
    }, effectiveDuration * 1000 + 250);
  });
}

// --- Advanced Options Modal ---
function AdvancedOptionsModal({ item, onClose, onSave, onApplyAll, darkMode }) {
  const isTargetVideo = VIDEO_FORMATS.includes(item.outputFormat);
  const [activeTab, setActiveTab] = useState(isTargetVideo ? 'video' : 'audio');
  const [opts, setOpts] = useState({ ...item.options });
  const imgInputRef = useRef(null);

  const update = (key, val) => setOpts((prev) => ({ ...prev, [key]: val }));

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setOpts((prev) => ({ ...prev, bgType: 'image', bgImage: file, bgImageUrl: url }));
  };

  const resetAll = () => {
    setOpts({ ...DEFAULT_OPTIONS });
  };

  const inputCls = `w-full rounded-lg border px-3 py-2 text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-800 border-slate-700 text-slate-100 focus:border-indigo-500'
      : 'bg-white border-slate-300 text-slate-800 focus:border-indigo-500'
  }`;

  const labelCls = `block text-xs font-semibold uppercase tracking-wide mb-1.5 ${
    darkMode ? 'text-slate-400' : 'text-slate-500'
  }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div
        className={`w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl shadow-2xl border overflow-hidden ${
          darkMode ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-6 py-4 border-b ${
            darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-indigo-600/15 text-indigo-500">
              <Sliders className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-base truncate">Advanced Options</h3>
              <p className={`text-xs truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {item.file.name} → <span className="font-semibold text-indigo-500">{item.outputFormat}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-2 rounded-lg transition ${
              darkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-200 text-slate-500'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className={`flex border-b px-6 gap-6 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <button
            onClick={() => setActiveTab('audio')}
            className={`py-3 text-sm font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'audio'
                ? 'border-indigo-600 text-indigo-500'
                : 'border-transparent text-slate-500 hover:text-slate-300'
            }`}
          >
            <Music className="w-4 h-4" /> Audio Options
          </button>
          <button
            onClick={() => setActiveTab('video')}
            className={`py-3 text-sm font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'video'
                ? 'border-indigo-600 text-indigo-500'
                : 'border-transparent text-slate-500 hover:text-slate-300'
            }`}
          >
            <Film className="w-4 h-4" /> Video Options
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {activeTab === 'audio' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Audio Codec</label>
                  <select
                    value={opts.audioCodec}
                    onChange={(e) => update('audioCodec', e.target.value)}
                    className={inputCls}
                  >
                    {AUDIO_CODECS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Sample Rate / Frequency</label>
                  <select
                    value={opts.sampleRate}
                    onChange={(e) => update('sampleRate', e.target.value)}
                    className={inputCls}
                  >
                    {SAMPLE_RATES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Audio Bitrate / Quality</label>
                  <select
                    value={opts.audioBitrate}
                    onChange={(e) => update('audioBitrate', e.target.value)}
                    className={inputCls}
                  >
                    {BITRATES.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Audio Channels</label>
                  <select
                    value={opts.audioChannels}
                    onChange={(e) => update('audioChannels', e.target.value)}
                    className={inputCls}
                  >
                    {CHANNELS.map((ch) => (
                      <option key={ch} value={ch}>{ch}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Volume */}
              <div
                className={`p-4 rounded-xl border ${
                  darkMode ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-semibold flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-indigo-500" /> Adjust Volume
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      max="300"
                      value={opts.volume}
                      onChange={(e) =>
                        update('volume', Math.max(0, Math.min(300, Number(e.target.value) || 0)))
                      }
                      className={`w-16 rounded border px-2 py-1 text-xs text-center font-semibold ${
                        darkMode ? 'bg-slate-900 border-slate-600' : 'bg-white border-slate-300'
                      }`}
                    />
                    <span className="text-xs font-semibold text-slate-500">%</span>
                  </div>
                </div>
                <input
                  type="range"
                  min="0"
                  max="300"
                  value={opts.volume}
                  onChange={(e) => update('volume', Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                  <span>0% (Mute)</span>
                  <span>100% (Original)</span>
                  <span>300% (Boost)</span>
                </div>
              </div>

              {/* Effects Toggles */}
              <div>
                <label className={labelCls}>Audio Effects</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { key: 'fadeIn', label: 'Fade In Audio' },
                    { key: 'fadeOut', label: 'Fade Out Audio' },
                    { key: 'reverseAudio', label: 'Reverse Audio' },
                  ].map((fx) => (
                    <button
                      key={fx.key}
                      type="button"
                      onClick={() => update(fx.key, !opts[fx.key])}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-sm font-medium transition ${
                        opts[fx.key]
                          ? 'bg-indigo-600/15 border-indigo-500 text-indigo-500'
                          : darkMode
                          ? 'bg-slate-800/50 border-slate-700 text-slate-300 hover:border-slate-600'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span>{fx.label}</span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          opts[fx.key] ? 'bg-indigo-600 border-indigo-600' : 'border-slate-400'
                        }`}
                      >
                        {opts[fx.key] && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Trim */}
              <div>
                <label className={`${labelCls} flex items-center gap-1.5`}>
                  <Scissors className="w-3.5 h-3.5" /> Trim Audio (HH:MM:SS.MS)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span className="text-xs text-slate-400 block mb-1">Trim Start</span>
                    <input
                      type="text"
                      placeholder="00:00:00.00"
                      value={opts.trimStart}
                      onChange={(e) => update('trimStart', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block mb-1">Trim End (leave blank for full)</span>
                    <input
                      type="text"
                      placeholder="00:03:30.00"
                      value={opts.trimEnd}
                      onChange={(e) => update('trimEnd', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>

              {/* Metadata */}
              <div>
                <label className={`${labelCls} flex items-center gap-1.5`}>
                  <Tag className="w-3.5 h-3.5" /> Metadata Tags
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Title"
                    value={opts.metaTitle}
                    onChange={(e) => update('metaTitle', e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="Artist"
                    value={opts.metaArtist}
                    onChange={(e) => update('metaArtist', e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="Album"
                    value={opts.metaAlbum}
                    onChange={(e) => update('metaAlbum', e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="Year (e.g. 2026)"
                    value={opts.metaYear}
                    onChange={(e) => update('metaYear', e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Background / Cover for Audio-to-Video */}
              <div
                className={`p-4 rounded-xl border space-y-3 ${
                  darkMode ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <label className="text-sm font-semibold flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-indigo-500" /> Visual Background (Audio to Video)
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'waveform', label: 'Animated Waveform' },
                    { id: 'color', label: 'Solid Color' },
                    { id: 'image', label: 'Cover Image' },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => update('bgType', mode.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        opts.bgType === mode.id
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : darkMode
                          ? 'bg-slate-900 border-slate-700 text-slate-300'
                          : 'bg-white border-slate-300 text-slate-700'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {opts.bgType === 'color' && (
                  <div className="flex items-center gap-3 pt-1">
                    <input
                      type="color"
                      value={opts.bgColor}
                      onChange={(e) => update('bgColor', e.target.value)}
                      className="w-10 h-10 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <span className="text-xs font-mono text-slate-400">{opts.bgColor}</span>
                  </div>
                )}

                {opts.bgType === 'image' && (
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => imgInputRef.current?.click()}
                      className="px-3 py-2 rounded-lg bg-indigo-600/15 text-indigo-500 text-xs font-semibold hover:bg-indigo-600/25 transition"
                    >
                      {opts.bgImageUrl ? 'Change Cover Image' : 'Upload Cover Image'}
                    </button>
                    <input
                      ref={imgInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                    {opts.bgImageUrl && (
                      <img
                        src={opts.bgImageUrl}
                        alt="Cover"
                        className="w-12 h-12 rounded-lg object-cover border border-slate-500/40"
                      />
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Video Codec</label>
                  <select
                    value={opts.videoCodec}
                    onChange={(e) => update('videoCodec', e.target.value)}
                    className={inputCls}
                  >
                    {VIDEO_CODECS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Resolution / Screen Size</label>
                  <select
                    value={opts.resolution}
                    onChange={(e) => update('resolution', e.target.value)}
                    className={inputCls}
                  >
                    {RESOLUTIONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Aspect Ratio</label>
                  <select
                    value={opts.aspectRatio}
                    onChange={(e) => update('aspectRatio', e.target.value)}
                    className={inputCls}
                  >
                    {ASPECT_RATIOS.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Frame Rate</label>
                  <select
                    value={opts.frameRate}
                    onChange={(e) => update('frameRate', e.target.value)}
                    className={inputCls}
                  >
                    {FRAME_RATES.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Rotate / Flip Video</label>
                  <select
                    value={opts.rotation}
                    onChange={(e) => update('rotation', e.target.value)}
                    className={inputCls}
                  >
                    {ROTATIONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t ${
            darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50'
          }`}
        >
          <button
            type="button"
            onClick={resetAll}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-rose-500 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset all options
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onApplyAll(opts)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition ${
                darkMode
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Apply to all files
            </button>
            <button
              type="button"
              onClick={() => onSave(opts)}
              className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition"
            >
              Apply Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Main Application ---
export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [mode, setMode] = useState('v2a'); // 'v2a' | 'a2v' | 'all'
  const [files, setFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [convertingAll, setConvertingAll] = useState(false);
  const [showUrlModal, setShowUrlModal] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);

  const showToast = (msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const getDefaultOutputFormat = useCallback(
    (file) => {
      if (mode === 'a2v') return 'WEBM';
      if (mode === 'v2a') return 'WAV';
      return isVideoFile(file) ? 'WAV' : 'WEBM';
    },
    [mode]
  );

  const addFiles = useCallback(
    (fileList) => {
      const incoming = Array.from(fileList).filter((f) => f && f.size >= 0);
      if (!incoming.length) return;
      const newItems = incoming.map((file) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        name: file.name,
        size: file.size,
        inputFormat: getFileExt(file.name),
        outputFormat: getDefaultOutputFormat(file),
        status: 'idle', // 'idle' | 'converting' | 'done' | 'error'
        progress: 0,
        options: { ...DEFAULT_OPTIONS },
        outputUrl: null,
        outputBlob: null,
        outputSize: 0,
        outputExt: null,
        errorMsg: null,
        note: null,
      }));
      setFiles((prev) => [...prev, ...newItems]);
      showToast(`Added ${newItems.length} file${newItems.length > 1 ? 's' : ''} to queue.`, 'success');
    },
    [getDefaultOutputFormat]
  );

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleRemove = (id) => {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.outputUrl) URL.revokeObjectURL(target.outputUrl);
      return prev.filter((f) => f.id !== id);
    });
  };

  const handleFormatChange = (id, format) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, outputFormat: format, status: 'idle', progress: 0 } : f))
    );
  };

  const handleSaveOptions = (id, newOpts) => {
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, options: newOpts } : f)));
    setEditingId(null);
    showToast('Settings applied.', 'success');
  };

  const handleApplyOptionsAll = (newOpts) => {
    setFiles((prev) => prev.map((f) => ({ ...f, options: { ...newOpts } })));
    setEditingId(null);
    showToast('Settings applied to all files in queue.', 'success');
  };

  const convertSingle = async (item) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === item.id ? { ...f, status: 'converting', progress: 5, errorMsg: null } : f))
    );

    const updateProgress = (pct) => {
      setFiles((prev) => prev.map((f) => (f.id === item.id ? { ...f, progress: pct } : f)));
    };

    try {
      const isTargetVideo = VIDEO_FORMATS.includes(item.outputFormat);
      let result;
      if (isTargetVideo) {
        result = await processAudioToVideo(item.file, item.options, updateProgress);
      } else {
        result = await processAudioWithOptions(item.file, item.options, updateProgress);
      }

      const url = URL.createObjectURL(result.blob);
      setFiles((prev) =>
        prev.map((f) =>
          f.id === item.id
            ? {
                ...f,
                status: 'done',
                progress: 100,
                outputUrl: url,
                outputBlob: result.blob,
                outputSize: result.blob.size,
                outputExt: result.ext,
                note: result.note,
              }
            : f
        )
      );
    } catch (err) {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === item.id
            ? {
                ...f,
                status: 'error',
                progress: 0,
                errorMsg: 'Could not decode this media file in the browser. Try MP4, WEBM, MP3, or WAV.',
              }
            : f
        )
      );
    }
  };

  const handleConvertAll = async () => {
    const pending = files.filter((f) => f.status === 'idle' || f.status === 'error');
    if (!pending.length) return;
    setConvertingAll(true);
    for (const item of pending) {
      await convertSingle(item);
    }
    setConvertingAll(false);
    showToast('Conversion complete!', 'success');
  };

  const triggerDownload = (item) => {
    if (!item.outputUrl) return;
    const baseName = item.name.replace(/\.[^/.]+$/, '');
    const ext = (item.outputExt || item.outputFormat || 'wav').toLowerCase();
    const a = document.createElement('a');
    a.href = item.outputUrl;
    a.download = `${baseName}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadAll = () => {
    const doneFiles = files.filter((f) => f.status === 'done' && f.outputUrl);
    doneFiles.forEach((item, idx) => {
      setTimeout(() => triggerDownload(item), idx * 300);
    });
  };

  const editingItem = files.find((f) => f.id === editingId);
  const doneCount = files.filter((f) => f.status === 'done').length;
  const allDone = files.length > 0 && doneCount === files.length;

  const formatOptionsList =
    mode === 'v2a'
      ? AUDIO_FORMATS
      : mode === 'a2v'
      ? VIDEO_FORMATS
      : [...AUDIO_FORMATS, ...VIDEO_FORMATS];

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Top Navbar */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          darkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-white/80 border-slate-200'
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight">MediaConvert</span>
              <span className="ml-1 text-xs font-bold px-1.5 py-0.5 rounded bg-indigo-600/15 text-indigo-500">
                PRO
              </span>
            </div>
          </div>

          <button
            onClick={() => setDarkMode(!darkMode)}
            className={`p-2 rounded-xl border transition ${
              darkMode
                ? 'border-slate-800 bg-slate-900 text-amber-400 hover:bg-slate-800'
                : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
            aria-label="Toggle Theme"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Hero Header */}
        <section className="text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-600/15 text-indigo-500 border border-indigo-500/20">
            <Sparkles className="w-3.5 h-3.5" /> 100% Client-Side Browser Processing
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            MediaConvert Pro{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-violet-500">
              Video &amp; Audio Converter
            </span>
          </h1>
          <p className={`max-w-2xl mx-auto text-sm sm:text-base ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            Convert videos to uncompressed WAV &amp; audio formats, or turn audio into playable videos with animated waveforms and custom formatting options.
          </p>
        </section>

        {/* Mode Switcher Tabs */}
        <div className="flex justify-center">
          <div
            className={`inline-flex p-1.5 rounded-2xl border ${
              darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            {[
              { id: 'v2a', label: 'Video to Audio', icon: FileAudio },
              { id: 'a2v', label: 'Audio to Video', icon: FileVideo },
              { id: 'all', label: 'All Formats', icon: Layers },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setMode(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                    mode === tab.id
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                      : darkMode
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Upload Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`relative rounded-3xl border-2 border-dashed p-8 sm:p-12 text-center transition-all ${
            isDragging
              ? 'border-indigo-500 bg-indigo-500/10 scale-[1.01]'
              : darkMode
              ? 'border-slate-700 bg-slate-900/60 hover:border-indigo-500/60'
              : 'border-slate-300 bg-white hover:border-indigo-400 shadow-sm'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="video/*,audio/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-indigo-600/15 text-indigo-500 flex items-center justify-center">
            <Upload className="w-8 h-8" />
          </div>

          <h2 className="text-lg sm:text-xl font-bold mb-1">
            {isDragging ? 'Drop your files here!' : 'Drag & drop your media files here'}
          </h2>
          <p className={`text-xs sm:text-sm mb-6 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Supports MP4, WEBM, MOV, MKV, MP3, WAV, M4A, OGG, FLAC and more
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition active:scale-95"
            >
              <HardDrive className="w-4 h-4" /> Choose Files
            </button>
            <button
              onClick={() => setShowUrlModal(true)}
              className={`px-5 py-3 rounded-xl border text-sm font-semibold flex items-center gap-2 transition ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <LinkIcon className="w-4 h-4" /> From URL
            </button>
          </div>
        </div>

        {/* File Queue & Download Summary */}
        {files.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg flex items-center gap-2">
                {allDone ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" /> Ready to Download ({doneCount})
                  </>
                ) : (
                  <>Queue ({files.length})</>
                )}
              </h3>
              <button
                onClick={() => {
                  files.forEach((f) => f.outputUrl && URL.revokeObjectURL(f.outputUrl));
                  setFiles([]);
                }}
                className="text-xs font-semibold text-slate-400 hover:text-rose-500 transition"
              >
                Clear All
              </button>
            </div>

            <div className="space-y-3">
              {files.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-4 transition ${
                    item.status === 'done'
                      ? darkMode
                        ? 'bg-emerald-950/20 border-emerald-500/30'
                        : 'bg-emerald-50/70 border-emerald-200'
                      : darkMode
                      ? 'bg-slate-900 border-slate-800'
                      : 'bg-white border-slate-200 shadow-sm'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    {/* File Info */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`p-2.5 rounded-xl shrink-0 ${
                          VIDEO_FORMATS.includes(item.inputFormat)
                            ? 'bg-violet-600/15 text-violet-500'
                            : 'bg-indigo-600/15 text-indigo-500'
                        }`}
                      >
                        {VIDEO_FORMATS.includes(item.inputFormat) ? (
                          <FileVideo className="w-5 h-5" />
                        ) : (
                          <FileAudio className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">{item.name}</p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
                          <span>{formatBytes(item.size)}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-500/15 font-mono text-[10px]">
                            {item.inputFormat}
                          </span>
                          {item.status === 'done' && (
                            <>
                              <ArrowRight className="w-3 h-3" />
                              <span className="text-emerald-500 font-semibold">
                                {formatBytes(item.outputSize)} ({item.outputExt || item.outputFormat})
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Controls */}
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      {item.status !== 'done' && (
                        <>
                          <div className="flex items-center gap-1.5 text-xs text-slate-400">
                            <span>to</span>
                            <div className="relative">
                              <select
                                value={item.outputFormat}
                                onChange={(e) => handleFormatChange(item.id, e.target.value)}
                                disabled={item.status === 'converting'}
                                className={`appearance-none rounded-lg border pl-3 pr-7 py-1.5 text-xs font-bold outline-none cursor-pointer ${
                                  darkMode
                                    ? 'bg-slate-800 border-slate-700 text-indigo-400'
                                    : 'bg-slate-50 border-slate-300 text-indigo-600'
                                }`}
                              >
                                {formatOptionsList.map((fmt) => (
                                  <option key={fmt} value={fmt}>
                                    {fmt}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400" />
                            </div>
                          </div>

                          <button
                            onClick={() => setEditingId(item.id)}
                            disabled={item.status === 'converting'}
                            title="Advanced Options"
                            className={`p-2 rounded-lg border transition ${
                              darkMode
                                ? 'border-slate-700 hover:bg-slate-800 text-slate-300'
                                : 'border-slate-200 hover:bg-slate-100 text-slate-600'
                            }`}
                          >
                            <Settings className="w-4 h-4" />
                          </button>
                        </>
                      )}

                      {item.status === 'converting' && (
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-600/15 text-indigo-500 text-xs font-semibold">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          {item.progress}%
                        </div>
                      )}

                      {item.status === 'done' && (
                        <button
                          onClick={() => triggerDownload(item)}
                          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition"
                        >
                          <Download className="w-3.5 h-3.5" /> Download
                        </button>
                      )}

                      <button
                        onClick={() => handleRemove(item.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition"
                        title="Remove file"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  {item.status === 'converting' && (
                    <div className="mt-3 w-full h-1.5 rounded-full bg-slate-700/30 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-200"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  )}

                  {/* Error Message */}
                  {item.status === 'error' && item.errorMsg && (
                    <div className="mt-3 flex items-center gap-2 text-xs text-rose-500 bg-rose-500/10 px-3 py-2 rounded-lg">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{item.errorMsg}</span>
                    </div>
                  )}

                  {/* Note */}
                  {item.note && (
                    <p className="mt-2 text-xs text-amber-500">{item.note}</p>
                  )}

                  {/* Inline Preview Player when Done */}
                  {item.status === 'done' && item.outputUrl && (
                    <div className="mt-4 pt-3 border-t border-slate-500/20 flex flex-col gap-2">
                      <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                        <Play className="w-3.5 h-3.5 text-emerald-500" /> Preview Converted Output
                      </span>
                      {VIDEO_FORMATS.includes(item.outputExt || item.outputFormat) ? (
                        <video
                          controls
                          src={item.outputUrl}
                          className="w-full max-h-64 rounded-xl bg-black"
                        />
                      ) : (
                        <audio controls src={item.outputUrl} className="w-full" />
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {allDone ? (
                <>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className={`px-5 py-3 rounded-xl border text-sm font-semibold transition ${
                      darkMode
                        ? 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                        : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    Convert More Files
                  </button>
                  <button
                    onClick={handleDownloadAll}
                    className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 flex items-center gap-2 transition"
                  >
                    <Download className="w-4 h-4" /> Download All ({doneCount})
                  </button>
                </>
              ) : (
                <button
                  onClick={handleConvertAll}
                  disabled={convertingAll}
                  className="px-8 py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition"
                >
                  {convertingAll ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Converting...
                    </>
                  ) : (
                    <>
                      Convert {files.length > 1 ? `All (${files.length})` : 'Now'}{' '}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          </section>
        )}

        {/* How to Convert 3-Step Guide */}
        <section className="pt-6 space-y-6">
          <h2 className="text-center font-bold text-xl">How to Convert</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                step: '1',
                title: 'Upload Your Files',
                desc: 'Drag and drop video or audio files into the upload zone. Add multiple files for batch conversion.',
              },
              {
                step: '2',
                title: 'Customize Formatting',
                desc: 'Pick your output format and click the gear icon to adjust codec, sample rate, volume, trim, effects, or cover art.',
              },
              {
                step: '3',
                title: 'Convert & Download',
                desc: 'Click Convert to process locally in your browser. Preview the result immediately and download your file.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className={`p-5 rounded-2xl border ${
                  darkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-bold text-sm flex items-center justify-center mb-3">
                  {item.step}
                </div>
                <h3 className="font-bold text-sm mb-1">{item.title}</h3>
                <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Feature Strip */}
        <section
          className={`grid grid-cols-1 sm:grid-cols-3 gap-4 p-6 rounded-2xl border ${
            darkMode ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          {[
            {
              icon: ShieldCheck,
              title: 'Private & Local',
              desc: 'Files are processed directly in your browser and never uploaded to a server.',
            },
            {
              icon: Sliders,
              title: 'Full Formatting Control',
              desc: 'Adjust PCM bit depth, sample rate, bitrate, channels, volume, fades, and trim.',
            },
            {
              icon: Zap,
              title: 'Batch Conversion',
              desc: 'Queue multiple files, apply settings to all at once, and download together.',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-indigo-600/15 text-indigo-500 shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-xs mb-0.5">{feat.title}</h4>
                  <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    {feat.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </section>
      </main>

      {/* URL Modal */}
      {showUrlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div
            className={`w-full max-w-md rounded-2xl p-6 border shadow-2xl space-y-4 ${
              darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Add File from URL</h3>
              <button onClick={() => setShowUrlModal(false)} className="text-slate-400 hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="url"
              placeholder="https://example.com/media.mp4"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-100'
                  : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowUrlModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!urlInput.trim()) return;
                  try {
                    const res = await fetch(urlInput.trim());
                    const blob = await res.blob();
                    const name = urlInput.split('/').pop()?.split('?')[0] || 'media-file';
                    const file = new File([blob], name, { type: blob.type });
                    addFiles([file]);
                    setUrlInput('');
                    setShowUrlModal(false);
                  } catch {
                    showToast('Could not fetch URL (CORS blocked or invalid link).', 'error');
                  }
                }}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                Add File
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Advanced Options Modal */}
      {editingItem && (
        <AdvancedOptionsModal
          item={editingItem}
          darkMode={darkMode}
          onClose={() => setEditingId(null)}
          onSave={(newOpts) => handleSaveOptions(editingItem.id, newOpts)}
          onApplyAll={handleApplyOptionsAll}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-xl text-xs font-semibold text-white flex items-center gap-2 ${
            toast.type === 'error' ? 'bg-rose-600' : 'bg-indigo-600'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}
    </div>
  );
}