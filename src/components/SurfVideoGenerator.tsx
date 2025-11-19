'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;
const VIDEO_DURATION_MS = 10000;
const FRAME_RATE = 60;

type GenerationState = 'idle' | 'generating' | 'finalizing' | 'ready' | 'error';

type SprayParticle = {
  phase: number;
  radius: number;
  distance: number;
  verticalJitter: number;
};

const mulberry32 = (seed: number) => {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const createParticles = (): SprayParticle[] => {
  const random = mulberry32(0x1f2b3c4d);
  return Array.from({ length: 65 }, () => ({
    phase: random() * Math.PI * 2,
    radius: 2 + random() * 2,
    distance: 25 + random() * 60,
    verticalJitter: random() * 30 - 12,
  }));
};

const easeInOutCubic = (t: number) => {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

const drawFrame = (
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  particles: SprayParticle[],
) => {
  const { width, height } = ctx.canvas;
  const progress = Math.min(elapsed / VIDEO_DURATION_MS, 1);
  const wavePhase = elapsed * 0.0025;
  const baseWaterLine = height * 0.4;
  const primaryAmplitude =
    height * 0.15 + Math.sin(progress * Math.PI * 1.5) * height * 0.05;

  ctx.clearRect(0, 0, width, height);

  const skyGradient = ctx.createLinearGradient(0, 0, 0, height);
  skyGradient.addColorStop(0, '#031926');
  skyGradient.addColorStop(0.35, '#0b3355');
  skyGradient.addColorStop(0.75, '#5ab9ea');
  skyGradient.addColorStop(1, '#bbecff');
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, width, height);

  const sunRadius = height * 0.12;
  const sunY = height * 0.18;
  const sunX = width * 0.8;
  const sunGradient = ctx.createRadialGradient(
    sunX,
    sunY,
    sunRadius * 0.2,
    sunX,
    sunY,
    sunRadius,
  );
  sunGradient.addColorStop(0, 'rgba(255,248,173,0.9)');
  sunGradient.addColorStop(1, 'rgba(255,200,120,0.1)');
  ctx.fillStyle = sunGradient;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 0.7;
  const cloudColor = 'rgba(255,255,255,0.75)';
  const cloudOffset = Math.sin(wavePhase * 0.2) * 40;
  ctx.fillStyle = cloudColor;
  ctx.beginPath();
  ctx.ellipse(width * 0.25 + cloudOffset, height * 0.15, 160, 55, 0, 0, Math.PI * 2);
  ctx.ellipse(width * 0.45 + cloudOffset * 0.6, height * 0.12, 120, 45, 0, 0, Math.PI * 2);
  ctx.ellipse(width * 0.55 + cloudOffset * 0.9, height * 0.18, 180, 65, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const oceanGradient = ctx.createLinearGradient(0, baseWaterLine, 0, height);
  oceanGradient.addColorStop(0, '#0b5773');
  oceanGradient.addColorStop(0.4, '#0c6f80');
  oceanGradient.addColorStop(1, '#073c4b');
  ctx.fillStyle = oceanGradient;
  ctx.fillRect(0, baseWaterLine, width, height - baseWaterLine);

  const waveColors = ['#0fa3b1', '#128fa0', '#0c4b5a'];
  waveColors.forEach((color, index) => {
    const layerAmplitude = primaryAmplitude * (1 - index * 0.2);
    const verticalShift = index * 18;
    ctx.beginPath();
    ctx.moveTo(0, baseWaterLine);

    for (let x = 0; x <= width; x += 6) {
      const waveY =
        baseWaterLine +
        Math.sin((x / width) * Math.PI * 4 + wavePhase * (1 + index * 0.1)) *
          layerAmplitude -
        verticalShift;
      ctx.lineTo(x, waveY);
    }

    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();

    ctx.fillStyle = color;
    ctx.globalAlpha = 0.9 - index * 0.2;
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  const barrelProgress = easeInOutCubic(Math.min(progress * 1.2, 1));
  const curlCenterX = width * (0.55 - barrelProgress * 0.1);
  const curlCenterY = baseWaterLine - primaryAmplitude * 0.5;
  const curlRadius = primaryAmplitude * 1.6;

  const curlGradient = ctx.createRadialGradient(
    curlCenterX,
    curlCenterY,
    curlRadius * 0.25,
    curlCenterX,
    curlCenterY,
    curlRadius,
  );
  curlGradient.addColorStop(0, 'rgba(255,255,255,0.7)');
  curlGradient.addColorStop(0.4, 'rgba(110,240,255,0.5)');
  curlGradient.addColorStop(1, 'rgba(13,102,122,0.05)');
  ctx.fillStyle = curlGradient;
  ctx.beginPath();
  ctx.ellipse(
    curlCenterX,
    curlCenterY,
    curlRadius * 1.1,
    curlRadius * 0.75,
    Math.PI * 0.05,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  const surferProgress = easeInOutCubic(Math.min(progress * 1.1, 1));
  const surferX = width * (0.2 + surferProgress * 0.6);
  const waveHeightAtSurfer =
    baseWaterLine +
    Math.sin((surferX / width) * Math.PI * 4 + wavePhase * 1.1) * primaryAmplitude -
    30;
  const surferY = waveHeightAtSurfer - 12;

  ctx.save();
  ctx.translate(surferX, surferY);
  ctx.rotate(-0.25 + Math.sin(progress * Math.PI * 2) * 0.08);

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.ellipse(0, 20, 70, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(26,95,122,0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-68, 24);
  ctx.bezierCurveTo(-30, 50, 30, 50, 68, 24);
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -25, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-4, -12, 8, 36);
  ctx.save();
  ctx.translate(0, -10);
  ctx.rotate(0.25);
  ctx.fillRect(0, 0, 8, 38);
  ctx.restore();

  ctx.save();
  ctx.translate(-4, 20);
  ctx.rotate(-0.6);
  ctx.fillRect(-8, 0, 8, 34);
  ctx.restore();

  ctx.save();
  ctx.translate(6, 18);
  ctx.rotate(0.3 + Math.sin(progress * Math.PI * 4) * 0.1);
  ctx.fillRect(0, 0, 8, 38);
  ctx.restore();

  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 12) {
    const y =
      baseWaterLine +
      Math.sin((x / width) * Math.PI * 4 + wavePhase * 1.25) * primaryAmplitude -
      10;
    ctx.lineTo(x, y);
  }
  ctx.stroke();

  particles.forEach((particle, index) => {
    const sprayPhase = (progress * 2 + particle.phase) % (Math.PI * 2);
    const particleRadius =
      particle.radius * (1 + Math.sin(wavePhase * 2 + index) * 0.15);
    const offsetX = Math.cos(sprayPhase) * particle.distance;
    const offsetY =
      Math.sin(sprayPhase) * particle.distance * 0.35 + particle.verticalJitter;

    ctx.beginPath();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.arc(surferX - 20 + offsetX, surferY + offsetY - 32, particleRadius, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(
    surferX + 30,
    surferY - 30,
    90 + Math.sin(progress * Math.PI) * 20,
    40,
    Math.PI * 0.2,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.rotate(-0.05);
  const trailCount = 7;
  for (let i = 0; i < trailCount; i += 1) {
    const trailProgress = (i + progress * trailCount) % trailCount;
    const alpha = 0.2 - trailProgress * 0.025;
    if (alpha <= 0) continue;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.ellipse(
      surferX - 40 - i * 20,
      surferY + 15 + Math.sin(wavePhase + i) * 8,
      50,
      18,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();

  ctx.globalAlpha = 0.8;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.font = '46px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(15,23,42,0.35)';
  ctx.shadowBlur = 12;
  ctx.fillText('Riding the Giant', width * 0.5, height * 0.12);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
};

export function SurfVideoGenerator() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recorderChunksRef = useRef<Blob[]>([]);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [state, setState] = useState<GenerationState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const particlesRef = useRef<SprayParticle[]>(createParticles());
  const urlRef = useRef<string | null>(null);

  const resetAnimation = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = undefined;
    }
  }, []);

  useEffect(() => {
    return () => {
      resetAnimation();
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    };
  }, [resetAnimation]);

  const renderFrame = useCallback(
    function renderFrameInner(timestamp: number, startTime: number) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const elapsed = timestamp - startTime;
      setElapsedMs(elapsed);
      drawFrame(ctx, elapsed, particlesRef.current);

      if (elapsed < VIDEO_DURATION_MS) {
        animationFrameRef.current = requestAnimationFrame((time) =>
          renderFrameInner(time, startTime),
        );
      } else {
        resetAnimation();
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      }
    },
    [resetAnimation],
  );

  const handleGenerate = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setError('Canvas is not ready.');
      setState('error');
      return;
    }

    if (state === 'generating' || state === 'finalizing') {
      return;
    }

    if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
      setError('This browser does not support video recording.');
      setState('error');
      return;
    }

    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setVideoUrl(null);
    setElapsedMs(0);
    setError(null);
    setState('generating');

    const stream = canvas.captureStream(FRAME_RATE);
    let recorder: MediaRecorder;

    try {
      recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9' });
    } catch {
      try {
        recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
      } catch {
        recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      }
    }

    recorderRef.current = recorder;
    recorderChunksRef.current = [];

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        recorderChunksRef.current.push(event.data);
      }
    };

    recorder.onerror = (event) => {
      console.error(event);
      setError('Recording failed. Please try again.');
      setState('error');
      resetAnimation();
    };

    recorder.onstop = () => {
      setState((prev) => (prev === 'error' ? prev : 'finalizing'));
      const blob = new Blob(recorderChunksRef.current, {
        type: recorder.mimeType || 'video/webm',
      });
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      setVideoUrl(url);
      setState('ready');
    };

    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawFrame(ctx, 0, particlesRef.current);
    }

    recorder.start();
    const startTime = performance.now();
    animationFrameRef.current = requestAnimationFrame((timestamp) =>
      renderFrame(timestamp, startTime),
    );
  }, [renderFrame, resetAnimation, state]);

  const elapsedSeconds = Math.min(Math.round(elapsedMs / 100) / 10, VIDEO_DURATION_MS / 1000);

  return (
    <section className="w-full max-w-5xl rounded-3xl border border-white/20 bg-white/90 p-8 shadow-xl backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/80 md:p-12">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-8 text-center">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.35em] text-sky-800/80 dark:text-sky-200/80">
            Surf Studio
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 md:text-4xl">
            Craft a cinematic ride on a colossal wave
          </h1>
          <p className="mt-4 text-balance text-base leading-relaxed text-slate-600 dark:text-slate-300 md:text-lg">
            Generate an ocean scene, capture the animation to video, and download your custom ride.
            The sequence paints a surfer carving through a towering barrel with glistening spray.
          </p>
        </div>

        <div className="flex w-full flex-col items-center gap-6 md:flex-row md:items-stretch">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="w-full flex-1 overflow-hidden rounded-2xl border border-slate-200 shadow-lg transition-transform duration-500 hover:scale-[1.01] dark:border-slate-700"
          />
          <div className="flex w-full max-w-sm flex-col justify-between gap-6 rounded-2xl border border-slate-200/80 bg-white/70 p-6 text-left shadow-lg dark:border-slate-700/80 dark:bg-slate-900/80">
            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Take the drop</h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Press the button to render a fresh take. We record directly from the canvas at {FRAME_RATE} fps for about{' '}
                {VIDEO_DURATION_MS / 1000} seconds to craft the full ride.
              </p>
            </div>
            <div className="space-y-6">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={state === 'generating' || state === 'finalizing'}
                className="inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-sky-500/30 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {state === 'generating' || state === 'finalizing' ? 'Rendering...' : 'Generate the wave'}
              </button>
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-sm text-slate-600 shadow-inner dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                <p className="font-medium text-slate-800 dark:text-slate-100">
                  Status:{' '}
                  <span className="font-semibold">
                    {state === 'idle' && 'Awaiting launch'}
                    {state === 'generating' && `Capturing • ${elapsedSeconds.toFixed(1)}s`}
                    {state === 'finalizing' && 'Finalizing video'}
                    {state === 'ready' && 'Wave captured'}
                    {state === 'error' && 'Something splashed'}
                  </span>
                </p>
                {error ? (
                  <p className="mt-2 text-xs text-rose-500 dark:text-rose-300">{error}</p>
                ) : (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-300">
                    Tip: regenerate for a fresh crest or download once ready.
                  </p>
                )}
              </div>
              {videoUrl && (
                <div className="space-y-4">
                  <video
                    src={videoUrl}
                    controls
                    className="w-full rounded-xl border border-slate-200 shadow dark:border-slate-700"
                  />
                  <a
                    href={videoUrl}
                    download="surfer-big-wave.webm"
                    className="inline-flex w-full items-center justify-center rounded-full border border-slate-300 px-6 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Download video
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
