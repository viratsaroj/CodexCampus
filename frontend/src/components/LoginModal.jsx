import { useState } from 'react';
import { X, Building2, Send, CheckCircle } from 'lucide-react';
import BASE_URL from '../utils/api';
import { api } from '../utils/api';

const LoginModal = ({ isOpen, onClose }) => {
  // step: 'gate' | 'choose' | 'student' | 'faculty'
  // mode: 'login' | 'signup'
  const [step, setStep] = useState('gate');
  const [mode, setMode] = useState('login');

  // shared fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // signup-only fields
  const [otp, setOtp] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [course, setCourse] = useState('');
  const [branch, setBranch] = useState('');
  const [gradYear, setGradYear] = useState('');
  const [mobile, setMobile] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Request Access state
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [blockedDomain, setBlockedDomain] = useState('');
  const [reqName, setReqName] = useState('');
  const [reqCollege, setReqCollege] = useState('');
  const [reqMessage, setReqMessage] = useState('');
  const [reqLoading, setReqLoading] = useState(false);
  const [reqSuccess, setReqSuccess] = useState(false);

  if (!isOpen) return null;

  const resetForm = () => {
    setStep('gate');
    setMode('login');
    setEmail('');
    setPassword('');
    setOtp('');
    setDeptCode('');
    setFullName('');
    setCollegeName('');
    setCourse('');
    setBranch('');
    setGradYear('');
    setMobile('');
    setOtpSent(false);
    setError('');
    setShowRequestForm(false);
    setBlockedDomain('');
    setReqName('');
    setReqCollege('');
    setReqMessage('');
    setReqSuccess(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    setError('');
    setOtpSent(false);
    setOtp('');
    setPassword('');
    // stay on the current role step (student/faculty) — only reset form fields
  };

  // ── LOGIN ──────────────────────────────────────────────
  const handleLogin = async () => {
    if (!email || !password) { setError('Email and password are required'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      handleClose();
      window.location.reload();
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  // ── SIGNUP: Send OTP ───────────────────────────────────
  const handleSendOtp = async () => {
    if (!email) { setError('Email is required'); return; }
    setLoading(true);
    setError('');
    setShowRequestForm(false);
    try {
      const body = { email };
      if (step === 'faculty') body.departmentCode = deptCode;

      const res = await fetch(`${BASE_URL}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      // Backend signals domain not registered — show Request Access form
      if (res.status === 403 && data.error === 'DOMAIN_NOT_REGISTERED') {
        setBlockedDomain(data.domain || email.split('@')[1]);
        setShowRequestForm(true);
        return;
      }

      if (!res.ok) throw new Error(data.error);
      setOtpSent(true);
    } catch (err) {
      setError(err.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  // ── Request College Access ─────────────────────────────
  const handleRequestAccess = async () => {
    if (!reqName || !reqCollege) { setError('Your name and college name are required'); return; }
    setReqLoading(true);
    setError('');
    try {
      const data = await api.publicPost('/api/auth/request-college', {
        studentName: reqName,
        studentEmail: email,
        collegeName: reqCollege,
        message: reqMessage,
      });
      if (data.error) throw new Error(data.error);
      setReqSuccess(true);
    } catch (err) {
      setError(err.message || 'Failed to submit request');
    } finally {
      setReqLoading(false);
    }
  };

  // ── SIGNUP: Register ───────────────────────────────────
  const handleRegister = async () => {
    if (!otp || !password || !fullName) { setError('Fill all required fields'); return; }
    setLoading(true);
    setError('');
    try {
      const body = {
        fullName, email, password, mobile, collegeName, course, branch,
        gradYear: gradYear ? parseInt(gradYear) : null,
        otp,
      };
      if (step === 'faculty') body.departmentCode = deptCode;

      const res = await fetch(`${BASE_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      handleClose();
      window.location.reload();
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = "w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition";

  // ── Mode toggle pill ───────────────────────────────────
  const ModeSwitcher = ({ accentColor = 'cyan' }) => {
    const btnClass = accentColor === 'blue'
      ? 'text-blue-400 hover:underline font-medium'
      : 'text-cyan-400 hover:underline font-medium';
    return (
      <div className="text-center text-sm text-gray-400 mt-2">
        {mode === 'signup' ? (
          <>Already have an account?{' '}
            <button className={btnClass} onClick={() => switchMode('login')}>
              Login here
            </button>
          </>
        ) : (
          <>New user?{' '}
            <button className={btnClass} onClick={() => switchMode('signup')}>
              Sign up here
            </button>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={handleClose}>
      <div className="glass bg-slate-900/90 w-full max-w-md rounded-2xl p-8 relative mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <button onClick={handleClose} className="absolute top-4 right-4 text-gray-400 hover:text-white transition">
          <X size={20} />
        </button>

        {/* ── Step 0: Login or Signup gate ── */}
        {step === 'gate' && (
          <div className="space-y-6 text-center">
            <h2 className="text-2xl font-bold">Welcome to CodexCampus</h2>
            <p className="text-gray-400 text-sm">Let's get you in</p>
            <button
              onClick={() => { setMode('login'); setStep('choose'); }}
              className="w-full py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 font-semibold hover:opacity-90 transition shadow-lg shadow-cyan-500/20"
            >
              Already have an account? &nbsp;Login here
            </button>
            <button
              onClick={() => { setMode('signup'); setStep('choose'); }}
              className="w-full py-4 rounded-xl bg-slate-800/80 border border-slate-600 font-semibold hover:bg-slate-700/80 transition"
            >
              New user? &nbsp;Sign up here
            </button>
          </div>
        )}

        {/* ── Step 1: Choose Role ── */}
        {step === 'choose' && (
          <div className="space-y-6 text-center">
            <button onClick={() => setStep('gate')} className="text-sm text-cyan-400 hover:underline block">← Back</button>
            <h2 className="text-2xl font-bold">{mode === 'login' ? 'Log in as…' : 'Sign up as…'}</h2>
            <p className="text-gray-400 text-sm">Choose your role to continue</p>
            <button onClick={() => setStep('student')} className="w-full py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 font-semibold hover:opacity-90 transition shadow-lg shadow-cyan-500/20">
              🎓 Student
            </button>
            <button onClick={() => setStep('faculty')} className="w-full py-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold hover:opacity-90 transition shadow-lg shadow-blue-500/20">
              🏫 Faculty / Department
            </button>
          </div>
        )}

        {/* ── Step 2: Student Form ── */}
        {step === 'student' && (
          <div className="space-y-4">
            <button onClick={() => { setStep('choose'); setError(''); }} className="text-sm text-cyan-400 hover:underline">← Back</button>
            <h2 className="text-2xl font-bold">
              {mode === 'login' ? 'Student Login' : 'Student Sign Up'}
            </h2>

            {error && <p className="text-red-400 text-sm bg-red-500/10 p-2 rounded">{error}</p>}

            {/* ── LOGIN mode ── */}
            {mode === 'login' && (
              <>
                <p className="text-gray-400 text-xs">Use the email and password you registered with</p>
                <input type="email" placeholder="your@college.edu" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
                <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
                <button onClick={handleLogin} disabled={loading} className="w-full py-3 rounded-lg bg-cyan-500 hover:bg-cyan-600 font-semibold transition disabled:opacity-50">
                  {loading ? 'Logging in...' : 'Login'}
                </button>
                <ModeSwitcher accentColor="cyan" />
              </>
            )}

            {/* ── SIGNUP mode ── */}
            {mode === 'signup' && (
              <>
                <p className="text-gray-400 text-xs">Use your college or institutional email address</p>
                <input type="email" placeholder="your@college.edu" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />

                {/* ── Request Access Panel (domain not registered) ── */}
                {showRequestForm && (
                  <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4 space-y-3">
                    {reqSuccess ? (
                      <div className="text-center py-2 space-y-2">
                        <CheckCircle size={32} className="text-emerald-400 mx-auto" />
                        <p className="text-emerald-400 font-semibold text-sm">Request submitted!</p>
                        <p className="text-gray-400 text-xs">We'll email you at <span className="text-white">{email}</span> once your college is approved.</p>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center space-x-2">
                          <Building2 size={16} className="text-yellow-400 flex-shrink-0" />
                          <p className="text-yellow-300 text-sm font-medium">
                            <span className="text-white">@{blockedDomain}</span> is not on CodexCampus yet
                          </p>
                        </div>
                        <p className="text-gray-400 text-xs">Fill the form below and we'll review your college and notify you by email.</p>
                        {error && <p className="text-red-400 text-xs bg-red-500/10 p-2 rounded">{error}</p>}
                        <input
                          type="text"
                          placeholder="Your Full Name*"
                          value={reqName}
                          onChange={(e) => setReqName(e.target.value)}
                          className={inputClass}
                        />
                        <input
                          type="text"
                          placeholder="College / University Name*"
                          value={reqCollege}
                          onChange={(e) => setReqCollege(e.target.value)}
                          className={inputClass}
                        />
                        <textarea
                          rows={2}
                          placeholder="Any message for us? (optional)"
                          value={reqMessage}
                          onChange={(e) => setReqMessage(e.target.value)}
                          className={inputClass}
                        />
                        <button
                          onClick={handleRequestAccess}
                          disabled={reqLoading}
                          className="w-full py-2.5 rounded-lg bg-gradient-to-r from-yellow-500 to-orange-500 font-semibold text-sm hover:opacity-90 transition disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                          <Send size={14} />
                          {reqLoading ? 'Submitting...' : 'Request Access for My College'}
                        </button>
                      </>
                    )}
                  </div>
                )}

                {!otpSent && !showRequestForm ? (
                  <>
                    <button onClick={handleSendOtp} disabled={loading} className="w-full py-3 rounded-lg bg-cyan-500 hover:bg-cyan-600 font-semibold transition disabled:opacity-50">
                      {loading ? 'Sending...' : 'Send OTP'}
                    </button>
                    <ModeSwitcher accentColor="cyan" />
                  </>
                ) : !otpSent && showRequestForm ? null : (
                  <>
                    <input type="text" placeholder="Enter 6-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value)} className={inputClass} maxLength={6} />
                    <input type="text" placeholder="Full Name*" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
                    <input type="password" placeholder="Create Password*" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
                    <input type="text" placeholder="College Name" value={collegeName} onChange={(e) => setCollegeName(e.target.value)} className={inputClass} />
                    <div className="grid grid-cols-2 gap-3">
                      <input type="text" placeholder="Course" value={course} onChange={(e) => setCourse(e.target.value)} className={inputClass} />
                      <input type="text" placeholder="Branch" value={branch} onChange={(e) => setBranch(e.target.value)} className={inputClass} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input type="number" placeholder="Grad Year" value={gradYear} onChange={(e) => setGradYear(e.target.value)} className={inputClass} />
                      <input type="tel" placeholder="Mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} className={inputClass} />
                    </div>
                    <button onClick={handleRegister} disabled={loading} className="w-full py-3 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 font-semibold hover:opacity-90 transition disabled:opacity-50">
                      {loading ? 'Creating Account...' : 'Verify & Create Account'}
                    </button>
                    <ModeSwitcher accentColor="cyan" />
                  </>
                )}
              </>
            )}
          </div>
        )}

        {/* ── Step 3: Faculty Form ── */}
        {step === 'faculty' && (
          <div className="space-y-4">
            <button onClick={() => { setStep('choose'); setError(''); }} className="text-sm text-cyan-400 hover:underline">← Back</button>
            <h2 className="text-2xl font-bold">
              {mode === 'login' ? 'Faculty / Department Login' : 'Faculty / Department Sign Up'}
            </h2>

            {error && <p className="text-red-400 text-sm bg-red-500/10 p-2 rounded">{error}</p>}

            {/* ── LOGIN mode ── */}
            {mode === 'login' && (
              <>
                <p className="text-gray-400 text-xs">Use the email and password you registered with</p>
                <input type="email" placeholder="Faculty Email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
                <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
                <button onClick={handleLogin} disabled={loading} className="w-full py-3 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold hover:opacity-90 transition disabled:opacity-50">
                  {loading ? 'Logging in...' : 'Login'}
                </button>
                <ModeSwitcher accentColor="blue" />
              </>
            )}

            {/* ── SIGNUP mode ── */}
            {mode === 'signup' && (
              <>
                <p className="text-gray-400 text-xs">Enter your college's unique department code</p>
                <input type="text" placeholder="Department Code (e.g. VBSPU-IT-2024)" value={deptCode} onChange={(e) => setDeptCode(e.target.value)} className={inputClass} />
                <input type="email" placeholder="Faculty Email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />

                {!otpSent ? (
                  <>
                    <button onClick={handleSendOtp} disabled={loading} className="w-full py-3 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold hover:opacity-90 transition disabled:opacity-50">
                      {loading ? 'Verifying...' : 'Verify Code & Send OTP'}
                    </button>
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          window.location.href = 'mailto:codexcampushq@gmail.com?subject=Request%20for%20College%20Department%20Code&body=College%20Name%3A%20%0ADepartment%3A%20%0AContact%20Person%3A%20';
                        }}
                        className="text-sm text-yellow-400 hover:underline"
                      >
                        Don't have a code? Request College Code →
                      </button>
                    </div>
                    <ModeSwitcher accentColor="blue" />
                  </>
                ) : (
                  <>
                    <input type="text" placeholder="Enter 6-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value)} className={inputClass} maxLength={6} />
                    <input type="text" placeholder="Full Name*" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
                    <input type="password" placeholder="Create Password*" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
                    <input type="text" placeholder="College Name" value={collegeName} onChange={(e) => setCollegeName(e.target.value)} className={inputClass} />
                    <input type="tel" placeholder="Mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} className={inputClass} />
                    <button onClick={handleRegister} disabled={loading} className="w-full py-3 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold hover:opacity-90 transition disabled:opacity-50">
                      {loading ? 'Creating Account...' : 'Verify & Create Account'}
                    </button>
                    <ModeSwitcher accentColor="blue" />
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default LoginModal;
