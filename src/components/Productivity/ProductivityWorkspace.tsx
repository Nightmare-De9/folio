import React, { useState } from 'react';
import { Calendar, CheckCircle2, Circle, Plus, Repeat, Target, Trash2 } from 'lucide-react';
import { GoalItem, HabitItem, PaperTemplate, TaskItem, TimeBlock } from '../../types/folio';

interface ProductivityWorkspaceProps {
  tasks: TaskItem[];
  habits: HabitItem[];
  timeBlocks: TimeBlock[];
  goals: GoalItem[];
  onAddTask: (task: Omit<TaskItem, 'id' | 'createdAt'>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onToggleHabitDate: (habitId: string, date: string) => void;
  onAddHabit: (name: string) => void;
  onAddTimeBlock: (block: Omit<TimeBlock, 'id'>) => void;
  onDeleteTimeBlock: (id: string) => void;
  onUpdateGoalProgress: (id: string, delta: number) => void;
  onAddGoal: (title: string, metric: string, target: number) => void;
  onCreatePlannerPage: (template: PaperTemplate, title: string) => void;
}

export const ProductivityWorkspace: React.FC<ProductivityWorkspaceProps> = ({
  tasks,
  habits,
  timeBlocks,
  goals,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onToggleHabitDate,
  onAddHabit,
  onAddTimeBlock,
  onDeleteTimeBlock,
  onUpdateGoalProgress,
  onAddGoal,
  onCreatePlannerPage,
}) => {
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [taskRecurring, setTaskRecurring] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('none');
  const [habitName, setHabitName] = useState('');
  const [blockTitle, setBlockTitle] = useState('');
  const [blockHour, setBlockHour] = useState(10);
  const [blockDuration, setBlockDuration] = useState(1);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState(10);

  const last7Days = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().slice(0, 10);
  });

  const dayBlocks = timeBlocks
    .filter((b) => b.date === selectedDate)
    .sort((a, b) => a.startHour - b.startHour);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--folio-bg)]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--folio-border)] bg-[var(--folio-surface)] px-6 py-4">
        <div>
          <h2 className="font-editorial text-2xl font-semibold">Planners, Tasks & Time-Blocking</h2>
          <p className="text-xs text-[var(--folio-ink-muted)]">
            Daily scheduling, recurring checklists, habit streaks, and milestone goals
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onCreatePlannerPage('planner-daily', `Daily Plan · ${selectedDate}`)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 text-xs font-medium hover:border-[var(--folio-accent)] whitespace-nowrap shrink-0"
          >
            <Calendar className="h-3.5 w-3.5" /> Open Daily Sheet
          </button>
          <button
            type="button"
            onClick={() => onCreatePlannerPage('planner-weekly', `Weekly Plan · ${selectedDate}`)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--folio-accent)] px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" /> Weekly Sheet
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Tasks & Recurring Checklists */}
          <div className="space-y-4 rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-5 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[var(--folio-border)] pb-3">
              <h3 className="font-editorial text-lg font-semibold">Tasks & Checklists</h3>
              <span className="font-mono-tabular text-xs text-[var(--folio-ink-muted)]">
                {tasks.filter((t) => !t.completed).length} open
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!taskTitle.trim()) return;
                onAddTask({
                  title: taskTitle.trim(),
                  completed: false,
                  dueDate: selectedDate,
                  priority: taskPriority,
                  recurring: taskRecurring,
                  category: 'General',
                });
                setTaskTitle('');
              }}
              className="space-y-2"
            >
              <input
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Add task or recurring reminder..."
                className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 text-xs outline-none"
              />
              <div className="flex items-center gap-2">
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as any)}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1 text-xs"
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                </select>
                <select
                  value={taskRecurring}
                  onChange={(e) => setTaskRecurring(e.target.value as any)}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1 text-xs"
                >
                  <option value="none">One-time</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
                <button
                  type="submit"
                  className="ml-auto rounded bg-[var(--folio-accent)] px-3 py-1 text-xs font-medium text-white"
                >
                  Add
                </button>
              </div>
            </form>

            <div className="max-h-80 space-y-2 overflow-auto pt-1">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start justify-between gap-2 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-2.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className="flex flex-1 items-start gap-2 text-left"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--folio-accent)]" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--folio-ink-subtle)]" />
                    )}
                    <div>
                      <div className={task.completed ? 'line-through opacity-50' : 'font-medium'}>{task.title}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[var(--folio-ink-muted)]">
                        <span className="capitalize">{task.priority}</span>
                        {task.dueDate && (
                          <>
                            <span>·</span>
                            <span className="font-mono-tabular">{task.dueDate}</span>
                          </>
                        )}
                        {task.recurring && task.recurring !== 'none' && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 capitalize">
                              <Repeat className="h-2.5 w-2.5" /> {task.recurring}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    className="text-[var(--folio-ink-subtle)] hover:text-red-600"
                    aria-label="Delete task"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Daily Time-Blocking Schedule */}
          <div className="space-y-4 rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--folio-border)] pb-3">
              <h3 className="font-editorial text-lg font-semibold">Time-Blocking</h3>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="font-mono-tabular rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-1 text-xs outline-none"
              />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!blockTitle.trim()) return;
                onAddTimeBlock({
                  date: selectedDate,
                  startHour: blockHour,
                  durationHours: blockDuration,
                  title: blockTitle.trim(),
                  category: 'deep-work',
                });
                setBlockTitle('');
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                value={blockTitle}
                onChange={(e) => setBlockTitle(e.target.value)}
                placeholder="Focus block title..."
                className="min-w-[160px] flex-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 text-xs outline-none"
              />
              <select
                value={blockHour}
                onChange={(e) => setBlockHour(Number(e.target.value))}
                className="font-mono-tabular rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1.5 text-xs"
              >
                {Array.from({ length: 15 }).map((_, i) => {
                  const hr = i + 7;
                  return (
                    <option key={hr} value={hr}>
                      {String(hr).padStart(2, '0')}:00
                    </option>
                  );
                })}
              </select>
              <select
                value={blockDuration}
                onChange={(e) => setBlockDuration(Number(e.target.value))}
                className="font-mono-tabular rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1.5 text-xs"
              >
                <option value={0.5}>30m</option>
                <option value={1}>1h</option>
                <option value={1.5}>1.5h</option>
                <option value={2}>2h</option>
                <option value={3}>3h</option>
              </select>
              <button
                type="submit"
                className="rounded bg-[var(--folio-accent)] px-3 py-1.5 text-xs font-medium text-white"
              >
                Schedule
              </button>
            </form>

            <div className="space-y-2">
              {dayBlocks.length === 0 ? (
                <p className="rounded border border-dashed border-[var(--folio-border)] p-6 text-center text-xs text-[var(--folio-ink-muted)]">
                  No time blocks scheduled for {selectedDate}.
                </p>
              ) : (
                dayBlocks.map((b) => {
                  const startStr = `${String(Math.floor(b.startHour)).padStart(2, '0')}:${b.startHour % 1 === 0.5 ? '30' : '00'}`;
                  const endHour = b.startHour + b.durationHours;
                  const endStr = `${String(Math.floor(endHour)).padStart(2, '0')}:${endHour % 1 === 0.5 ? '30' : '00'}`;
                  return (
                    <div
                      key={b.id}
                      className="flex items-center justify-between rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular text-[11px] font-semibold text-[var(--folio-accent)]">
                          {startStr}–{endStr}
                        </span>
                        <span className="font-medium">{b.title}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteTimeBlock(b.id)}
                        className="text-[var(--folio-ink-subtle)] hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Habit Tracker */}
          <div className="space-y-4 rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-5 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[var(--folio-border)] pb-3">
              <h3 className="font-editorial text-lg font-semibold">Habit Tracker (7-Day Matrix)</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!habitName.trim()) return;
                  onAddHabit(habitName.trim());
                  setHabitName('');
                }}
                className="flex gap-1.5"
              >
                <input
                  value={habitName}
                  onChange={(e) => setHabitName(e.target.value)}
                  placeholder="New habit..."
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-1 text-xs outline-none"
                />
                <button
                  type="submit"
                  className="rounded border border-[var(--folio-border)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--folio-surface-alt)]"
                >
                  Add
                </button>
              </form>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[11px] text-[var(--folio-ink-muted)]">
                    <th className="py-2 text-left font-medium">Habit</th>
                    {last7Days.map((d) => (
                      <th key={d} className="font-mono-tabular px-1.5 py-2 text-center font-medium">
                        {d.slice(5)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--folio-border)]">
                  {habits.map((h) => (
                    <tr key={h.id}>
                      <td className="py-2.5 pr-3 font-medium">{h.name}</td>
                      {last7Days.map((d) => {
                        const done = h.completedDates.includes(d);
                        return (
                          <td key={d} className="px-1.5 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => onToggleHabitDate(h.id, d)}
                              className={`h-6 w-6 rounded border text-[10px] font-semibold transition-colors ${
                                done
                                  ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                                  : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)]'
                              }`}
                            >
                              {done ? '✓' : ''}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Goal Tracking */}
          <div className="space-y-4 rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-5 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[var(--folio-border)] pb-3">
              <h3 className="font-editorial flex items-center gap-2 text-lg font-semibold">
                <Target className="h-4 w-4 text-[var(--folio-accent)]" /> Goals
              </h3>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!goalTitle.trim()) return;
                onAddGoal(goalTitle.trim(), 'Units', goalTarget);
                setGoalTitle('');
              }}
              className="flex gap-1.5"
            >
              <input
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="New goal..."
                className="flex-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-1 text-xs outline-none"
              />
              <input
                type="number"
                min={1}
                value={goalTarget}
                onChange={(e) => setGoalTarget(Number(e.target.value))}
                className="font-mono-tabular w-16 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1 text-xs"
              />
              <button
                type="submit"
                className="rounded bg-[var(--folio-accent)] px-2.5 py-1 text-xs font-medium text-white"
              >
                Add
              </button>
            </form>

            <div className="space-y-3">
              {goals.map((g) => {
                const pct = Math.min(100, Math.round((g.current / Math.max(1, g.target)) * 100));
                return (
                  <div key={g.id} className="rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-3 text-xs">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="font-semibold">{g.title}</span>
                      <span className="font-mono-tabular text-[11px] text-[var(--folio-ink-muted)]">
                        {g.current} / {g.target} ({pct}%)
                      </span>
                    </div>
                    <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                      <div className="h-full bg-[var(--folio-accent)] transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--folio-ink-muted)]">
                      <span>Target: {g.deadline}</span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => onUpdateGoalProgress(g.id, -1)}
                          className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-0.5"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateGoalProgress(g.id, 1)}
                          className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-0.5"
                        >
                          +1
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
