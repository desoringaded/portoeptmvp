import React, { useEffect, useRef } from "react";
import {
  Anchor,
  BookOpen,
  Coins,
  Fish,
  Hammer,
  Wine,
  Trophy,
  Sun,
  CloudFog,
  CloudRain,
  Moon,
  X,
  ChevronLeft,
  Check,
} from "lucide-react";
function FishHook(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="15" cy="4.5" r="2" />
      <path d="M15 7v8.5a5.5 5.5 0 0 1-11 0V12l3 3" />
    </svg>
  );
}
export const IconFor = ({ type, ...props }) => {
  const Component =
    {
      hammer: Hammer,
      hook: FishHook,
      coins: Coins,
      fish: Fish,
      wine: Wine,
      trophy: Trophy,
      book: BookOpen,
      clear: Sun,
      rain: CloudRain,
      fog: CloudFog,
      night: Moon,
    }[type] || Anchor;
  return <Component {...props} />;
};
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 54 56" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.2">
        <path
          d="M27 2 9 11 5 29l8 15 14 9 14-9 8-15-4-18zM27 6 12 14 9 29l7 12 11 8 11-8 7-12-3-15z"
          opacity=".62"
        />
        <path
          d="M27 9v29m-2.8-24 2.8-5 2.8 5M18 18v9l9 6 9-6v-9M15 23l3-6 3 5m12 0 3-5 3 6M12 31q12 12 30 0-5 10-15 13-10-3-15-13Z"
          strokeWidth="2"
        />
        <path d="M17 36q9 4 20 0M10 45l-4-5m37 5 5-6M9 17l-5 5m42-5 5 5" />
      </g>
    </svg>
  );
}
export function Corners() {
  return (
    <div className="corners" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}
export function Key({ children }) {
  return <kbd>{children}</kbd>;
}
export function Coin({ value }) {
  return (
    <span className="coin">
      <span className="coin-mark" aria-hidden="true">
        ϟ
      </span>
      {value}
    </span>
  );
}
export function Modal({
  title,
  eyebrow,
  children,
  onClose,
  className = "",
  back = false,
}) {
  const node = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const box = node.current;
    box.focus();
    function key(e) {
      if (e.key === "Tab") {
        const els = [
          ...box.querySelectorAll(
            'button:not(:disabled), [href], input, [tabindex="0"]',
          ),
        ].filter((el) => el.offsetParent !== null);
        const first = els[0],
          last = els.at(-1);
        if (!first) {
          e.preventDefault();
          return;
        }
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === box)
        ) {
          e.preventDefault();
          last.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last || document.activeElement === box)
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    box.addEventListener("keydown", key);
    return () => {
      box.removeEventListener("keydown", key);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div className="overlay">
      <section
        ref={node}
        tabIndex="-1"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={"panel " + className}
      >
        <Corners />
        <header className="panel-head">
          <div>
            <div className="kicker">{eyebrow}</div>
            <h2>{title}</h2>
          </div>
          <button
            className="icon-btn"
            onClick={onClose}
            aria-label={back ? "Назад" : "Закрыть"}
          >
            {back ? <ChevronLeft /> : <X />}
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
export const Success = ({ children }) => (
  <p className="feedback">
    <Check size={16} />
    {children}
  </p>
);
