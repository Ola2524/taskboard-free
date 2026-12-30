import { type FormEvent, useEffect, useState } from "react";
import { createTask, listTasks, setDone, setPriority, type Task } from "./api";

export function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [priority, setFormPriority] = useState("medium");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listTasks().then(setTasks).catch((e: Error) => setError(e.message));
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const task = await createTask(title, priority);
      setTasks((prev) => [task, ...prev]);
      setTitle("");
      setFormPriority("medium");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function changePriority(task: Task, value: string) {
    try {
      const updated = await setPriority(task.id, value);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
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

  return (
    <main>
      <h1>Taskboard</h1>
      <form onSubmit={onSubmit}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New task" />
        <select
          aria-label="Priority"
          value={priority}
          onChange={(e) => setFormPriority(e.target.value)}
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <button type="submit">Add</button>
      </form>
      {error && <p className="error">Could not reach the API: {error}</p>}
      <ul>
        {tasks.map((task) => (
          <li key={task.id} data-priority={task.priority} className={task.done ? "done" : ""}>
            <label>
              <input type="checkbox" checked={task.done} onChange={() => toggle(task)} />
              {task.title}
            </label>
            <select
              aria-label={`Priority for ${task.title}`}
              value={task.priority}
              onChange={(e) => changePriority(task, e.target.value)}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            <span className={`badge badge-${task.priority}`}>{task.priority}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
