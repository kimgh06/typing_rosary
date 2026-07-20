import { Outlet } from "react-router";

export function App() {
  return (
    <div className="app-shell">
      <Outlet />
    </div>
  );
}
