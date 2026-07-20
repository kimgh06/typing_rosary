import { createBrowserRouter } from "react-router";
import { App } from "./App";
import { ErrorPage } from "./pages/ErrorPage";
import { HistoryPage } from "./pages/HistoryPage";
import { HomePage } from "./pages/HomePage";
import { PracticePage } from "./pages/PracticePage";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: App,
    ErrorBoundary: ErrorPage,
    children: [
      {
        index: true,
        Component: HomePage,
      },
      {
        path: "practice",
        Component: PracticePage,
      },
      {
        path: "history",
        Component: HistoryPage,
      },
    ],
  },
]);
