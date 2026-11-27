import React, { useEffect, useState } from "react";
import { Archive, RotateCw, LayoutGrid } from "lucide-react";
import { COLS, occupied, shape, fits, STACK } from "./engine.js";
import { FISH, art } from "./data.js";
import { Key, Modal } from "./ui.jsx";
export default function Inventory({ g, send, onClose, landing = false }) {
  const pending = landing && g.fish?.stage === "landed" ? g.fish.type : null;
  const [selected, select] = useState(pending ? "catch" : null),
    [rotation, rotate] = useState(0),
    [hover, setHover] = useState(null),
    [hint, setHint] = useState("");
  const item = g.items.find((s) => s.id === selected),
    type = selected === "catch" ? pending : item?.type,
    fish = FISH[type];
  function selectItem(s) {
    select(s.id);
    rotate(s.rotation);
    setHint("");
  }
  function turn() {
    if (type) {
      rotate((r) => (r + 1) % 4);
      setHint("");
    }
  }
  useEffect(() => {
    const fn = (e) => {
      if (e.code === "KeyR") {
        e.preventDefault();
        turn();
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [type]);
  function doPlace(x, y, dragId = null) {
    const from = dragId ?? selected;
    const src = g.items.find((s) => s.id === from);
    const ft = from === "catch" ? pending : src?.type;
    if (!ft) {
      const hit = itemAt(x, y);
      if (hit) selectItem(hit);
      return;
    }
    const rot = from === selected ? rotation : src?.rotation || 0;
    const target = itemAt(x, y);
    const merging =
      target && target.id !== from && target.type === ft && target.qty < STACK;
    if (!merging && !fits(g, ft, x, y, rot, src?.id)) {
      if (dragId === null && target && target.id !== from && from !== "catch") {
        selectItem(target);
        return;
      }
      setHint("Здесь мало места. Поверните рыбу или выберите другую ячейку.");
      return;
    }
    send(
      from === "catch"
        ? { type: "stash", x, y, rotation: rot }
        : { type: "relocate", id: src.id, x, y, rotation: rot },
    );
    if (from === "catch") onClose();
    else {
      select(null);
      setHint("Улов переложен.");
    }
  }
  function itemAt(x, y) {
    return g.items.find((s) =>
      shape(s.type, s.rotation).some(
        ([dx, dy]) => s.x + dx === x && s.y + dy === y,
      ),
    );
  }
  function fromPoint(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    return [
      Math.floor(((e.clientX - rect.left) / rect.width) * COLS),
      Math.floor(((e.clientY - rect.top) / rect.height) * g.rows),
    ];
  }
  const footprint = type ? shape(type, rotation) : [];
  const fw = footprint.length ? Math.max(...footprint.map((p) => p[0])) + 1 : 0,
    fh = footprint.length ? Math.max(...footprint.map((p) => p[1])) + 1 : 0;
  const previewTarget = hover ? itemAt(...hover) : null;
  const canDrop =
    !type ||
    !hover ||
    fits(g, type, ...hover, rotation, item?.id) ||
    (previewTarget &&
      previewTarget.id !== selected &&
      previewTarget.type === type &&
      previewTarget.qty < STACK);
  const cells = Array.from({ length: g.rows * COLS }, (_, i) => {
    const x = i % COLS,
      y = Math.floor(i / COLS),
      s = itemAt(x, y);
    const preview =
      type &&
      hover &&
      shape(type, rotation).some(
        ([dx, dy]) => x === hover[0] + dx && y === hover[1] + dy,
      );
    return (
      <button
        key={i}
        role="gridcell"
        aria-label={
          "Ячейка " +
          (x + 1) +
          ", " +
          (y + 1) +
          (s ? " · " + FISH[s.type].name : " · свободна")
        }
        className={
          "slot " +
          (s ? "occupied " : "") +
          (s?.id === selected ? "chosen " : "") +
          (preview ? (canDrop ? "preview" : "rejected") : "")
        }
        onMouseEnter={() => setHover([x, y])}
        onClick={() => doPlace(x, y)}
        draggable={!!s}
        onDragStart={(e) => {
          if (s) {
            selectItem(s);
            e.dataTransfer.setData("text/plain", String(s.id));
          }
        }}
      />
    );
  });
  return (
    <Modal
      onClose={onClose}
      eyebrow={pending ? "Разбор улова" : "Хранилище лодки"}
      title="Трюм"
      className="hold-panel"
    >
      <div className="hold-layout">
        <div className="hold-board">
          <div className="subhead">
            <span>
              <LayoutGrid /> Ячейки трюма
            </span>
            <b>
              {occupied(g)} / {COLS * g.rows}
            </b>
          </div>
          <div
            className="slot-grid"
            style={{ "--rows": g.rows }}
            role="grid"
            onMouseLeave={() => setHover(null)}
            onDragOver={(e) => {
              e.preventDefault();
              setHover(fromPoint(e));
            }}
            onDrop={(e) => {
              e.preventDefault();
              const raw = e.dataTransfer.getData("text/plain");
              if (raw)
                doPlace(...fromPoint(e), raw === "catch" ? raw : Number(raw));
            }}
          >
            {cells}
            {g.items.map((s) => {
              const offsets = shape(s.type, s.rotation),
                width = Math.max(...offsets.map((p) => p[0])) + 1,
                height = Math.max(...offsets.map((p) => p[1])) + 1;
              return (
                <div
                  className="slot-sprite"
                  key={s.id}
                  style={{
                    left: (s.x / COLS) * 100 + "%",
                    top: (s.y / g.rows) * 100 + "%",
                    width: (width / COLS) * 100 + "%",
                    height: (height / g.rows) * 100 + "%",
                  }}
                >
                  <img
                    src={art("fish-" + s.type)}
                    alt=""
                    style={{
                      transform: "rotate(" + s.rotation * 90 + "deg)",
                      width:
                        s.rotation % 2 ? (height / width) * 85 + "%" : "87%",
                      height:
                        s.rotation % 2 ? (width / height) * 83 + "%" : "86%",
                    }}
                  />
                  <b>×{s.qty}</b>
                </div>
              );
            })}
          </div>
          <p className="muted small">
            Выберите рыбу, затем ячейку для её размещения. Одинаковый улов
            складывается по 4.
          </p>
        </div>
        <aside className="detail">
          <div className="kicker">
            {pending && selected === "catch" ? "На крючке" : "Выбранный улов"}
          </div>
          {fish ? (
            <>
              <div
                className="specimen"
                draggable={selected === "catch"}
                onDragStart={(e) =>
                  e.dataTransfer.setData("text/plain", "catch")
                }
              >
                <img src={art("fish-" + type)} alt={fish.name} />
              </div>
              <h3>{fish.name}</h3>
              <i>{fish.latin}</i>
              <div className="footprint-info">
                <span
                  className="footprint"
                  aria-label={"Форма " + fw + " на " + fh}
                  style={{ gridTemplateColumns: "repeat(" + fw + ", 9px)" }}
                >
                  {Array.from({ length: fw * fh }, (_, i) => (
                    <i
                      key={i}
                      className={
                        footprint.some(
                          ([x, y]) => x === i % fw && y === Math.floor(i / fw),
                        )
                          ? "filled"
                          : ""
                      }
                    />
                  ))}
                </span>
                {fw} × {fh} · {fish.cells.length} яч.
              </div>
              <p>{fish.price} драхм за штуку</p>
              <button className="line-btn" onClick={turn}>
                <RotateCw />
                Повернуть <Key>R</Key>
              </button>
            </>
          ) : (
            <div className="empty-detail">
              <Archive />
              <p>
                {g.items.length
                  ? "Выберите рыбу в трюме."
                  : "Трюм пока пуст. Первый улов можно поймать в Тихой бухте."}
              </p>
            </div>
          )}
          {pending && selected !== "catch" && (
            <button
              className="line-btn"
              onClick={() => {
                select("catch");
                rotate(0);
              }}
            >
              Разместить новый улов
            </button>
          )}
        </aside>
      </div>
      {hint && (
        <p className="inline-note" role="status">
          {hint}
        </p>
      )}
    </Modal>
  );
}
