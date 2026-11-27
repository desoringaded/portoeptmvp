import React, { useState, useEffect } from "react";
import {
  MessageCircle,
  ChevronRight,
  ScrollText,
  ArrowLeft,
} from "lucide-react";
import { NPC, FISH, art } from "./data.js";
import { quantity, saleValue } from "./engine.js";
import { Modal, IconFor, Coin, Success } from "./ui.jsx";
export default function Residents({ g, id, send, onClose }) {
  const npc = NPC[id];
  const [line, setLine] = useState(-1),
    [mode, setMode] = useState("main"),
    [notice, setNotice] = useState("");
  const owned = { gram: g.rows > 5, medzi: g.rod, plex: g.chart }[id];
  useEffect(() => {
    function back(e) {
      if (e.code === "Escape" && mode !== "main") {
        e.preventDefault();
        e.stopImmediatePropagation();
        setMode("main");
        setNotice("");
      }
    }
    window.addEventListener("keydown", back, true);
    return () => window.removeEventListener("keydown", back, true);
  }, [mode]);
  const count = quantity(g, "sardine"),
    meets = count >= 2,
    gain = saleValue(g);
  const services = {
    gram: "Укреплённые банки дадут восемь дополнительных ячеек. Вместимость трюма вырастет с 40 до 48.",
    medzi:
      "Тростниковая удочка расширяет область удачной подсечки. Её можно использовать в любой акватории.",
    plex: "Плекс отметит на карте короткий путь. Во время сборов можно будет выбрать затонувший полис стартовой точкой.",
    lamia: npc.lines[(line + 2) % npc.lines.length],
    pride: g.best
      ? "В журнале лучший улов — " +
        FISH[g.best].name.toLowerCase() +
        ". " +
        (g.best === "tuna"
          ? "Нерей нехотя признаёт ничью."
          : "Нерей всё ещё хвастается синим тунцом.")
      : "«Пока что у тебя только пустая строка. Возвращайся с первым уловом».",
    sloth: npc.lines[(line + 2) % npc.lines.length],
  };
  const choose = (m) => {
    setMode(m);
    setNotice("");
  };
  function buy() {
    if (!owned && g.coins >= npc.price) {
      send({ type: "buy", id });
      setNotice("Сделка заключена.");
    }
  }
  return (
    <Modal
      title={npc.place}
      eyebrow="Порт Семерых"
      className="resident-panel"
      onClose={onClose}
    >
      <div className="resident-layout">
        <div className="portrait">
          <img alt={npc.name} src={art("npc-" + id)} />
          <div className="portrait-caption">
            <span>{npc.vice}</span>
            <h3>{npc.name}</h3>
            <p>{npc.role}</p>
          </div>
        </div>
        <div className="conversation">
          {mode === "main" ? (
            <>
              <div className="kicker">
                <MessageCircle />
                Разговор
              </div>
              <blockquote>
                «{line < 0 ? npc.intro : npc.lines[line % npc.lines.length]}»
              </blockquote>
              <div className="choice-list">
                <button onClick={() => setLine(line + 1)}>
                  <MessageCircle />
                  Поговорить
                  <ChevronRight />
                </button>
                <button
                  onClick={() => choose(id === "melant" ? "trade" : "service")}
                >
                  <IconFor type={npc.icon} />
                  {npc.service}
                  <ChevronRight />
                </button>
                {id === "melant" && (
                  <button onClick={() => choose("order")}>
                    <ScrollText />
                    Заказ к вечернему столу
                    <ChevronRight />
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <button className="back-link" onClick={() => choose("main")}>
                <ArrowLeft />К разговору
              </button>
              {mode === "order" ? (
                <>
                  <div className="kicker">Заказ Меланта</div>
                  <h3>К вечернему столу</h3>
                  <p>
                    Принесите две сардины. Мелант отложит их, если вы решите
                    продать остальной улов.
                  </p>
                  <div className="ledger">
                    <span>Сардины в трюме</span>
                    <strong>{Math.min(count, 2)} / 2</strong>
                  </div>
                  <div className="ledger">
                    <span>Награда</span>
                    <Coin value="22" />
                  </div>
                  {g.order === "done" ? (
                    <Success>Заказ выполнен, драхмы получены.</Success>
                  ) : (
                    <button
                      className="primary"
                      disabled={g.order === "active" && !meets}
                      onClick={() =>
                        send({
                          type: g.order === "available" ? "accept" : "fulfill",
                        })
                      }
                    >
                      {g.order === "available"
                        ? "Принять заказ"
                        : meets
                          ? "Сдать заказ"
                          : "Ожидает улова"}
                    </button>
                  )}
                </>
              ) : mode === "trade" ? (
                <>
                  <div className="kicker">Торговля</div>
                  <h3>Продажа улова</h3>
                  {g.items.length ? (
                    <div className="sale-list">
                      {g.items.map((s) => (
                        <div key={s.id}>
                          <img src={art("fish-" + s.type)} alt="" />
                          <span>
                            {FISH[s.type].name}
                            <small>В пачке ×{s.qty}</small>
                          </span>
                          <button
                            className="line-btn"
                            disabled={
                              s.type === "sardine" &&
                              g.order === "active" &&
                              count <= 2
                            }
                            onClick={() => {
                              send({ type: "sellOne", id: s.id });
                              setNotice("Рыба продана.");
                            }}
                            aria-label={"Продать 1 · " + FISH[s.type].name}
                          >
                            1 шт. · <Coin value={FISH[s.type].price} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p>
                      В трюме пусто. За первой рыбой отправляйтесь в Тихую
                      бухту.
                    </p>
                  )}
                  {g.order === "active" && (
                    <p className="muted small">
                      Для заказа отложено сардин: {Math.min(2, count)} / 2.
                    </p>
                  )}
                  <button
                    className="primary"
                    disabled={!gain}
                    onClick={() => {
                      send({ type: "sell" });
                      setNotice("Улов продан. Получено драхм: " + gain + ".");
                    }}
                  >
                    Продать весь улов <Coin value={gain} />
                  </button>
                </>
              ) : (
                <>
                  <div className="kicker">{npc.role}</div>
                  <h3>{npc.service}</h3>
                  <p>{services[id]}</p>
                  {npc.price && (
                    <>
                      <div className="ledger">
                        <span>Цена</span>
                        <Coin value={npc.price} />
                      </div>
                      <div className="ledger">
                        <span>Ваш кошелёк</span>
                        <Coin value={g.coins} />
                      </div>
                      <button
                        className="primary"
                        disabled={owned || g.coins < npc.price}
                        onClick={buy}
                      >
                        {owned
                          ? "Уже приобретено"
                          : g.coins < npc.price
                            ? "Не хватает драхм"
                            : "Подтвердить покупку"}
                      </button>
                    </>
                  )}
                  {(id === "lamia" || id === "sloth") && (
                    <button
                      className="line-btn"
                      onClick={() => setLine(line + 1)}
                    >
                      Ещё {id === "lamia" ? "один слух" : "один совет"}
                      <ChevronRight />
                    </button>
                  )}
                </>
              )}
              {notice && <Success>{notice}</Success>}
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
