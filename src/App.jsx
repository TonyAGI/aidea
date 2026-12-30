import { Navigate, Route, Routes } from 'react-router-dom';
import Agent from './pages/Agent';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Agent />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
