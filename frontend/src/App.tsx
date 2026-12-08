import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Bug } from 'lucide-react';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import ExploreVault from './pages/ExploreVault';
import Dashboard from './pages/Dashboard';
import AddToVault from './pages/AddToVault';
import ProjectDetail from './pages/ProjectDetail';
import AdminDashboard from './pages/AdminDashboard';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import Footer from './components/Footer';
import LoginModal from './components/LoginModal';
import BugReportModal from './components/BugReportModal';
import { getValidToken } from './utils/api';

// Key stored in sessionStorage so the popup shows once per browser session,
// not on every page reload within the same visit.
const POPUP_KEY = 'cc_welcome_shown';

function App() {
  const [showWelcomePopup, setShowWelcomePopup] = useState(false);
  const [showBugReport, setShowBugReport] = useState(false);
  const token = getValidToken();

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
      <div className="min-h-screen bg-slate-950 text-white flex flex-col relative">
        {/* Abstract glowing orb backgrounds */}
        <div className="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-cyan-500/20 rounded-full blur-[120px] pointer-events-none z-0"></div>
        <div className="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/20 rounded-full blur-[120px] pointer-events-none z-0"></div>

        <Navbar />
        <main className="container mx-auto px-4 py-8 pb-24 md:pb-8 flex-1 z-10 relative">
          <Routes>
            <Route path="/" element={<Home />} />

            {/* Protected Routes */}
            <Route element={<ProtectedRoute />}>
              <Route path="/explore" element={<ExploreVault />} />
              <Route path="/project/:id" element={<ProjectDetail />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/add-to-vault" element={<AddToVault />} />
            </Route>

            {/* SuperAdmin-only Route */}
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<AdminDashboard />} />
            </Route>
          </Routes>
        </main>
        <Footer />

        {/* Floating bug report button — fixed bottom-right, always visible */}
        <button
          type="button"
          onClick={() => setShowBugReport(true)}
          title="Report a bug or issue"
          className="fixed bottom-20 md:bottom-6 right-6 z-40 flex items-center gap-2 bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 hover:border-red-500/50 text-gray-400 hover:text-red-400 px-3 py-2 rounded-full shadow-lg transition-all duration-200 text-xs font-medium backdrop-blur-sm"
        >
          <Bug size={14} />
          <span className="hidden sm:inline">Report a Bug</span>
        </button>

        {/* First-visit welcome login popup */}
        <LoginModal isOpen={showWelcomePopup} onClose={() => setShowWelcomePopup(false)} />
        <BugReportModal isOpen={showBugReport} onClose={() => setShowBugReport(false)} />
      </div>
    </Router>
  );
}

export default App;
