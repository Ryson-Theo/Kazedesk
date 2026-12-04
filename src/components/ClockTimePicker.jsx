import { useLayoutEffect, useRef, useState } from "react";
import { Clock3 } from "lucide-react";
import { createPortal } from "react-dom";
import "../styles/ClockTimePicker.css";

const pad = (value) => String(value).padStart(2, "0");

function formatClockTime(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return `${hours % 12 || 12}:${pad(minutes)} ${hours >= 12 ? "PM" : "AM"}`;
}

export default function ClockTimePicker({
  value,
  onChange,
  label = "Set time",
  accentColor = "var(--dashboard-accent, #b6d2ad)",
  className = "",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState("hour");
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ top: 12, left: 12 });
  const triggerRef = useRef(null);
  const pickerRef = useRef(null);
  const validTime = /^\d{2}:\d{2}$/.test(value) ? value : "09:00";
  const [hour24, minute] = validTime.split(":").map(Number);
  const hour12 = hour24 % 12 || 12;
  const period = hour24 >= 12 ? "PM" : "AM";
  const dialAngle = mode === "hour" ? (hour12 % 12) * 30 : minute * 6;
  const selectedIndex = mode === "hour" ? hour12 % 12 : Math.round(minute / 5) % 12;

  const updateTime = (hour, minutes, nextPeriod = period) => {
    const nextHour = (hour % 12) + (nextPeriod === "PM" ? 12 : 0);
    onChange(`${pad(nextHour)}:${pad(minutes)}`);
  };
  const updateFromPointer = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const x = event.clientX - (bounds.left + bounds.width / 2);
    const y = event.clientY - (bounds.top + bounds.height / 2);
    const angle = (Math.atan2(x, -y) + Math.PI * 2) % (Math.PI * 2);

    if (mode === "hour") {
      updateTime(Math.round(angle / (Math.PI / 6)) % 12 || 12, minute);
    } else {
      updateTime(hour12, Math.round(angle / (Math.PI / 30)) % 60);
    }
  };
  const handlePointerDown = (event) => {
    if (event.target.closest("button")) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setIsDragging(true);
    updateFromPointer(event);
  };
  const handlePointerUp = (event) => {
    if (!isDragging) return;
    updateFromPointer(event);
    setIsDragging(false);
    if (mode === "hour") setMode("minute");
  };
  const chooseNumber = (index) => {
    if (mode === "hour") {
      updateTime(index || 12, minute);
      setMode("minute");
      return;
    }
    updateTime(hour12, index * 5);
  };

  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    const updatePosition = () => {
      const trigger = triggerRef.current?.getBoundingClientRect();
      if (!trigger) return;
      const picker = pickerRef.current?.getBoundingClientRect();
      const width = picker?.width || 220;
      const height = picker?.height || 300;
      const top = Math.max(12, Math.min(window.innerHeight - height - 12, trigger.top - height - 8));
      const left = Math.max(12, Math.min(window.innerWidth - width - 12, trigger.right - width));
      setPosition({ top, left });
    };
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      triggerRef.current?.focus();
    };
    const handlePointerDown = (event) => {
      if (pickerRef.current?.contains(event.target) || triggerRef.current?.contains(event.target)) return;
      setIsOpen(false);
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        className={`clock-time-picker-trigger ${className}`.trim()}
        style={{ "--clock-accent": accentColor }}
        onClick={() => {
          setIsOpen((open) => !open);
          setMode("hour");
        }}
        aria-label={`${label} (${formatClockTime(validTime)})`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <Clock3 size={13} aria-hidden="true" />
        <span>{formatClockTime(validTime)}</span>
      </button>
      {isOpen ? createPortal(
        <div
          ref={pickerRef}
          className="clock-time-picker-popover"
          style={{
            top: `${position.top}px`,
            left: `${position.left}px`,
            "--clock-accent": accentColor,
          }}
          role="dialog"
          aria-label="Choose task time"
          onMouseDown={(event) => event.stopPropagation()}
        >
          <div className="clock-time-picker-header">
            <div className="clock-time-segments">
              <button
                type="button"
                className={mode === "hour" ? "active" : ""}
                onClick={() => setMode("hour")}
                aria-label={`Select hour, ${hour12}`}
              >
                {pad(hour12)}
              </button>
              <span>:</span>
              <button
                type="button"
                className={mode === "minute" ? "active" : ""}
                onClick={() => setMode("minute")}
                aria-label={`Select minute, ${pad(minute)}`}
              >
                {pad(minute)}
              </button>
            </div>
            <div className="clock-time-period" aria-label="AM or PM">
              {["AM", "PM"].map((item) => (
                <button
                  type="button"
                  className={period === item ? "active" : ""}
                  key={item}
                  onClick={() => updateTime(hour12, minute, item)}
                  aria-pressed={period === item}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          <div
            className={`clock-time-dial ${isDragging ? "dragging" : ""}`}
            role="group"
            aria-label={`Select ${mode} on the clock`}
            onPointerDown={handlePointerDown}
            onPointerMove={(event) => {
              if (isDragging) updateFromPointer(event);
            }}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => setIsDragging(false)}
          >
            <span className="clock-time-hand" style={{ "--clock-angle": `${dialAngle}deg` }} aria-hidden="true" />
            <span className="clock-time-center" aria-hidden="true" />
            {Array.from({ length: 12 }, (_, index) => {
              const number = mode === "hour" ? (index || 12) : index * 5;
              const labelValue = mode === "hour" ? number : pad(number);
              return (
                <button
                  type="button"
                  className={`clock-time-number ${index === selectedIndex ? "active" : ""}`}
                  style={{
                    "--clock-x": `${50 + Math.sin(index * Math.PI / 6) * 39}%`,
                    "--clock-y": `${50 - Math.cos(index * Math.PI / 6) * 39}%`,
                  }}
                  key={index}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => chooseNumber(index)}
                  aria-label={`Set ${mode} to ${number}`}
                  aria-pressed={index === selectedIndex}
                >
                  {labelValue}
                </button>
              );
            })}
          </div>
          <div className="clock-time-picker-footer">
            <p>Drag the clock hand or tap a number</p>
            <button type="button" onClick={() => setIsOpen(false)}>Done</button>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
