import React, { useState } from "react";
import {
  Eye,
  EyeOff,
  Compass,
  Sailboat,
  ChevronRight,
  MoveHorizontal,
} from "lucide-react";
import buildings from "./harbor-map.json";
import { NPC, art } from "./data.js";
import { IconFor } from "./ui.jsx";

export default function Harbor({ onVisit, onDepart, g, highlight }) {
  const [hover, setHover] = useState(null),
    [labels, setLabels] = useState(true);
  const show = (id) => {
    setHover(id);
  };
  return (
    <section className="harbor stage-inner" aria-label="Панорама причала">
      <div className="map-scroll">
        <div className="map-board">
          <img
            className="harbor-art"
            src={art("harbor")}
            alt="Семь зданий античного порта на скалистом берегу в свете заката"
            draggable="false"
          />
          <svg
            className="map-outlines"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {buildings.map((b) => (
              <polygon
                key={b.id}
                points={b.points}
                className={hover === b.id || highlight === b.id ? "lit" : ""}
                onPointerEnter={() => show(b.id)}
                onPointerLeave={() => show(null)}
                onClick={() => onVisit(b.id)}
              />
            ))}
          </svg>
          {buildings.map((b) => (
            <button
              key={b.id}
              style={{ left: b.label[0] + "%", top: b.label[1] + "%" }}
              className={
                "map-pin " +
                (hover === b.id || highlight === b.id ? "hot " : "") +
                (!labels ? "concealed" : "")
              }
              onFocus={() => show(b.id)}
              onBlur={() => show(null)}
              onPointerEnter={() => show(b.id)}
              onPointerLeave={() => show(null)}
              onClick={() => onVisit(b.id)}
              aria-label={NPC[b.id].place + " — " + NPC[b.id].name}
            >
              <span className="pin-diamond">
                <IconFor type={NPC[b.id].icon} />
              </span>
              <span className="pin-name">{NPC[b.id].place}</span>
              {b.id === "melant" && g.order !== "done" && (
                <i
                  className="order-dot"
                  title={
                    g.order === "active" ? "Активный заказ" : "Новый заказ"
                  }
                >
                  !
                </i>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="pan-hint">
        <MoveHorizontal />
        Проведите по причалу
      </div>
      <div className="scene-tools">
        <button
          className={"map-toggle " + (!labels ? "off" : "")}
          onClick={() => setLabels(!labels)}
          aria-pressed={labels}
          aria-label={labels ? "Скрыть метки" : "Показать метки"}
        >
          {labels ? <Eye /> : <EyeOff />}
          <span>Метки</span>
        </button>
      </div>
      <div className="scene-vignette" />
      <div className="scene-bottom">
        <div className="location-heading">
          <div className="kicker ornate">
            <Compass />
            Эгейское море
            <span />
          </div>
          <h1>Старый причал</h1>
          <p>Выберите здание, чтобы встретиться с его хозяином.</p>
        </div>
        <button className="sail-button" onClick={onDepart}>
          <Sailboat />
          <span>Выйти в море</span>
          <ChevronRight className="chev" />
        </button>
      </div>
    </section>
  );
}
