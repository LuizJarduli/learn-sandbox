import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useStudioState } from './hooks/useStudioState.js';
import { CheckpointExamPage } from './pages/CheckpointExamPage.js';
import { LessonWorkspacePage } from './pages/LessonWorkspacePage.js';
import { NotebookPage } from './pages/NotebookPage.js';
import { SpacedReviewPage } from './pages/SpacedReviewPage.js';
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
          element={<LessonWorkspacePage studio={studio} />}
        />
        <Route
          path="/tracks/:trackId/units/:unitId/exam"
          element={<CheckpointExamPage studio={studio} />}
        />
        <Route path="/tracks/:trackId/notebook" element={<NotebookPage studio={studio} />} />
        <Route path="/review" element={<SpacedReviewPage studio={studio} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
