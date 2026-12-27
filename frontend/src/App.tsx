import { type FormEvent, useEffect, useState } from "react";
import { createTask, listTasks, setDone, setPriority, type Task } from "./api";

const PRIORITIES = ["low", "medium", "high"] as const;

export function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [priority, setNewPriority] = useState<string>("medium");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listTasks()
      .then(setTasks)
      .catch((e: Error) => setError(e.message));
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const task = await createTask(title, priority);
      setTasks((prev) => [task, ...prev]);
      setTitle("");
      setNewPriority("medium");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function toggle(task: Task) {
    try {
      const updated = await setDone(task.id, !task.done);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function changePriority(task: Task, next: string) {
    try {
      const updated = await setPriority(task.id, next);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <main>
      <h1>Taskboard</h1>
      <form onSubmit={onSubmit}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New task"
        />
        <select
          value={priority}
          onChange={(e) => setNewPriority(e.target.value)}
          aria-label="Priority"
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <button type="submit">Add</button>
      </form>
      {error && <p className="error">Could not reach the API: {error}</p>}
      <ul>
        {tasks.map((task) => (
          <li key={task.id} className={task.done ? "done" : ""}>
            <label>
              <input
                type="checkbox"
                checked={task.done}
                onChange={() => toggle(task)}
              />
              {task.title}
            </label>
            <select
              className={`priority ${task.priority}`}
              value={task.priority}
              onChange={(e) => changePriority(task, e.target.value)}
              aria-label={`Priority for ${task.title}`}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </main>
  );
}
