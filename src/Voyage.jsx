import React, { useState } from "react";
import {
  Compass,
  Sailboat,
  ChevronLeft,
  ChevronRight,
  Navigation,
  Check,
  ArrowDownToLine,
} from "lucide-react";
import SeaScene from "./SeaScene.jsx";
import { ZONES, FISH, art, weatherAt } from "./data.js";
import { needle, windowSize, autoplace } from "./engine.js";
import { IconFor, Key, Modal } from "./ui.jsx";
export function Prepare({ g, onClose, onGo }) {
  const [zone, setZone] = useState(0);
  return (
    <Modal
      title="Сборы в море"
      eyebrow="У причала"
      onClose={onClose}
      className="depart-panel"
    >
      <div className="panel-body">
        <div className="kicker">Курс лодки</div>
        <div className="routes">
          {ZONES.slice(0, g.chart ? 2 : 1).map((z, i) => (
            <button
              key={z.name}
              className={"route " + (i === zone ? "selected" : "")}
              onClick={() => setZone(i)}
            >
              <Compass />
              <span>
                <b>{z.name}</b>
                <small>{z.desc}</small>
              </span>
              {i === zone && <Check />}
            </button>
          ))}
        </div>
        <div className="ledger">
          <span>Лодка</span>
          <b>Одномачтовая лодья</b>
        </div>
        <div className="ledger">
          <span>Снасть</span>
          <b>{g.rod ? "Тростниковая удочка" : "Простая удочка"}</b>
        </div>
        <p className="muted small">
          Подходите к буям, чтобы перейти в соседнюю акваторию. Левый буй в
          бухте ведёт домой.
        </p>
        <button className="sail-button" onClick={() => onGo(zone)}>
          <Sailboat />
          Отплыть
          <ChevronRight className="chev" />
        </button>
      </div>
    </Modal>
  );
}
export function Water({
  g,
  paused,
  moving,
  direction,
  onMove,
  onStop,
  onCast,
  onTravel,
  onPack,
  send,
}) {
  const f = g.fish,
    zone = ZONES[g.zone],
    weather = weatherAt(g.elapsed, g.zone);
  const left = g.position <= 15,
    right = g.position >= 85 && g.zone < 2,
    available = left || right;
  return (
    <section className="water stage-inner">
      <SeaScene
        zone={g.zone}
        position={g.position}
        minutes={g.minutes}
        weather={weather}
        moving={moving}
        direction={direction}
        fishing={!!f}
        paused={paused}
      />
      <div className="sea-fade" />
      <div className="sea-location">
        <div className="kicker">
          <Compass />
          Эгейское море
        </div>
        <h1>{zone.name}</h1>
        <div
          className="route-progress"
          aria-label={"Акватория " + (g.zone + 1) + " из 3"}
        >
          {ZONES.map((z, i) => (
            <i key={z.name} className={i === g.zone ? "current" : ""} />
          ))}
        </div>
      </div>
      {f ? (
        <Fishing g={g} f={f} send={send} onPack={onPack} onCast={onCast} />
      ) : (
        <div className="sea-controls">
          <div className="helm">
            <div className="kicker">Держать курс</div>
            <div>
              {[-1, 1].map((s) => (
                <button
                  key={s}
                  className="helm-btn"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onMove(s);
                  }}
                  onPointerUp={onStop}
                  onPointerCancel={onStop}
                  onLostPointerCapture={onStop}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onMove(s);
                    }
                  }}
                  onKeyUp={(e) => {
                    if (e.key === "Enter" || e.key === " ") onStop();
                  }}
                  aria-label={s < 0 ? "Плыть влево" : "Плыть вправо"}
                >
                  {s < 0 ? <ChevronLeft /> : <ChevronRight />}
                  <Key>{s < 0 ? "A" : "D"}</Key>
                </button>
              ))}
            </div>
          </div>
          <div className="sea-actions">
            {available && (
              <button
                className="line-btn buoy-action"
                onClick={() => onTravel(left ? -1 : 1)}
              >
                <Navigation />
                {left
                  ? g.zone === 0
                    ? "Пришвартоваться"
                    : ZONES[g.zone - 1].name
                  : ZONES[g.zone + 1].name}
                <Key>E</Key>
              </button>
            )}
            <button className="sail-button" onClick={onCast}>
              <IconFor type="hook" />
              <span>Забросить удочку</span>
              <Key>Space</Key>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
function Fishing({ f, g, send, onPack, onCast }) {
  const fish = FISH[f.type],
    canFit = f.stage === "landed" && !!autoplace(g, f.type);
  return (
    <section className={"fishing-box " + f.stage} aria-label="Рыбалка">
      <div className="kicker">
        <IconFor type="hook" />
        Рыбалка
      </div>
      {f.stage === "waiting" ? (
        <>
          <h2>Поплавок на воде</h2>
          <p>Дождитесь поклёвки…</p>
          <button
            className="text-btn"
            onClick={() => send({ type: "release" })}
          >
            Смотать леску
          </button>
        </>
      ) : f.stage === "bite" ? (
        <>
          <h2>Клюёт!</h2>
          <p>Подсекайте, когда бегунок окажется в золотой зоне.</p>
          <div className="fish-meter">
            <i
              style={{
                left: (f.target - windowSize(g) / 2) * 100 + "%",
                width: windowSize(g) * 100 + "%",
              }}
            />
            <b style={{ left: needle(f.t) * 100 + "%" }} />
          </div>
          <button className="primary" onClick={() => send({ type: "strike" })}>
            Подсечь <Key>Space</Key>
          </button>
        </>
      ) : f.stage === "miss" ? (
        <>
          <h2>Рыба сорвалась</h2>
          <p>Попробуйте дождаться середины золотой зоны.</p>
          <div className="btn-row">
            <button
              className="line-btn"
              onClick={() => send({ type: "release" })}
            >
              К штурвалу
            </button>
            <button className="primary" onClick={onCast}>
              Забросить снова
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="caught">
            <img src={art("fish-" + f.type)} alt="" />
            <div>
              <span className="kicker">Улов на крючке</span>
              <h2>{fish.name}</h2>
              <i>{fish.latin}</i>
            </div>
          </div>
          <p>
            {fish.cells.length} яч. в трюме · {fish.price} драхм
          </p>
          {!canFit && (
            <p className="warning">
              Трюм полон. Переложите улов или отпустите рыбу.
            </p>
          )}
          <div className="btn-row">
            <button
              className="primary"
              disabled={!canFit}
              onClick={() => send({ type: "stash", auto: true, rotation: 0 })}
            >
              <ArrowDownToLine />В трюм
            </button>
            <button className="line-btn" onClick={onPack}>
              Разместить вручную
            </button>
          </div>
          <button
            className="text-btn"
            onClick={() => send({ type: "release" })}
          >
            Отпустить рыбу
          </button>
        </>
      )}
    </section>
  );
}
