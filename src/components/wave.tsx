import { useEffect, useRef } from "react";

const quietest = -60;
const loudest = -15;

// Speech level from 0 (quiet) to 1 (loud).
function levelOf(samples: Float32Array) {
  let power = 0;
  for (const sample of samples) power += sample * sample;
  const decibels = 10 * Math.log10(power / samples.length || 1e-9);
  const level = (decibels - quietest) / (loudest - quietest);
  return Math.min(1, Math.max(0, level));
}

/** The app's sound wave. With a stream, it moves with the microphone. */
export function Wave({ stream }: { stream?: MediaStream }) {
  const wave = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!stream) return;
    const element = wave.current;
    const context = new AudioContext();
    const analyser = new AnalyserNode(context, { fftSize: 1024 });
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let frame = requestAnimationFrame(function draw() {
      analyser.getFloatTimeDomainData(samples);
      element?.style.setProperty("--level", levelOf(samples).toFixed(2));
      frame = requestAnimationFrame(draw);
    });
    return () => {
      cancelAnimationFrame(frame);
      element?.style.removeProperty("--level");
      void context.close();
    };
  }, [stream]);

  return (
    <div
      ref={wave}
      className={stream ? "loading-wave is-live" : "loading-wave"}
      aria-hidden="true"
    >
      <i />
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}
