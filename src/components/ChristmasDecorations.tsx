import type { CSSProperties } from "react";

const snowflakes = Array.from({ length: 28 }, (_, index) => ({
  id: index,
  left: `${(index * 37) % 100}%`,
  delay: `${-((index * 0.73) % 12)}s`,
  duration: `${9 + ((index * 5) % 8)}s`,
  size: `${9 + ((index * 3) % 8)}px`,
  drift: `${index % 2 === 0 ? 18 : -18}px`,
}));

const lights = Array.from({ length: 26 }, (_, index) => ({
  id: index,
  left: `${(index / 25) * 100}%`,
  color: ["#ef4444", "#facc15", "#22c55e", "#60a5fa"][index % 4],
  delay: `${-(index % 5) * 0.32}s`,
}));

const ChristmasDecorations = () => (
  <div className="christmas-decorations" aria-hidden="true">
    <div className="christmas-snowfall">
      {snowflakes.map((flake) => (
        <span
          key={flake.id}
          className="christmas-snowflake"
          style={{
            left: flake.left,
            animationDelay: flake.delay,
            animationDuration: flake.duration,
            fontSize: flake.size,
            "--snow-drift": flake.drift,
          } as CSSProperties}
        >
          *
        </span>
      ))}
    </div>

    <div className="christmas-light-string">
      {lights.map((light) => (
        <span
          key={light.id}
          className="christmas-light"
          style={{
            left: light.left,
            backgroundColor: light.color,
            animationDelay: light.delay,
            "--light-color": light.color,
          } as CSSProperties}
        />
      ))}
    </div>

    <div className="christmas-corner christmas-corner-left">
      <span className="christmas-pine-cluster" />
      <span className="christmas-bow christmas-bow-red" />
      <span className="christmas-ornament christmas-ornament-gold" />
    </div>
    <div className="christmas-corner christmas-corner-right">
      <span className="christmas-pine-cluster" />
      <span className="christmas-bow christmas-bow-red" />
      <span className="christmas-ornament christmas-ornament-gold" />
    </div>
  </div>
);

export default ChristmasDecorations;
