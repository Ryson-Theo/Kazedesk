import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CalendarWidget from "./CalendarWidget";
import { storageManager } from "../utils/localStorage";

const localDateKey = (date) => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, "0"),
  String(date.getDate()).padStart(2, "0"),
].join("-");

describe("CalendarWidget", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("renders a month calendar and the selected day's reminders and activity totals", () => {
    const today = new Date();
    vi.spyOn(storageManager, "getAnalyticsEvents").mockReturnValue([]);
    vi.spyOn(storageManager, "getTasks").mockReturnValue([
      {
        id: 1,
        title: "Finish project",
        repeatDaily: true,
        completed: true,
        completedAt: today.toISOString(),
      },
    ]);
    vi.spyOn(storageManager, "getCalendarReminders").mockReturnValue([
      { id: "water", date: localDateKey(today), time: "09:15", emoji: "💧", text: "Drink water" },
    ]);

    const view = render(<CalendarWidget minimized={false} onToggleMinimize={vi.fn()} />);

    const grid = screen.getByRole("grid", { name: /[A-Za-z]+ \d{4}/ });
    expect(grid).toBeInTheDocument();
    expect(view.container.querySelectorAll(".calendar-date")).toHaveLength(
      new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate(),
    );
    expect(screen.getByText("Drink water")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "💧" })).toBeInTheDocument();
    expect(screen.getByText("9:15 AM")).toBeInTheDocument();
    expect(screen.queryByText("Finish project")).not.toBeInTheDocument();
    expect(view.container.querySelector(".calendar-today-badge")).toHaveTextContent("Today");
    expect(screen.getByRole("group", { name: "Daily activity totals" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Focus: 0m" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Done: 1" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Calendar accent color" })).not.toBeInTheDocument();
  });

  it("navigates months and renders only dates belonging to the displayed month", () => {
    vi.spyOn(storageManager, "getAnalyticsEvents").mockReturnValue([]);
    vi.spyOn(storageManager, "getTasks").mockReturnValue([]);
    render(<CalendarWidget onToggleMinimize={vi.fn()} />);

    const initialMonth = screen.getByRole("grid").getAttribute("aria-label");
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(screen.getByRole("grid").getAttribute("aria-label")).not.toBe(initialMonth);
    const previousMonth = screen.getByRole("grid").getAttribute("aria-label");
    const dates = screen.getByRole("grid").querySelectorAll(".calendar-date");
    const displayedDate = new Date(`${previousMonth} 1`);
    expect(dates.length).toBe(
      new Date(displayedDate.getFullYear(), displayedDate.getMonth() + 1, 0).getDate()
    );
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(screen.getByRole("grid").getAttribute("aria-label")).toMatch(/[A-Za-z]+ \d{4}/);
    expect(screen.getByRole("grid").getAttribute("aria-label")).not.toBe(previousMonth);
  });

  it("uses the Kazedesk accent by default", () => {
    vi.spyOn(storageManager, "getAnalyticsEvents").mockReturnValue([]);
    vi.spyOn(storageManager, "getTasks").mockReturnValue([]);

    const view = render(<CalendarWidget onToggleMinimize={vi.fn()} />);
    expect(view.container.querySelector(".calendar-card")).toHaveStyle("--calendar-accent: #b6d2ad");
  });

  it("creates a timed reminder note for the selected date and supports filtering and deletion", () => {
    vi.spyOn(storageManager, "getAnalyticsEvents").mockReturnValue([]);
    vi.spyOn(storageManager, "getTasks").mockReturnValue([]);
    const addReminder = vi.spyOn(storageManager, "addCalendarReminder");

    render(<CalendarWidget onToggleMinimize={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));

    const month = new Date(`${screen.getByRole("grid").getAttribute("aria-label")} 1`);
    const selectedDate = new Date(month.getFullYear(), month.getMonth(), 15);
    const selectedKey = localDateKey(selectedDate);
    fireEvent.click(screen.getByRole("gridcell", {
      name: new RegExp(selectedDate.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })),
    }));
    fireEvent.click(screen.getByRole("button", { name: "Add reminder" }));
    fireEvent.change(screen.getByRole("textbox", { name: "New reminder note" }), {
      target: { value: "Drink water" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Reminder emoji" }), {
      target: { value: "💧" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Set reminder time (9:00 AM)" }));
    fireEvent.click(screen.getByRole("button", { name: "Set hour to 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Set minute to 35" }));
    fireEvent.click(screen.getByRole("button", { name: "PM" }));
    expect(screen.getByRole("button", { name: "Set reminder time (2:35 PM)" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    fireEvent.click(screen.getByRole("button", { name: "Add reminder note" }));

    expect(addReminder).toHaveBeenCalledWith({
      date: selectedKey,
      time: "14:35",
      emoji: "💧",
      text: "Drink water",
    });
    expect(screen.getByText("Drink water")).toBeInTheDocument();

    const followingDate = new Date(selectedDate);
    followingDate.setDate(followingDate.getDate() + 1);
    fireEvent.click(screen.getByRole("gridcell", {
      name: followingDate.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }),
    }));
    expect(screen.queryByText("Drink water")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("gridcell", {
      name: new RegExp(selectedDate.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })),
    }));
    fireEvent.click(screen.getByRole("button", { name: "Delete reminder: Drink water" }));
    expect(screen.queryByText("Drink water")).not.toBeInTheDocument();
    expect(screen.getByText("No reminders for this day")).toBeInTheDocument();
  });
});
