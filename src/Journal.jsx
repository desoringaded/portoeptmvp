import React, { useState } from "react";
import { ScrollText, MapPin, BookOpen } from "lucide-react";
import { FISH } from "./data.js";
import { Modal, Coin } from "./ui.jsx";
import { quantity } from "./engine.js";
export default function Journal({ g, onClose, onLocate }) {
  const [tab, setTab] = useState("orders");
  return (
    <Modal title="Судовой журнал" eyebrow="Записи капитана" onClose={onClose}>
      <div className="inner-tabs">
        <button
          className={tab === "orders" ? "active" : ""}
          onClick={() => setTab("orders")}
        >
          <ScrollText />
          Заказы
        </button>
        <button
          className={tab === "history" ? "active" : ""}
          onClick={() => setTab("history")}
        >
          <BookOpen />
          Записи
        </button>
      </div>
      <div className="panel-body">
        {tab === "orders" ? (
          <>
            <div className="kicker">
              {g.order === "available"
                ? "Доступен"
                : g.order === "active"
                  ? "В работе"
                  : "Выполнен"}
            </div>
            <h3>К вечернему столу</h3>
            <p>
              Меланту нужны две свежие сардины. Они ходят косяками в Тихой
              бухте.
            </p>
            <div className="ledger">
              <span>Заказчик</span>
              <b>Мелант · Рыбный рынок</b>
            </div>
            <div className="ledger">
              <span>Сардины</span>
              <b>
                {g.order === "done" ? 2 : Math.min(quantity(g, "sardine"), 2)} /
                2
              </b>
            </div>
            <div className="ledger">
              <span>Награда</span>
              <Coin value="22" />
            </div>
            {g.scene === "harbor" && g.order !== "done" && (
              <button className="line-btn" onClick={onLocate}>
                <MapPin />
                Показать рынок на причале
              </button>
            )}
          </>
        ) : (
          <>
            <div className="journal-stats">
              <div>
                <b>{g.trips}</b>
                <small>Вылазок</small>
              </div>
              <div>
                <b>{g.caught}</b>
                <small>Рыб поймано</small>
              </div>
              <div>
                <b>{g.discovered.length} / 3</b>
                <small>Вод открыто</small>
              </div>
            </div>
            {g.best && <p>Лучший улов · {FISH[g.best].name}</p>}
            <ul className="history">
              {(g.history.length
                ? g.history
                : ["Начало пути · Старый причал"]
              ).map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Modal>
  );
}
