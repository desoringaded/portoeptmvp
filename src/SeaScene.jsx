import React, { useEffect, useRef } from "react";
import { paintSea } from "./seaPainter.js";
import "./sea.css";

const paintings = ["gulf", "polis", "cavern"];
const assetNames = [...paintings, "vessel"];

export default function SeaScene({
  zone = 0,
  position = 50,
  minutes = 540,
  weather = "clear",
  moving = false,
  direction = 1,
  fishing = false,
  paused = false,
}) {
  const canvas = useRef(null);
  const latest = useRef(null);
  latest.current = {
    zone,
    position,
    minutes,
    weather,
    moving,
    direction,
    fishing,
    paused,
  };

  useEffect(() => {
    const el = canvas.current;
    const context = el.getContext("2d", { alpha: false });
    if (!context) return;
    const art = {};
    let width = 0;
    let height = 0;
    let ratio = 1;
    let frame = 0;
    let elapsed = 0;
    let prev = performance.now();
    let lastPaint = -1000;
    let dirty = true;
    let disposed = false;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const camera = {
      position: latest.current.position,
      zone: latest.current.zone,
    };
    for (const name of assetNames) {
      const img = new Image();
      img.onload = () => {
        if (!disposed) {
          art[name] = img;
          dirty = true;
        }
      };
      img.src = "./art/sea-" + name + ".webp";
    }
    function resize() {
      const box = el.getBoundingClientRect();
      width = box.width;
      height = box.height;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      el.width = Math.max(1, Math.round(width * ratio));
      el.height = Math.max(1, Math.round(height * ratio));
      dirty = true;
    }
    function draw(now) {
      const state = latest.current;
      const delta = Math.min((now - prev) / 1000, 0.08);
      prev = now;
      const shouldAnimate = !state.paused && !document.hidden;
      if (shouldAnimate) elapsed += delta * (reduceMotion.matches ? 0.18 : 1);
      if (
        camera.zone !== state.zone ||
        Math.abs(camera.position - state.position) > 38
      ) {
        camera.zone = state.zone;
        camera.position = state.position;
      } else if (shouldAnimate) {
        camera.position +=
          (state.position - camera.position) * (1 - Math.exp(-delta * 7));
      }
      if (
        width &&
        height &&
        (dirty || (shouldAnimate && now - lastPaint > 30))
      ) {
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        paintSea(context, {
          width,
          height,
          elapsed,
          camera: camera.position,
          state,
          art,
          landscape: paintings[state.zone] || paintings[0],
        });
        dirty = false;
        lastPaint = now;
      }
      frame = requestAnimationFrame(draw);
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    frame = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="voyage-picture" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
