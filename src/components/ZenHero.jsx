import { useEffect, useRef } from "react";
import "@fontsource-variable/manrope";
import { ArrowUpRight } from "lucide-react";
import { createMetal } from "@/components/ui/zen-metal";
import { createEarth } from "@/components/ui/earth";
// Sample photos for now. To use real ones, replace these four files (square images look best).
import tile1 from "@/assets/hero-tiles/tile-1.jpg";
import tile2 from "@/assets/hero-tiles/tile-2.jpg";
import tile3 from "@/assets/hero-tiles/tile-3.jpg";
import tile4 from "@/assets/hero-tiles/tile-4.jpg";

const PHOTOS = [tile1, tile2, tile3, tile4];

/**
 * HULT: each photo tile takes the shape of its letter (outside the shape is see-through),
 * outlined with a wavy liquid-chrome border.
 */
const LETTERS = [
  {
    label: "H",
    shape:
      "M8 0 H36 V31 Q36 38 43 38 H57 Q64 38 64 31 V0 H92 Q100 0 100 8 V92 Q100 100 92 100 H64 V69 Q64 62 57 62 H43 Q36 62 36 69 V100 H8 Q0 100 0 92 V8 Q0 0 8 0 Z",
  },
  {
    label: "U",
    shape: "M8 0 H33 V54 Q33 70 49 70 H51 Q67 70 67 54 V0 H92 Q100 0 100 8 V92 Q100 100 92 100 H8 Q0 100 0 92 V8 Q0 0 8 0 Z",
  },
  { label: "L", shape: "M8 0 H40 V56 Q40 64 48 64 H92 Q100 64 100 72 V92 Q100 100 92 100 H8 Q0 100 0 92 V8 Q0 0 8 0 Z" },
  {
    label: "T",
    shape: "M8 0 H92 Q100 0 100 8 V28 Q100 36 92 36 H71 Q64 36 64 43 V92 Q64 100 56 100 H44 Q36 100 36 92 V43 Q36 36 29 36 H8 Q0 36 0 28 V8 Q0 0 8 0 Z",
  },
];

/** A mask that keeps only the letter shape. */
const maskFor = (shape) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><path fill='white' d='${shape}'/></svg>`,
  )}")`;

/** The liquid-chrome outline: a rolling chrome gradient, a slow wobble, and a moving highlight. */
function ChromeBorder({ shape, id }) {
  return (
    <svg className="zen-chrome" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="100">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".14" stopColor="#9aa2b6" />
          <stop offset=".28" stopColor="#f3f6fc" />
          <stop offset=".42" stopColor="#cfe4ff" />
          <stop offset=".52" stopColor="#262a35" />
          <stop offset=".64" stopColor="#e7ebf4" />
          <stop offset=".78" stopColor="#7c8399" />
          <stop offset=".9" stopColor="#ffffff" />
          <stop offset="1" stopColor="#a9b1c4" />
          <animateTransform
            attributeName="gradientTransform"
            type="rotate"
            from="0 50 50"
            to="360 50 50"
            dur="7s"
            repeatCount="indefinite"
          />
        </linearGradient>
        <filter id={`${id}-f`} x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" result="noise">
            <animate attributeName="baseFrequency" values="0.03;0.05;0.03" dur="9s" repeatCount="indefinite" />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.4" xChannelSelector="R" yChannelSelector="G" result="wavy" />
          <feGaussianBlur in="wavy" stdDeviation=".45" result="soft" />
          <feSpecularLighting in="soft" surfaceScale="2.4" specularConstant="1.1" specularExponent="22" lightingColor="#ffffff" result="spec">
            <fePointLight x="-20" y="-30" z="60">
              <animate attributeName="x" values="-20;120;-20" dur="8s" repeatCount="indefinite" />
            </fePointLight>
          </feSpecularLighting>
          <feComposite in="spec" in2="wavy" operator="in" result="shine" />
          <feComposite in="wavy" in2="shine" operator="arithmetic" k1="0" k2="1" k3=".85" k4="0" />
        </filter>
      </defs>
      <path d={shape} fill="none" stroke={`url(#${id}-g)`} strokeWidth="2.6" strokeLinejoin="round" filter={`url(#${id}-f)`} />
    </svg>
  );
}

export default function ZenHero() {
  const canvas = useRef(null);
  const earthCanvas = useRef(null);

  useEffect(() => {
    const el = canvas.current;
    const layers = [];
    try {
      layers.push(createMetal(el));
    } catch {
      /* no WebGL: the dark background still shows */
    }
    try {
      layers.push(createEarth(earthCanvas.current));
    } catch {
      /* the hero works without the globe */
    }
    if (!layers.length) return;
    layers.forEach((l) => l.resize());
    const ro = new ResizeObserver(() => layers.forEach((l) => l.resize()));
    ro.observe(el);
    let frame = 0,
      visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(draw);
    });
    io.observe(el);
    function draw() {
      frame = 0;
      if (!visible) return;
      layers.forEach((l) => l.render());
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      layers.forEach((l) => l.dispose());
    };
  }, []);

  return (
    <section className="zen-hero" aria-labelledby="zen-title">
      <canvas ref={canvas} className="zen-metal" aria-hidden="true" />
      <canvas ref={earthCanvas} className="zen-earth" aria-hidden="true" />
      <div className="zen-inner">
        <div className="zen-tiles" aria-hidden="true">
          {LETTERS.map((l, i) => (
            <div key={l.label} className="zen-letter" style={{ "--i": i }}>
              <div className={`zen-tile zen-tile-${i + 1}`} style={{ WebkitMaskImage: maskFor(l.shape), maskImage: maskFor(l.shape) }}>
                <img className="zen-photo" src={PHOTOS[i]} alt="" draggable="false" />
                <div className="zen-tint" />
              </div>
              <ChromeBorder shape={l.shape} id={`hult-${l.label}`} />
            </div>
          ))}
        </div>
        <h1 id="zen-title" className="zen-title">
          {["Ideas", "built", "to", "change", "the", "world"].map((w, i) => (
            <span key={w} className="zen-word" style={{ "--i": i }}>
              <span className={i === 0 ? "zen-accent" : undefined}>
                {w}
                {i === 5 && <em>.</em>}
              </span>
            </span>
          ))}
        </h1>
        <p className="zen-sub">
          One million to change the world. Hult Prize at Bennett University helps students build startups that solve
          real problems.
        </p>
        <a className="zen-cta" href="https://www.hultprize.org/register">
          Register your team <ArrowUpRight size={18} strokeWidth={2.2} />
        </a>
        <ul className="zen-side" aria-hidden="true">
          <li>Pitch</li>
          <li>Build</li>
          <li>Scale</li>
        </ul>
      </div>
    </section>
  );
}
