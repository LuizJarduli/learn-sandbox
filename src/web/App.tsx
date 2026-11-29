import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useStudioState } from './hooks/useStudioState.js';
import { LessonPreviewPage } from './pages/LessonPreviewPage.js';
import { StudioHomePage } from './pages/StudioHomePage.js';

export function App() {
  const studio = useStudioState();

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<StudioHomePage studio={studio} />} />
        <Route path="/tracks/:trackId" element={<StudioHomePage studio={studio} />} />
        <Route
          path="/tracks/:trackId/units/:unitId/lessons/:lessonId"
          element={<LessonPreviewPage studio={studio} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
