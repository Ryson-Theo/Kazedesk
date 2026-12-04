import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { createPortal } from "react-dom";
import "../styles/MiniCalendarPicker.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (value) => String(value).padStart(2, "0");
const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parseDateKey = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
};
const firstOfMonth = (date) => new Date(date.getFullYear(), date.getMonth(), 1);

export default function MiniCalendarPicker({
  value,
  onChange,
  label = "Reminder date",
  accentColor = "var(--dashboard-accent, #b6d2ad)",
}) {
  const [today] = useState(() => new Date());
  const selectedDate = parseDateKey(value) || today;
  const [isOpen, setIsOpen] = useState(false);
  const [displayMonth, setDisplayMonth] = useState(() => firstOfMonth(selectedDate));
  const [position, setPosition] = useState({ top: 12, left: 12 });
  const triggerRef = useRef(null);
  const pickerRef = useRef(null);
  const selectedKey = dateKey(selectedDate);
  const monthLabel = displayMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const days = useMemo(() => {
    const first = firstOfMonth(displayMonth);
    const count = new Date(displayMonth.getFullYear(), displayMonth.getMonth() + 1, 0).getDate();
    const slots = Array(first.getDay()).fill(null);
    for (let day = 1; day <= count; day += 1) {
      slots.push(new Date(displayMonth.getFullYear(), displayMonth.getMonth(), day));
    }
    while (slots.length % 7) slots.push(null);
    return slots;
  }, [displayMonth]);

  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    const updatePosition = () => {
      const trigger = triggerRef.current?.getBoundingClientRect();
      if (!trigger) return;
      const picker = pickerRef.current?.getBoundingClientRect();
      const width = picker?.width || 260;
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
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isOpen]);

  const selectDate = (date) => {
    onChange(dateKey(date));
    setDisplayMonth(firstOfMonth(date));
    setIsOpen(false);
    triggerRef.current?.focus();
  };
  const changeMonth = (amount) => {
    setDisplayMonth(new Date(displayMonth.getFullYear(), displayMonth.getMonth() + amount, 1));
  };

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        className="mini-calendar-picker-trigger"
        style={{ "--mini-calendar-accent": accentColor }}
        onClick={() => {
          if (!isOpen) setDisplayMonth(firstOfMonth(selectedDate));
          setIsOpen((open) => !open);
        }}
        aria-label={`${label}: ${selectedDate.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <CalendarDays size={13} aria-hidden="true" />
        <span>{selectedDate.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
      </button>
      {isOpen ? createPortal(
        <div
          ref={pickerRef}
          className="mini-calendar-picker-popover"
          style={{
            top: `${position.top}px`,
            left: `${position.left}px`,
            "--mini-calendar-accent": accentColor,
          }}
          role="dialog"
          aria-label="Choose reminder date"
          onMouseDown={(event) => event.stopPropagation()}
        >
          <div className="mini-calendar-header">
            <strong>{monthLabel}</strong>
            <div>
              <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}>
                <ChevronLeft size={15} />
              </button>
              <button type="button" aria-label="Next month" onClick={() => changeMonth(1)}>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
          <div className="mini-calendar-grid" role="grid" aria-label={monthLabel}>
            {WEEKDAYS.map((day) => <span role="columnheader" key={day}>{day}</span>)}
            {days.map((date, index) => {
              if (!date) return <span aria-hidden="true" key={`empty-${index}`} />;
              const key = dateKey(date);
              const isToday = key === dateKey(today);
              return (
                <button
                  type="button"
                  role="gridcell"
                  key={key}
                  className={`${key === selectedKey ? "selected" : ""} ${isToday ? "today" : ""}`.trim()}
                  onClick={() => selectDate(date)}
                  aria-label={date.toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                  aria-pressed={key === selectedKey}
                  aria-current={isToday ? "date" : undefined}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
          <button type="button" className="mini-calendar-today" onClick={() => selectDate(today)}>
            Today
          </button>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
