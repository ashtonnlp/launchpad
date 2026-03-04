import { createBrowserRouter } from "react-router";
import { Layout } from "./components/Layout";
import { MissionControl } from "./components/MissionControl";
import { AnnouncementsList } from "./components/AnnouncementsList";
import { AnnouncementForm } from "./components/AnnouncementForm";
import { AnnouncementAnalytics } from "./components/AnnouncementAnalytics";
import { SettingsPage } from "./components/SettingsPage";
import { EventTrackers } from "./components/EventTrackers";
import { EventTrackerForm } from "./components/EventTrackerForm";
import { SupportHubList } from "./components/SupportHubList";
import { SupportHubForm } from "./components/SupportHubForm";
import { ContentDropList } from "./components/ContentDropList";
import { ContentDropForm } from "./components/ContentDropForm";
import { VisualEditor } from "./components/VisualEditor";
import { VisualEditorLayout } from "./components/VisualEditorLayout";

export const router = createBrowserRouter([
  {
    path: "/content-drops/visual-editor",
    Component: VisualEditorLayout,
    children: [
      { index: true, Component: VisualEditor },
    ],
  },
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: MissionControl },
      { path: "broadcasts", Component: AnnouncementsList },
      { path: "broadcasts/create", Component: AnnouncementForm },
      { path: "broadcasts/edit/:id", Component: AnnouncementForm },
      { path: "broadcasts/analytics/:id", Component: AnnouncementAnalytics },
      { path: "trackers", Component: EventTrackers },
      { path: "trackers/create", Component: EventTrackerForm },
      { path: "trackers/:id", Component: EventTrackerForm },
      { path: "support-hub", Component: SupportHubList },
      { path: "support-hub/create", Component: SupportHubForm },
      { path: "support-hub/:id", Component: SupportHubForm },
      { path: "content-drops", Component: ContentDropList },
      { path: "content-drops/create", Component: ContentDropForm },
      { path: "content-drops/:id", Component: ContentDropForm },
      { path: "settings", Component: SettingsPage },
    ],
  },
]);