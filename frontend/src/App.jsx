import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import ExploreVault from './pages/ExploreVault';
import Dashboard from './pages/Dashboard';
import AddToVault from './pages/AddToVault';
import ProjectDetail from './pages/ProjectDetail';
import ProtectedRoute from './components/ProtectedRoute';
import Footer from './components/Footer';
import LoginModal from './components/LoginModal';

// Key stored in sessionStorage so the popup shows once per browser session,
// not on every page reload within the same visit.
const POPUP_KEY = 'cc_welcome_shown';

function App() {
  const [showWelcomePopup, setShowWelcomePopup] = useState(false);
  const token = localStorage.getItem('token');

  useEffect(() => {
    // Only show for guests who haven't seen it this session
    if (!token && !sessionStorage.getItem(POPUP_KEY)) {
      const timer = setTimeout(() => {
        setShowWelcomePopup(true);
        sessionStorage.setItem(POPUP_KEY, '1');
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [token]);

  return (
    <Router>
      <div className="min-h-screen bg-slate-950 text-white flex flex-col relative overflow-hidden">
        {/* Abstract glowing orb backgrounds */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-cyan-500/20 rounded-full blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/20 rounded-full blur-[120px] pointer-events-none"></div>

        <Navbar />
        <main className="container mx-auto px-4 py-8 flex-1 z-10 relative">
          <Routes>
            <Route path="/" element={<Home />} />

            {/* Protected Routes */}
            <Route element={<ProtectedRoute />}>
              <Route path="/explore" element={<ExploreVault />} />
              <Route path="/project/:id" element={<ProjectDetail />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/add-to-vault" element={<AddToVault />} />
            </Route>
          </Routes>
        </main>
        <Footer />

        {/* First-visit welcome login popup */}
        <LoginModal isOpen={showWelcomePopup} onClose={() => setShowWelcomePopup(false)} />
      </div>
    </Router>
  );
}

export default App;
