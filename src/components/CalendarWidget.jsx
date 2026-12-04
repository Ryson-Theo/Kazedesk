import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Minimize2,
  Plus,
  Target,
  X,
} from "lucide-react";
import { storageManager } from "../utils/localStorage";
import ClockTimePicker from "./ClockTimePicker";
import "../styles/CalendarWidget.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (value) => String(value).padStart(2, "0");
const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const sameDay = (left, right) => dateKey(left) === dateKey(right);

function firstOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function parseLocalDate(value) {
  if (!value) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatMinutes(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (!hours) return `${remainder}m`;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}

function formatReminderTime(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return `${hours % 12 || 12}:${pad(minutes)} ${hours >= 12 ? "PM" : "AM"}`;
}

function taskBelongsToDay(task, date) {
  const key = dateKey(date);
  if (task.repeatDaily) {
    const startsAt = parseLocalDate(task.repeatStartedAt || task.scheduledDate || task.createdAt || task.reminder);
    if (startsAt && key >= dateKey(startsAt)) return true;
  }
  if (task.scheduledDate === key) return true;
  const completed = parseLocalDate(task.completedAt);
  const reminder = parseLocalDate(task.reminder);
  const created = parseLocalDate(task.createdAt);
  return (completed && sameDay(completed, date))
    || (reminder && sameDay(reminder, date))
    || (!task.completed && created && sameDay(created, date));
}

function taskCompletedOnDay(task, date) {
  return (Array.isArray(task.completedDates) && task.completedDates.includes(dateKey(date)))
    || (task.completed && task.completedAt && sameDay(new Date(task.completedAt), date));
}

export default function CalendarWidget({
  minimized = false,
  onToggleMinimize,
  accentColor = "#b6d2ad",
}) {
  const [today] = useState(() => new Date());
  const [selectedKey, setSelectedKey] = useState(() => dateKey(today));
  const [displayMonth, setDisplayMonth] = useState(() => firstOfMonth(today));
  const [events, setEvents] = useState(() => storageManager.getAnalyticsEvents());
  const [tasks, setTasks] = useState(() => storageManager.getTasks());
  const [reminders, setReminders] = useState(() => storageManager.getCalendarReminders());
  const [newReminderText, setNewReminderText] = useState("");
  const [newReminderTime, setNewReminderTime] = useState("09:00");
  const [newReminderEmoji, setNewReminderEmoji] = useState("🔔");
  const [reminderError, setReminderError] = useState("");
  const [isReminderFormOpen, setIsReminderFormOpen] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setEvents(storageManager.getAnalyticsEvents());
      setTasks(storageManager.getTasks());
      setReminders(storageManager.getCalendarReminders());
    };
    const refreshFromStorage = (event) => {
      if (["kazedesk_tasks", "kazedesk_analytics_events", "kazedesk_calendar_reminders"].includes(event.key)) refresh();
    };
    window.addEventListener("kazedesk-tasks-updated", refresh);
    window.addEventListener("kazedesk-analytics-updated", refresh);
    window.addEventListener("kazedesk-calendar-reminders-updated", refresh);
    window.addEventListener("task-completed", refresh);
    window.addEventListener("storage", refreshFromStorage);
    return () => {
      window.removeEventListener("kazedesk-analytics-updated", refresh);
      window.removeEventListener("kazedesk-calendar-reminders-updated", refresh);
      window.removeEventListener("task-completed", refresh);
      window.removeEventListener("kazedesk-tasks-updated", refresh);
      window.removeEventListener("storage", refreshFromStorage);
    };
  }, []);

  const calendarDays = useMemo(() => {
    const first = firstOfMonth(displayMonth);
    const dayCount = new Date(displayMonth.getFullYear(), displayMonth.getMonth() + 1, 0).getDate();
    const slots = Array(first.getDay()).fill(null);
    for (let day = 1; day <= dayCount; day += 1) {
      slots.push(new Date(displayMonth.getFullYear(), displayMonth.getMonth(), day));
    }
    while (slots.length % 7 !== 0) slots.push(null);
    return slots;
  }, [displayMonth]);

  const selectedDate = parseLocalDate(`${selectedKey}T12:00:00`) || today;
  const selectedDayEvents = events.filter((event) => {
    const date = parseLocalDate(event.timestamp);
    return date && sameDay(date, selectedDate);
  });
  const selectedTasks = tasks.filter((task) => taskBelongsToDay(task, selectedDate));
  const selectedReminders = reminders
    .filter((reminder) => reminder.date === selectedKey)
    .sort((left, right) => left.time.localeCompare(right.time));
  const focusMinutes = selectedDayEvents
    .filter((event) => event.type === "focus_completed")
    .reduce((total, event) => total + (Number(event.minutes) || 0), 0);
  const breakMinutes = selectedDayEvents
    .filter((event) => event.type === "break_completed")
    .reduce((total, event) => total + (Number(event.minutes) || 0), 0);
  const completedTasks = selectedTasks.filter((task) => taskCompletedOnDay(task, selectedDate));
  const monthLabel = displayMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const selectDate = (date) => {
    setSelectedKey(dateKey(date));
    if (date.getMonth() !== displayMonth.getMonth() || date.getFullYear() !== displayMonth.getFullYear()) {
      setDisplayMonth(firstOfMonth(date));
    }
  };
  const changeMonth = (amount) => {
    const next = new Date(displayMonth.getFullYear(), displayMonth.getMonth() + amount, 1);
    setDisplayMonth(next);
    setSelectedKey(dateKey(next));
  };
  const handleCreateReminder = (event) => {
    event.preventDefault();
    const text = newReminderText.trim();
    if (!text) {
      setReminderError("Enter a reminder note.");
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(newReminderTime)) {
      setReminderError("Choose a reminder time.");
      return;
    }

    storageManager.addCalendarReminder({
      date: selectedKey,
      time: newReminderTime,
      emoji: newReminderEmoji,
      text,
    });
    setNewReminderText("");
    setReminderError("");
    setIsReminderFormOpen(false);
  };

  if (minimized) {
    return (
      <button
        type="button"
        className="calendar-minimized-button"
        onClick={onToggleMinimize}
        aria-label="Restore calendar"
        title="Restore calendar"
      >
        <CalendarDays size={24} />
      </button>
    );
  }

  return (
    <section
      className="calendar-card"
      style={{ "--calendar-accent": accentColor || "#b6d2ad", "--calendar-weeks": calendarDays.length / 7 }}
    >
      <header className="calendar-header">
        <div className="calendar-title">
          <CalendarDays size={17} />
          <h2>Calendar</h2>
        </div>
        <button
          type="button"
          className="calendar-minimize-button"
          onMouseDown={(event) => event.stopPropagation()}
          onClick={onToggleMinimize}
          aria-label="Minimize calendar"
          title="Minimize calendar"
        >
          <Minimize2 size={15} />
        </button>
      </header>

      <div className="calendar-content">
        <div className="calendar-month-view">
          <div className="calendar-month-toolbar">
            <strong>{monthLabel}</strong>
            <div className="calendar-month-actions">
              <button type="button" onClick={() => changeMonth(-1)} aria-label="Previous month">
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="calendar-today-button"
                onClick={() => {
                  const now = new Date();
                  setDisplayMonth(firstOfMonth(now));
                  setSelectedKey(dateKey(now));
                }}
              >
                Today
              </button>
              <button type="button" onClick={() => changeMonth(1)} aria-label="Next month">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="calendar-month-grid" role="grid" aria-label={monthLabel}>
            {WEEKDAYS.map((day) => (
              <span className="calendar-weekday" role="columnheader" key={day}>{day}</span>
            ))}
            {calendarDays.map((date, index) => {
              if (!date) {
                return <span className="calendar-empty-date" role="gridcell" aria-hidden="true" key={`empty-${index}`} />;
              }
              const key = dateKey(date);
              const dayEvents = events.filter((event) => {
                const eventDate = parseLocalDate(event.timestamp);
                return eventDate && sameDay(eventDate, date);
              });
              const hasTasks = tasks.some((task) => taskBelongsToDay(task, date));
              const hasReminders = reminders.some((reminder) => reminder.date === key);
              const hasActivity = dayEvents.length > 0 || hasTasks || hasReminders;
              const isToday = sameDay(date, today);
              const label = date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
              return (
                <button
                  type="button"
                  role="gridcell"
                  key={key}
                  className={[
                    "calendar-date",
                    isToday ? "today" : "",
                    selectedKey === key ? "selected" : "",
                  ].filter(Boolean).join(" ")}
                  onClick={() => selectDate(date)}
                  aria-label={`${label}${hasActivity ? ", has activity" : ""}`}
                  aria-pressed={selectedKey === key}
                  aria-current={isToday ? "date" : undefined}
                >
                  <span>{date.getDate()}</span>
                  {hasActivity ? <i aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>

        </div>

        <aside className="calendar-day-panel" aria-label={`Reminders for ${selectedDate.toLocaleDateString()}`}>
          <div className="calendar-day-heading">
            <div className="calendar-day-date">
              <span>{selectedDate.toLocaleDateString(undefined, { weekday: "short" })}</span>
              <strong>{selectedDate.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</strong>
            </div>
            <div className="calendar-day-actions">
              {sameDay(selectedDate, today) ? <span className="calendar-today-badge">Today</span> : null}
              <button
                type="button"
                className="calendar-add-reminder-button"
                onMouseDown={(event) => event.stopPropagation()}
                onClick={() => setIsReminderFormOpen((isOpen) => !isOpen)}
                aria-label={isReminderFormOpen ? "Close reminder form" : "Add reminder"}
                aria-expanded={isReminderFormOpen}
                aria-controls="calendar-reminder-form"
                title={isReminderFormOpen ? "Close reminder form" : "Add reminder"}
              >
                {isReminderFormOpen ? <X size={15} /> : <Plus size={16} />}
              </button>
            </div>
          </div>
          <div className="calendar-day-stats" role="group" aria-label="Daily activity totals">
            <div role="group" aria-label={`Focus: ${formatMinutes(focusMinutes)}`} title="Focus">
              <Target size={14} aria-hidden="true" />
              <strong>{formatMinutes(focusMinutes)}</strong>
            </div>
            <div role="group" aria-label={`Break: ${formatMinutes(breakMinutes)}`} title="Break">
              <Clock3 size={14} aria-hidden="true" />
              <strong>{formatMinutes(breakMinutes)}</strong>
            </div>
            <div role="group" aria-label={`Done: ${completedTasks.length}`} title="Done">
              <Check size={14} aria-hidden="true" />
              <strong>{completedTasks.length}</strong>
            </div>
          </div>
          <div className="calendar-reminder-list">
            {selectedReminders.length ? selectedReminders.map((reminder) => {
              return (
                <div key={reminder.id} className="calendar-reminder-note">
                  <span className="calendar-reminder-emoji" role="img" aria-label={reminder.emoji}>{reminder.emoji}</span>
                  <span className="calendar-reminder-text" title={reminder.text}>{reminder.text}</span>
                  <time dateTime={`${reminder.date}T${reminder.time}`}>{formatReminderTime(reminder.time)}</time>
                  <button
                    type="button"
                    className="calendar-delete-reminder-button"
                    aria-label={`Delete reminder: ${reminder.text}`}
                    title="Delete reminder"
                    onClick={() => setReminders(storageManager.deleteCalendarReminder(reminder.id))}
                  >
                    <X size={12} />
                  </button>
                </div>
              );
            }) : (
              <div className="calendar-empty">
                <CalendarDays size={16} aria-hidden="true" />
                <span>No reminders for this day</span>
              </div>
            )}
          </div>
          {isReminderFormOpen ? (
            <form id="calendar-reminder-form" className="calendar-reminder-form" onSubmit={handleCreateReminder}>
              <label className="calendar-reminder-for-date">
                New reminder · {selectedDate.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
              </label>
              <div className="calendar-reminder-input-row">
                <label className="sr-only" htmlFor="calendar-reminder-emoji">Reminder emoji</label>
                <select
                  id="calendar-reminder-emoji"
                  className="calendar-reminder-emoji-picker"
                  aria-label="Reminder emoji"
                  value={newReminderEmoji}
                  onChange={(event) => setNewReminderEmoji(event.target.value)}
                >
                  <option value="🔔">🔔 General</option>
                  <option value="💧">💧 Water</option>
                  <option value="🍽️">🍽️ Meal</option>
                  <option value="💊">💊 Health</option>
                  <option value="📞">📞 Call</option>
                  <option value="📝">📝 Note</option>
                </select>
                <label className="sr-only" htmlFor="calendar-reminder-text">New reminder note</label>
                <input
                  id="calendar-reminder-text"
                  type="text"
                  value={newReminderText}
                  onChange={(event) => {
                    setNewReminderText(event.target.value);
                    if (reminderError) setReminderError("");
                  }}
                  placeholder="What to remember?"
                  required
                  maxLength={100}
                />
              </div>
              <div className="calendar-reminder-form-controls">
                <ClockTimePicker
                  value={newReminderTime}
                  onChange={setNewReminderTime}
                  label="Set reminder time"
                  accentColor={accentColor}
                  className="calendar-reminder-time"
                />
                <button type="submit" aria-label="Add reminder note" title="Add reminder">
                  <Plus size={14} />
                </button>
              </div>
              {reminderError ? <p className="calendar-reminder-error" role="alert">{reminderError}</p> : null}
            </form>
          ) : null}
        </aside>
      </div>
    </section>
  );
}
