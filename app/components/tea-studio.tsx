"use client";

import { useEffect, useRef, useState } from "react";
import { FiArrowLeft, FiRotateCcw } from "react-icons/fi";
import type { glazes } from "./ceramics";
import { loadTeaImages, whiskMatcha, type TeaImages } from "./matcha";
import { pourLatte } from "./oat-latte";
import { prepareTea } from "./tea-prep";

const labels = {
  scoop: "1 tsp matcha",
  water: "Pouring hot water",
  whisk: "Whisk matcha",
  ice: "Adding ice",
  milk: "Pouring oat milk",
  matcha: "Pouring matcha",
  done: "Iced oat matcha latte",
};
type Step = keyof typeof labels;

export function TeaStudio({ finish, onBack }: { finish: keyof typeof glazes; onBack: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [images, setImages] = useState<TeaImages>();
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState<Step>("scoop");
  const [progress, setProgress] = useState(0);
  const preparing = step === "scoop" || step === "water";
  const whisking = step === "whisk";

  useEffect(() => {
    let cancelled = false;
    loadTeaImages().then(data => {
      if (!cancelled) setImages(data);
    }).catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!images) return;
    const surface = canvas.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (preparing) {
      return prepareTea(surface, finish, images, reduced, setStep);
    }
    if (whisking) {
      surface.focus({ preventScroll: true });
      return whiskMatcha(surface, finish, images, reduced, percent => {
        if (percent === 100) setStep("ice");
        else setProgress(percent);
      });
    }
    return pourLatte(surface, images, reduced, setStep);
  }, [images, preparing, whisking, finish]);

  function controls() {
    if (failed) return <span role="alert">Couldn’t load the tea scene.</span>;
    if (!images) return <span>Getting ready…</span>;
    if (whisking) return (
      <><span>Drag to whisk<span className="key-hint"> or press Space</span></span><span>{progress}%</span></>
    );
    return (
      <>
        <span>{labels[step]}</span>
        {preparing && <button onClick={() => setStep("whisk")}>Skip to whisk</button>}
      </>
    );
  }

  return (
    <figure className="studio">
      <canvas
        ref={canvas}
        width="820"
        height="740"
        role={whisking ? "button" : "img"}
        tabIndex={whisking ? 0 : undefined}
        aria-describedby={whisking ? "tea-controls" : undefined}
        aria-labelledby="tea-description"
      />
      <div className="studio-row" id="tea-controls">{controls()}</div>
      <div className="studio-row">
        <button onClick={onBack}><FiArrowLeft /> Pottery</button>
        {!preparing && (
          <button onClick={() => { setProgress(0); setStep("scoop"); }}>
            <FiRotateCcw /> Start over
          </button>
        )}
      </div>
      <figcaption id="tea-description" className="sr-only" aria-live="polite">
        {labels[step]}
      </figcaption>
    </figure>
  );
}
