export type Task = {
  id: number;
  title: string;
  done: boolean;
  priority: string;
  createdAt: string;
};

const API_URL = (
  import.meta.env.VITE_API_URL ?? "http://localhost:4000"
).replace(/\/$/, "");

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json() as Promise<T>;
}

export const listTasks = () => call<Task[]>("/tasks");
export const createTask = (title: string, priority: string = "medium") =>
  call<Task>("/tasks", {
    method: "POST",
    body: JSON.stringify({ title, priority }),
  });
export const setPriority = (id: number, priority: string) =>
  call<Task>(`/tasks/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ priority }),
  });
export const setDone = (id: number, done: boolean) =>
  call<Task>(`/tasks/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ done }),
  });
