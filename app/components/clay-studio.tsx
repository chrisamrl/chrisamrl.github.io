"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { FiArrowLeft, FiArrowRight, FiRotateCcw, FiTrash2 } from "react-icons/fi";
import {
  applyGlaze, drawVessel, fireVessel, forms, glazes, newPiece, scales, sculpt,
  type Material, type Piece, type Stroke,
} from "./ceramics";
import { TeaStudio } from "./tea-studio";

type Stage = Material | "sample" | "bisque-fire" | "pour" | "glaze-fire" | "compare";
const finishes = Object.keys(glazes) as (keyof typeof glazes)[];
const shapes = Object.keys(forms) as (keyof typeof forms)[];
const paints = { Iron: "#a03619", Ink: "#17213f", Cream: "#fff3d1", Moss: "#24664b", Ochre: "#e6a537" };
type Gesture = { id: number; x: number; y: number; piece: Piece; stroke?: Stroke };
const descriptions = {
  sample: "Raw clay vase. Drag left or right to sculpt it.",
  clay: "Drag left or right on the clay to shape it.",
  "bisque-fire": "First firing in the kiln",
  bisque: "Bisque-fired clay, ready to glaze",
  pour: "Applying glaze",
  coated: "Draw on the pot with your finger, mouse or pen before firing.",
  "glaze-fire": "Glaze firing in the kiln",
  compare: "Before firing: matte, dry glaze",
  fired: "After firing: glossy glaze on a slightly smaller piece",
};

export function ClayStudio() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<Stage>("sample");
  const [finish, setFinish] = useState<keyof typeof glazes>("Cobalt");
  const [piece, setPiece] = useState(() => newPiece());
  const [paint, setPaint] = useState(paints.Iron);
  const [erasing, setErasing] = useState(false);
  const [width, setWidth] = useState(6);
  const gesture = useRef<Gesture | null>(null);
  const [status, setStatus] = useState("");
  const [brew, setBrew] = useState(false);
  const shaping = stage === "clay" || stage === "sample";
  const tool = stage === "coated" ? "paint" : shaping ? "sculpt" : null;

  useEffect(() => {
    if (brew) return;
    const surface = canvas.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const glaze = glazes[finish];
    if (stage === "bisque-fire" || stage === "glaze-fire") {
      const bisque = stage === "bisque-fire";
      const done = () => setStage(bisque ? "bisque" : "fired");
      if (reduced) return done();
      return fireVessel(surface, piece, glaze, bisque, (degrees, cooling) => {
        setStatus(`${cooling ? "Cooling" : "Firing"} · ${degrees}°C`);
      }, done);
    }
    if (stage === "pour") {
      if (reduced) return setStage("coated");
      return applyGlaze(surface, piece, glaze, () => setStage("coated"));
    }
    const material = stage === "sample" ? "clay" : stage === "compare" ? "coated" : stage;
    const frame = requestAnimationFrame(() => drawVessel(surface, piece, glaze, material));
    return () => cancelAnimationFrame(frame);
  }, [finish, piece, brew, stage]);

  function edit(event: PointerEvent<HTMLCanvasElement>) {
    const start = event.type === "pointerdown";
    if (!tool || !event.isPrimary || (start ? event.button !== 0 : event.pointerId !== gesture.current?.id)) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const scale = tool === "paint" ? scales.coated : scales.clay;
    const x = ((event.clientX - bounds.left) * 410 / bounds.width - 205) / scale;
    const y = ((event.clientY - bounds.top) * 370 / bounds.height - 177) / scale;
    if (start) {
      event.currentTarget.setPointerCapture(event.pointerId);
      const drag: Gesture = { id: event.pointerId, x, y, piece };
      if (tool === "paint") {
        const path = new Path2D();
        path.moveTo(x, y);
        path.lineTo(x + .01, y);
        drag.stroke = { path, color: erasing ? "" : paint, width };
      }
      gesture.current = drag;
    }
    const drag = gesture.current!;
    if (drag.stroke) {
      drag.stroke.path.lineTo(x, y);
      setPiece({ ...drag.piece, strokes: [...drag.piece.strokes, drag.stroke] });
    } else if (!start && (stage === "clay" || Math.abs(x - drag.x) > 3)) {
      setStage("clay");
      setPiece(sculpt(drag.piece, drag.y, (x - drag.x) * (drag.x < 0 ? -1 : 1)));
    }
  }

  if (brew) return <TeaStudio finish={finish} onBack={() => setBrew(false)} />;

  const teaButton = (
    <button onClick={() => setBrew(true)}>
      Make matcha <FiArrowRight />
    </button>
  );

  function controls() {
    if (stage === "sample") return (
      <div className="studio-row">
        <button onClick={() => setStage("clay")}>Start with clay</button>
        <button onClick={() => setStage("coated")}>Paint</button>
        {teaButton}
      </div>
    );
    if (stage === "clay") return (
      <>
        <div className="studio-row" role="group" aria-label="Starting shape">
          {shapes.map(form => (
            <button key={form} aria-pressed={piece.form === form} onClick={() => setPiece(newPiece(form))}>
              {form}
            </button>
          ))}
        </div>
        <div className="studio-row">
          <span>Drag to sculpt</span>
          <button onClick={() => setStage("bisque-fire")}>Bisque fire <FiArrowRight /></button>
        </div>
      </>
    );
    if (stage === "bisque-fire" || stage === "glaze-fire") return (
      <>
        <div className="studio-row">
          <span>{stage === "bisque-fire" ? "Bisque" : "Glaze"} · time-lapse</span>
          <button onClick={() => setStage(stage === "bisque-fire" ? "bisque" : "fired")}>Skip</button>
        </div>
        <div className="studio-row">{status}</div>
      </>
    );
    if (stage === "coated") return (
      <>
        <div className="studio-row">
          <span>Draw on the pot</span>
          <div role="group" aria-label="Paint color" className="glazes">
            {Object.entries(paints).map(([name, color]) => (
              <button key={name} title={name} aria-label={`${name} paint`} aria-pressed={!erasing && paint === color}
                style={{ backgroundColor: color }} onClick={() => { setPaint(color); setErasing(false); }} />
            ))}
          </div>
        </div>
        <div className="studio-row paint-tools">
          <input type="range" aria-label="Brush size" min="1" max="20" value={width}
            onChange={event => setWidth(event.currentTarget.valueAsNumber)} />
          <button aria-pressed={erasing} onClick={() => setErasing(!erasing)}>Eraser</button>
          <button disabled={!piece.strokes.length} onClick={() => setPiece({ ...piece, strokes: piece.strokes.slice(0, -1) })}>
            Undo
          </button>
          <button disabled={!piece.strokes.length} aria-label="Clear drawing" title="Clear drawing"
            onClick={() => { setPiece({ ...piece, strokes: [] }); setErasing(false); }}><FiTrash2 /></button>
        </div>
        <div className="studio-row">
          <button onClick={() => setStage("bisque")}><FiArrowLeft /> {finish} glaze</button>
          <button onClick={() => setStage("glaze-fire")}>Fire glaze <FiArrowRight /></button>
        </div>
      </>
    );
    if (stage === "bisque" || stage === "pour") return (
      <>
        <div className="studio-row">
          <span>{stage === "bisque" ? "Choose glaze" : `${finish} · unfired`}</span>
          <div role="group" aria-label="Glaze" className="glazes">
            {finishes.map((name) => (
              <button
                key={name}
                title={`${name} glaze`}
                aria-label={`${name} glaze`}
                aria-pressed={stage !== "bisque" && name === finish}
                style={{ backgroundColor: glazes[name].base }}
                onClick={() => { setFinish(name); setStage("pour"); }}
              />
            ))}
          </div>
        </div>
        <div className="studio-row">
          <button onClick={() => setStage("clay")}><FiArrowLeft /> Reshape</button>
          <span>{stage === "pour" ? "Glazing…" : "Then paint"}</span>
        </div>
      </>
    );
    return (
      <>
        <div className="studio-row">
          <span>{finish} glaze</span>
          <div role="group" aria-label="Compare firing">
            <button aria-pressed={stage === "compare"} onClick={() => setStage("compare")}>Before</button>
            <button aria-pressed={stage === "fired"} onClick={() => setStage("fired")}>After</button>
          </div>
        </div>
        <div className="studio-row">
          <button onClick={() => { setPiece(newPiece()); setErasing(false); setStage("clay"); }}>
            <FiRotateCcw /> New piece
          </button>
          <button onClick={() => setStage("coated")}>Edit</button>
          {teaButton}
        </div>
      </>
    );
  }

  return (
    <figure className="studio">
      <canvas
        ref={canvas}
        width="820"
        height="740"
        data-tool={tool}
        onPointerDown={edit}
        onPointerMove={edit}
        onLostPointerCapture={() => { gesture.current = null; }}
        role="img"
        aria-labelledby="studio-description"
      />
      {controls()}
      <figcaption id="studio-description" className="sr-only" aria-live="polite">
        {descriptions[stage]}
      </figcaption>
    </figure>
  );
}
