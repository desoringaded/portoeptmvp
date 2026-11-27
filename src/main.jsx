import React, {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Anchor,
  Archive,
  BookOpen,
  Compass,
  Volume2,
  VolumeX,
  Menu,
  Sunset,
  Play,
  Save,
  LogOut,
  Sailboat,
  MapPin,
} from "lucide-react";
import "@fontsource/cormorant-garamond/cyrillic-600.css";
import "@fontsource/cormorant-garamond/cyrillic-700.css";
import "@fontsource/cormorant-garamond/latin-600.css";
import "@fontsource/overpass/cyrillic-400.css";
import "@fontsource/overpass/cyrillic-600.css";
import "@fontsource/overpass/latin-400.css";
import "./style.css";
import Harbor from "./Harbor.jsx";
import Residents from "./Residents.jsx";
import Inventory from "./Inventory.jsx";
import Journal from "./Journal.jsx";
import { Prepare, Water } from "./Voyage.jsx";
import { Mark, IconFor, Key, Coin, Modal, Corners } from "./ui.jsx";
import { ROMAN, WEATHER, clock, period, weatherAt, ZONES } from "./data.js";
import { initial, reducer, restore, persist, drawFish } from "./engine.js";

function useWaves(on, atSea) {
  useEffect(() => {
    if (!on) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    const ctx = new Context(),
      len = ctx.sampleRate * 5,
      buffer = ctx.createBuffer(1, len, ctx.sampleRate),
      data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.09 * (Math.random() * 2 - 1)) / 1.03;
      data[i] = last * (0.35 + 0.2 * Math.cos((2 * Math.PI * i) / len));
    }
    const wave = ctx.createBufferSource(),
      gain = ctx.createGain(),
      filter = ctx.createBiquadFilter();
    wave.buffer = buffer;
    wave.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = atSea ? 1450 : 870;
    gain.gain.value = 0.55;
    wave.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    wave.start();
    ctx.resume().catch(() => {});
    return () => {
      wave.stop();
      ctx.close().catch(() => {});
    };
  }, [on, atSea]);
}
function App() {
  const [loaded] = useState(() => restore()),
    [g, dispatch] = useReducer(
      reducer,
      loaded || undefined,
      (s) => s || initial(),
    );
  const [overlay, setOverlay] = useState(
      loaded?.scene === "sea" ? "pause" : null,
    ),
    [npc, setNpc] = useState(null),
    [sound, setSound] = useState(() => {
      try {
        return localStorage.getItem("seven.sound") === "on";
      } catch {
        return false;
      }
    }),
    [direction, setDirection] = useState(1),
    [moving, setMoving] = useState(0),
    [highlight, setHighlight] = useState(null),
    [toast, setToast] = useState(""),
    [menu, setMenu] = useState(() => {
      try {
        return sessionStorage.getItem("seven.menu") === "1";
      } catch {
        return false;
      }
    });
  const [saved, setSaved] = useState(null),
    gameRef = useRef(g),
    state = useRef({}),
    toastTimer = useRef(),
    locateTimer = useRef(),
    lastSave = useRef(null);
  gameRef.current = g;
  const sea = g.scene === "sea",
    blocked = !!overlay || menu,
    weather = sea ? weatherAt(g.elapsed, g.zone) : "clear";
  useWaves(sound && !menu, sea);
  useEffect(() => {
    try {
      localStorage.setItem("seven.sound", sound ? "on" : "off");
    } catch {
      /* Storage may be disabled. */
    }
  }, [sound]);
  const say = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3400);
  }, []);
  const stop = useCallback(() => setMoving(0), []);
  function open(p) {
    stop();
    setSaved(null);
    setOverlay(p);
  }
  function close() {
    setOverlay(null);
    setSaved(null);
  }
  function mainMenu(isMenu) {
    setMenu(isMenu);
    try {
      sessionStorage.setItem("seven.menu", isMenu ? "1" : "0");
    } catch {
      /* Private browsing */
    }
  }
  function move(sign) {
    if (!sea || blocked || g.fish) return;
    setMoving(sign);
    setDirection(sign);
  }
  function cast() {
    if (g.fish && g.fish.stage !== "miss") return;
    stop();
    if (g.fish) dispatch({ type: "release" });
    dispatch({
      type: "cast",
      fish: drawFish(g),
      target: 0.4 + Math.random() * 0.25,
    });
  }
  function travel(sign) {
    if (g.fish) return;
    stop();
    dispatch({ type: "travel", sign });
  }
  function save() {
    try {
      persist(gameRef.current);
      lastSave.current = gameRef.current;
      setSaved(true);
      return true;
    } catch {
      setSaved(false);
      return false;
    }
  }
  function visit(id) {
    setNpc(id);
    dispatch({ type: "visit", id });
    setHighlight(null);
    open("npc");
  }
  function locate() {
    close();
    setHighlight("melant");
    clearTimeout(locateTimer.current);
    locateTimer.current = setTimeout(() => setHighlight(null), 7000);
    say("На причале подсвечен рыбный рынок Меланта.");
    requestAnimationFrame(() =>
      document
        .querySelector('[aria-label="Рыбный рынок — Мелант"]')
        ?.focus({ preventScroll: false }),
    );
  }
  state.current = { g, overlay, menu, move, stop, open, close, cast, travel };
  useEffect(() => {
    document.title =
      "Порт Семерых · " +
      (menu ? "Главное меню" : sea ? ZONES[g.zone].name : "Причал");
  }, [sea, g.zone, menu]);
  useEffect(() => {
    function checkpoint() {
      if (gameRef.current === lastSave.current) return;
      try {
        persist(gameRef.current);
        lastSave.current = gameRef.current;
      } catch {
        say(
          "Браузеру не удалось сохранить игру. В меню можно повторить запись.",
        );
      }
    }
    const timer = setInterval(checkpoint, 1200);
    const hide = () => {
      if (document.hidden) {
        checkpoint();
        stop();
        if (gameRef.current.scene === "sea" && !state.current.menu)
          setOverlay((p) => p || "pause");
      }
    };
    const blur = () => {
      stop();
      if (gameRef.current.scene === "sea" && !state.current.menu)
        setOverlay((p) => p || "pause");
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", checkpoint);
    window.addEventListener("blur", blur);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", checkpoint);
      window.removeEventListener("blur", blur);
      clearTimeout(toastTimer.current);
      clearTimeout(locateTimer.current);
    };
  }, [say, stop]);
  useEffect(() => {
    if (!sea || blocked) return;
    const t = setInterval(() => dispatch({ type: "tick" }), 1000);
    return () => clearInterval(t);
  }, [sea, blocked]);
  useEffect(() => {
    if (!sea || blocked || !moving || g.fish) return;
    const t = setInterval(
      () => dispatch({ type: "move", delta: moving * 1.35 }),
      60,
    );
    return () => clearInterval(t);
  }, [sea, blocked, moving, !!g.fish]);
  const fishStage = g.fish?.stage;
  useEffect(() => {
    if (blocked || !["waiting", "bite"].includes(fishStage)) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      dispatch({ type: "fishTime", dt: Math.min(0.15, (now - last) / 1000) });
      last = now;
    }, 32);
    return () => clearInterval(t);
  }, [fishStage, blocked]);
  useEffect(() => {
    function down(e) {
      const s = state.current;
      if (e.metaKey || e.ctrlKey || e.altKey || s.menu) return;
      if (e.code === "Escape") {
        e.preventDefault();
        if (e.repeat) return;
        if (s.overlay) s.close();
        else s.open("pause");
        return;
      }
      if (s.overlay) {
        if (
          (s.overlay === "inventory" && e.code === "KeyI") ||
          (s.overlay === "journal" && e.code === "KeyJ")
        )
          s.close();
        return;
      }
      if (e.code === "KeyI" || e.code === "KeyJ") {
        if (!e.repeat) s.open(e.code === "KeyI" ? "inventory" : "journal");
        e.preventDefault();
        return;
      }
      if (s.g.scene !== "sea") return;
      if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(e.code)) {
        e.preventDefault();
        s.move(e.code === "ArrowLeft" || e.code === "KeyA" ? -1 : 1);
      }
      if (e.code === "Space" && !e.target.closest("button")) {
        e.preventDefault();
        if (e.repeat) return;
        if (s.g.fish?.stage === "bite") dispatch({ type: "strike" });
        else if (!s.g.fish || s.g.fish.stage === "miss") s.cast();
      }
      if (e.code === "KeyE" && !e.repeat) {
        if (s.g.position <= 15) s.travel(-1);
        else if (s.g.position >= 85) s.travel(1);
      }
    }
    function up(e) {
      if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(e.code))
        state.current.stop();
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);
  const navs = [
    {
      id: "scene",
      label: sea ? "Плавание" : "Причал",
      icon: sea ? Sailboat : Anchor,
    },
    { id: "inventory", label: "Трюм", icon: Archive },
    { id: "journal", label: "Журнал", icon: BookOpen },
  ];
  return (
    <div className="game-shell">
      <header className="topbar" inert={blocked}>
        <div className="brand">
          <Mark />
          <span>
            Порт <b>Семерых</b>
          </span>
        </div>
        <nav className="main-nav" aria-label="Игровые разделы">
          {navs.map((n) => {
            const active =
              n.id ===
              (["inventory", "journal"].includes(overlay) ? overlay : "scene");
            return (
              <button
                key={n.id}
                className={active ? "active" : ""}
                aria-current={active ? "page" : undefined}
                onClick={() => (n.id === "scene" ? close() : open(n.id))}
              >
                <n.icon />
                {n.label}
              </button>
            );
          })}
        </nav>
        <div className="tools">
          <span
            className="wallet"
            aria-label={g.coins + " драхм"}
            title="Драхмы"
          >
            <Coin value={g.coins} />
          </span>
          <i className="header-divider" />
          <button
            className="icon-btn audio-btn"
            onClick={() => setSound(!sound)}
            aria-label={sound ? "Выключить звук" : "Включить звук"}
            title={sound ? "Выключить звук" : "Включить звук"}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            className="icon-btn"
            onClick={() => open("pause")}
            aria-label="Игровое меню"
            title="Меню (Esc)"
          >
            <Menu />
          </button>
        </div>
      </header>
      <main className="stage" inert={blocked}>
        {sea ? (
          <Water
            g={g}
            paused={blocked}
            moving={!!moving}
            direction={direction}
            onMove={move}
            onStop={stop}
            onCast={cast}
            onTravel={travel}
            onPack={() => open("pack")}
            send={dispatch}
          />
        ) : (
          <Harbor
            g={g}
            highlight={highlight}
            onVisit={visit}
            onDepart={() => open("prepare")}
          />
        )}
        <Corners />
      </main>
      <footer className="statusbar" inert={blocked}>
        <div className="game-status">
          <span>
            <Sunset />
            День {ROMAN[g.day - 1] || g.day}
          </span>
          <i />
          <span>{clock(g.minutes)}</span>
          <i />
          <span>
            <IconFor
              type={
                weather === "clear" && period(g.minutes) === "Ночь"
                  ? "night"
                  : weather
              }
            />
            {WEATHER[weather]}
          </span>
        </div>
        <div className="status-right">
          <span className="location-status">
            <MapPin />
            {sea ? "В море" : "В порту"}
          </span>
          <i />
          <span>
            <Key>I</Key>Трюм
          </span>
          <span>
            <Key>J</Key>Журнал
          </span>
          <span>
            <Key>Esc</Key>Меню
          </span>
        </div>
      </footer>
      {toast && (
        <div className="toast" role="status">
          <Compass />
          {toast}
        </div>
      )}
      {!menu && overlay === "npc" && (
        <Residents id={npc} g={g} send={dispatch} onClose={close} />
      )}
      {!menu && ["inventory", "pack"].includes(overlay) && (
        <Inventory
          g={g}
          send={dispatch}
          landing={overlay === "pack"}
          onClose={close}
        />
      )}
      {!menu && overlay === "journal" && (
        <Journal g={g} onClose={close} onLocate={locate} />
      )}
      {!menu && overlay === "prepare" && (
        <Prepare
          g={g}
          onClose={close}
          onGo={(zone) => {
            dispatch({ type: "depart", zone });
            close();
          }}
        />
      )}
      {!menu && overlay === "pause" && (
        <Modal
          title={sea ? "Пауза" : "Игровое меню"}
          eyebrow="Порт Семерых"
          className="menu-panel"
          onClose={close}
        >
          <div className="panel-body">
            <div className="menu-list">
              <button onClick={close}>
                <Play />
                Вернуться в игру
              </button>
              <button onClick={() => setSound(!sound)}>
                {sound ? <Volume2 /> : <VolumeX />}Звук волн{" "}
                <b>{sound ? "Вкл" : "Выкл"}</b>
              </button>
              <button onClick={save}>
                <Save />
                Сохранить игру
              </button>
              <button
                onClick={() => {
                  if (save()) {
                    mainMenu(true);
                    setOverlay(null);
                  }
                }}
              >
                <LogOut />
                Сохранить и выйти
              </button>
            </div>
            {saved !== null && (
              <p role="status" className="inline-note">
                {saved
                  ? "Игра сохранена на этом устройстве."
                  : "Запись недоступна. Разрешите сайту хранить данные и повторите."}
              </p>
            )}
          </div>
        </Modal>
      )}
      {menu && (
        <div className="main-menu">
          <Mark />
          <div className="kicker ornate">Эгейское море</div>
          <h1>Порт Семерых</h1>
          {overlay === "reset" ? (
            <>
              <p>Начать заново? Текущий улов и записи будут заменены.</p>
              <button
                className="primary"
                onClick={() => {
                  dispatch({ type: "new" });
                  mainMenu(false);
                  close();
                }}
              >
                Начать новую игру
              </button>
              <button className="text-btn" onClick={close}>
                Отмена
              </button>
            </>
          ) : (
            <>
              <button
                className="sail-button"
                onClick={() => {
                  mainMenu(false);
                  open(sea ? "pause" : null);
                }}
              >
                <Play />
                Продолжить
              </button>
              <button className="text-btn" onClick={() => open("reset")}>
                Новая игра
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
