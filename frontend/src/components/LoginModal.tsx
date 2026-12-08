import { useState, useEffect } from 'react';
import { X, Building2, Send, CheckCircle, GraduationCap, Eye, EyeOff } from 'lucide-react';
import BASE_URL from '../utils/api';
import { api } from '../utils/api';
import { DEPARTMENTS } from '../utils/departments';

// Mobile regex — 10-digit Indian number with optional country code
const MOBILE_REGEX = /^(\+\d{1,3})?[6-9]\d{9}$/;

type Step = 'choose' | 'student' | 'faculty';
type Mode = 'login' | 'signup' | 'forgot';
type FacReqWarning = 'none' | 'already_issued' | 'pending_dept' | 'pending_email';

// ── Defined OUTSIDE LoginModal so React never remounts them on re-render ──────
// If defined inside, every keystroke creates a new component type → unmount/remount → keyboard dismisses on mobile.

interface ModeSwitcherProps {
  mode: Mode;
  accentColor: 'cyan' | 'blue';
  onSwitch: (mode: Mode) => void;
}

const ModeSwitcher = ({ mode, accentColor, onSwitch }: ModeSwitcherProps) => {
  const btnClass = accentColor === 'blue'
    ? 'text-blue-400 hover:underline font-medium'
    : 'text-cyan-400 hover:underline font-medium';
  return (
    <div className="text-center text-sm text-gray-400 mt-2">
      {mode === 'signup' ? (
        <>Already have an account?{' '}
          <button className={btnClass} onClick={() => onSwitch('login')}>Login here</button>
        </>
      ) : mode === 'login' ? (
        <>New user?{' '}
          <button className={btnClass} onClick={() => onSwitch('signup')}>Sign up here</button>
        </>
      ) : null}
    </div>
  );
};

interface ForgotPasswordFormProps {
  accentClass: string;
  error: string;
  loading: boolean;
  email: string;
  setEmail: (v: string) => void;
  forgotOtpSent: boolean;
  forgotOtp: string;
  setForgotOtp: (v: string) => void;
  newPassword: string;
  setNewPassword: (v: string) => void;
  forgotDone: boolean;
  onSendOtp: () => void;
  onReset: () => void;
  onBackToLogin: () => void;
  inputClass: string;
}

const ForgotPasswordForm = ({
  accentClass, error, loading, email, setEmail,
  forgotOtpSent, forgotOtp, setForgotOtp,
  newPassword, setNewPassword, forgotDone,
  onSendOtp, onReset, onBackToLogin, inputClass,
}: ForgotPasswordFormProps) => {
  const [showNew, setShowNew] = useState(false);
  if (forgotDone) {
    return (
      <div className="text-center space-y-3 py-4">
        <CheckCircle size={36} className="text-emerald-400 mx-auto" />
        <p className="text-emerald-400 font-semibold">Password reset successfully!</p>
        <p className="text-gray-400 text-sm">You can now log in with your new password.</p>
        <button className={`text-sm ${accentClass} hover:underline`} onClick={onBackToLogin}>
          Go to Login →
        </button>
      </div>
    );
  }
  return (
    <>
      <p className="text-gray-400 text-xs mb-3">
        Enter your registered email. We'll send a 6-digit OTP to reset your password.
      </p>
      {error && <p className="text-red-400 text-sm bg-red-500/10 p-2 rounded mb-3">{error}</p>}
      <input
        type="email"
        placeholder="Your registered email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className={inputClass}
      />
      {!forgotOtpSent ? (
        <button
          onClick={onSendOtp}
          disabled={loading}
          className={`w-full py-3 mt-3 rounded-lg font-semibold transition disabled:opacity-50 flex items-center justify-center gap-2 ${
            accentClass.includes('blue')
              ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-90'
              : 'bg-cyan-500 hover:bg-cyan-600'
          }`}
        >
          <Send size={14} />
          {loading ? 'Sending...' : 'Send Reset OTP'}
        </button>
      ) : (
        <>
          <input
            type="text"
            placeholder="Enter 6-digit OTP"
            value={forgotOtp}
            onChange={(e) => setForgotOtp(e.target.value)}
            maxLength={6}
            className={`${inputClass} mt-3`}
          />
          <div className="relative mt-3">
            <input
              type={showNew ? 'text' : 'password'}
              placeholder="New Password (min 6 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={`${inputClass} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition"
              tabIndex={-1}
            >
              {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <button
            onClick={onReset}
            disabled={loading}
            className={`w-full py-3 mt-3 rounded-lg font-semibold transition disabled:opacity-50 ${
              accentClass.includes('blue')
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-90'
                : 'bg-gradient-to-r from-cyan-500 to-blue-500 hover:opacity-90'
            }`}
          >
            {loading ? 'Resetting...' : 'Reset Password'}
          </button>
        </>
      )}
      <div className="text-center mt-3">
        <button className={`text-sm ${accentClass} hover:underline`} onClick={onBackToLogin}>
          ← Back to Login
        </button>
      </div>
    </>
  );
};

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const LoginModal = ({ isOpen, onClose }: LoginModalProps) => {
  // step: 'choose' | 'student' | 'faculty'
  // mode: 'login' | 'signup' | 'forgot'
  const [step, setStep] = useState<Step>('choose');
  const [mode, setMode] = useState<Mode>('signup');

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

  // forgot password fields
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotOtp, setForgotOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotDone, setForgotDone] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showFacultyPassword, setShowFacultyPassword] = useState(false);
  const [showFacultySignupPassword, setShowFacultySignupPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Student request access state
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [blockedDomain, setBlockedDomain] = useState('');
  const [reqName, setReqName] = useState('');
  const [reqCollege, setReqCollege] = useState('');
  const [reqMessage, setReqMessage] = useState('');
  const [reqLoading, setReqLoading] = useState(false);
  const [reqSuccess, setReqSuccess] = useState(false);

  // Faculty "Request Department Code" state
  const [showFacultyReqForm, setShowFacultyReqForm] = useState(false);
  const [facReqName, setFacReqName] = useState('');
  const [facReqEmail, setFacReqEmail] = useState('');
  const [facReqCollege, setFacReqCollege] = useState('');
  const [facReqDept, setFacReqDept] = useState('');
  const [facReqDeptSelect, setFacReqDeptSelect] = useState('');
  const [facReqDeptCustom, setFacReqDeptCustom] = useState('');
  const [facReqMessage, setFacReqMessage] = useState('');
  const [facReqLoading, setFacReqLoading] = useState(false);
  const [facReqSuccess, setFacReqSuccess] = useState(false);
  const [facReqError, setFacReqError] = useState('');
  const [facReqWarningType, setFacReqWarningType] = useState<FacReqWarning>('none');
  const [facReqExistingCode, setFacReqExistingCode] = useState('');

  // Lock background scroll and scroll to top while modal is open
  useEffect(() => {
    if (!isOpen) return;
    const scrollY = window.scrollY;
    window.scrollTo(0, 0);
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      window.scrollTo(0, scrollY);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const resetForm = () => {
    setStep('choose');
    setMode('signup');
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
    setForgotOtpSent(false);
    setForgotOtp('');
    setNewPassword('');
    setForgotDone(false);
    setError('');
    setShowRequestForm(false);
    setBlockedDomain('');
    setReqName('');
    setReqCollege('');
    setReqMessage('');
    setReqSuccess(false);
    setShowFacultyReqForm(false);
    setFacReqName('');
    setFacReqEmail('');
    setFacReqCollege('');
    setFacReqDept('');
    setFacReqDeptSelect('');
    setFacReqDeptCustom('');
    setFacReqMessage('');
    setFacReqSuccess(false);
    setFacReqError('');
    setFacReqWarningType('none');
    setFacReqExistingCode('');
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const switchMode = (newMode: Mode) => {
    setMode(newMode);
    setError('');
    setOtpSent(false);
    setOtp('');
    setPassword('');
    setForgotOtpSent(false);
    setForgotOtp('');
    setNewPassword('');
    setForgotDone(false);
  };

  // ── LOGIN ──────────────────────────────────────────────
  const handleLogin = async () => {
    if (!email || !password) { setError('Email and password are required'); return; }
    setLoading(true);
    setError('');
    try {
      // credentials:'include' so the server's HttpOnly cc_token cookie is stored
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
        credentials: 'include',
      });
      const text = await res.text();
      let data: { error?: string; token?: string; user?: { role?: string } } = {};
      try { data = JSON.parse(text) as typeof data; } catch { data = { error: text || 'Request failed' }; }
      if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`);
      // Still store the token in localStorage for the legacy getValidToken() path
      // and the user object for instant profile seeding. The server also sets an
      // HttpOnly cookie — from this point both auth paths work in parallel.
      if (data.token) localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      handleClose();
      // Superadmin goes straight to the admin panel
      if (data.user?.role === 'superadmin') {
        window.location.href = '/admin';
      } else {
        window.location.reload();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  // ── SIGNUP: Send OTP (with pre-check for existing account) ───────────────
  const handleSendOtp = async () => {
    if (!email) { setError('Email is required'); return; }
    if (step === 'faculty' && !deptCode.trim()) { setError('Department code is required'); return; }
    setLoading(true);
    setError('');
    setShowRequestForm(false);

    try {
      // Pre-check: if the email is already registered, tell the user immediately
      const checkRes = await fetch(`${BASE_URL}/api/auth/check-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const checkData = await checkRes.json() as { exists?: boolean };
      if (checkData.exists) {
        setError('An account with this email already exists. Please log in instead.');
        setLoading(false);
        return;
      }

      const body: Record<string, string> = { email };
      if (step === 'faculty') body.departmentCode = deptCode;

      const res = await fetch(`${BASE_URL}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const text = await res.text();
      let data: { error?: string; domain?: string } = {};
      try { data = JSON.parse(text) as typeof data; } catch { data = { error: text || 'Request failed' }; }

      // Backend signals domain not registered — show Request Access form
      if (res.status === 403 && data.error === 'DOMAIN_NOT_REGISTERED') {
        setBlockedDomain(data.domain ?? email.split('@')[1]);
        setShowRequestForm(true);
        return;
      }

      if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`);
      setOtpSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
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
      const data = await api.publicPost<{ error?: string }>('/api/auth/request-college', {
        studentName: reqName,
        studentEmail: email,
        collegeName: reqCollege,
        message: reqMessage,
      });
      if (data.error) throw new Error(data.error);
      setReqSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit request');
    } finally {
      setReqLoading(false);
    }
  };

  // ── Faculty Request Department Code ───────────────────
  const handleFacultyCodeRequest = async () => {
    if (!facReqName || !facReqEmail || !facReqCollege || !facReqDept) {
      setFacReqError('Name, email, college and department are all required');
      return;
    }
    setFacReqLoading(true);
    setFacReqError('');
    setFacReqWarningType('none');
    setFacReqExistingCode('');
    try {
      const res = await fetch(`${BASE_URL}/api/auth/request-faculty-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          facultyName: facReqName,
          facultyEmail: facReqEmail,
          collegeName: facReqCollege,
          department: facReqDept,
          message: facReqMessage,
        }),
      });
      const data = await res.json() as { error?: string; code?: string };
      if (!res.ok) {
        // 409 → code already issued for this dept at this college
        if (res.status === 409) {
          setFacReqWarningType('already_issued');
          if (data.code) setFacReqExistingCode(data.code);
          return;
        }
        // 400 "already under review" for this domain+dept
        const msg = data.error ?? '';
        if (msg.includes('already under review') || msg.includes('already requested')) {
          setFacReqWarningType('pending_dept');
          return;
        }
        // 400 "you already have a pending request" (same email)
        if (msg.includes('already have a pending request')) {
          setFacReqWarningType('pending_email');
          return;
        }
        throw new Error(msg || `Request failed (${res.status})`);
      }
      setFacReqSuccess(true);
    } catch (err) {
      setFacReqError(err instanceof Error ? err.message : 'Failed to submit request');
    } finally {
      setFacReqLoading(false);
    }
  };

  // ── SIGNUP: Register ───────────────────────────────────
  const handleRegister = async () => {
    if (!otp || !password || !fullName) { setError('Fill all required fields'); return; }

    if (mobile) {
      const norm = mobile.replace(/[\s\-()]/g, '');
      if (!MOBILE_REGEX.test(norm)) {
        setError('Enter a valid 10-digit mobile number (e.g. 9876543210 or +919876543210)');
        return;
      }
    }

    setLoading(true);
    setError('');
    try {
      const body: Record<string, unknown> = {
        fullName, email, password, mobile: mobile || undefined, collegeName, course, branch,
        gradYear: gradYear ? parseInt(gradYear) : null,
        otp,
      };
      if (step === 'faculty') body.departmentCode = deptCode;

      const res = await fetch(`${BASE_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        credentials: 'include',
      });
      const data = await res.json() as { error?: string; token?: string; user?: unknown };
      if (!res.ok) throw new Error(data.error);
      if (data.token) localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      handleClose();
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  // ── FORGOT PASSWORD: send OTP ──────────────────────────
  const handleForgotSendOtp = async () => {
    if (!email) { setError('Enter your registered email address'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${BASE_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const text = await res.text();
      let data: { error?: string } = {};
      try { data = JSON.parse(text) as typeof data; } catch { data = { error: text || 'Request failed' }; }
      if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`);
      setForgotOtpSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  // ── FORGOT PASSWORD: reset ─────────────────────────────
  const handleResetPassword = async () => {
    if (!forgotOtp || !newPassword) { setError('Enter the OTP and your new password'); return; }
    if (newPassword.length < 6) { setError('Password must be at least 6 characters'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${BASE_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp: forgotOtp, newPassword }),
      });
      const text = await res.text();
      let data: { error?: string } = {};
      try { data = JSON.parse(text) as typeof data; } catch { data = { error: text || 'Request failed' }; }
      if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`);
      setForgotDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  // suppress unused warning — facReqExistingCode is only used in the warning UI
  void facReqExistingCode;

  const inputClass = "w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={handleClose}>
      <div className="glass bg-slate-900/90 w-full max-w-md rounded-2xl p-8 relative mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={handleClose} className="absolute top-4 right-4 text-gray-400 hover:text-white transition">
          <X size={20} />
        </button>

        {/* ── Step 1: Choose Role ── */}
        {step === 'choose' && (
          <div className="space-y-6 text-center">
            <h2 className="text-2xl font-bold">Welcome to CodexCampus</h2>
            <p className="text-gray-400 text-sm">How would you like to continue?</p>
            <button onClick={() => { setStep('student'); setEmail(''); setPassword(''); setOtp(''); setOtpSent(false); setError(''); }} className="w-full py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 font-semibold hover:opacity-90 transition shadow-lg shadow-cyan-500/20">
              🎓 I'm a Student
            </button>
            <button onClick={() => { setStep('faculty'); setEmail(''); setPassword(''); setOtp(''); setDeptCode(''); setOtpSent(false); setError(''); }} className="w-full py-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold hover:opacity-90 transition shadow-lg shadow-blue-500/20">
              🏫 I'm Faculty / Department
            </button>
          </div>
        )}

        {/* ── Step 2: Student Form ── */}
        {step === 'student' && (
          <div className="space-y-4">
            <button onClick={() => setStep('choose')} className="text-sm text-cyan-400 hover:underline">← Back</button>
            <h2 className="text-2xl font-bold">
              {mode === 'forgot' ? 'Reset Password' : mode === 'login' ? 'Student Login' : 'Student Sign Up'}
            </h2>

            {/* ── FORGOT PASSWORD mode ── */}
            {mode === 'forgot' && (
              <ForgotPasswordForm
                accentClass="text-cyan-400" error={error} loading={loading}
                email={email} setEmail={setEmail}
                forgotOtpSent={forgotOtpSent} forgotOtp={forgotOtp} setForgotOtp={setForgotOtp}
                newPassword={newPassword} setNewPassword={setNewPassword} forgotDone={forgotDone}
                onSendOtp={handleForgotSendOtp} onReset={handleResetPassword}
                onBackToLogin={() => switchMode('login')} inputClass={inputClass}
              />
            )}

            {/* ── LOGIN mode ── */}
            {mode === 'login' && (
              <>
                {error && <p className="text-red-400 text-sm bg-red-500/10 p-2 rounded">{error}</p>}
                <p className="text-gray-400 text-xs">Use the email and password you registered with</p>
                <input type="email" placeholder="your@college.edu" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleLogin()} className={inputClass} />
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleLogin()} className={`${inputClass} pr-10`} />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition" tabIndex={-1}>
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {/* Forgot password link */}
                <div className="text-right -mt-1">
                  <button
                    className="text-xs text-cyan-400/70 hover:text-cyan-400 transition hover:underline"
                    onClick={() => switchMode('forgot')}
                  >
                    Forgot password?
                  </button>
                </div>

                <button onClick={handleLogin} disabled={loading} className="w-full py-3 rounded-lg bg-cyan-500 hover:bg-cyan-600 font-semibold transition disabled:opacity-50">
                  {loading ? 'Logging in...' : 'Login'}
                </button>
                <ModeSwitcher mode={mode} accentColor="cyan" onSwitch={switchMode} />
              </>
            )}

            {/* ── SIGNUP mode ── */}
            {mode === 'signup' && (
              <>
                {error && <p className="text-red-400 text-sm bg-red-500/10 p-2 rounded">{error}</p>}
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
                        <input type="text" placeholder="Your Full Name*" value={reqName} onChange={(e) => setReqName(e.target.value)} className={inputClass} />
                        <input type="text" placeholder="College / University Name*" value={reqCollege} onChange={(e) => setReqCollege(e.target.value)} className={inputClass} />
                        <textarea rows={2} placeholder="Any message for us? (optional)" value={reqMessage} onChange={(e) => setReqMessage(e.target.value)} className={inputClass} />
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
                      {loading ? 'Checking...' : 'Send OTP'}
                    </button>
                    <ModeSwitcher mode={mode} accentColor="cyan" onSwitch={switchMode} />
                  </>
                ) : !otpSent && showRequestForm ? null : (
                  <>
                    <input type="text" placeholder="Enter 6-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value)} className={inputClass} maxLength={6} />
                    <input type="text" placeholder="Full Name*" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
                    <div className="relative">
                      <input type={showSignupPassword ? 'text' : 'password'} placeholder="Create Password*" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputClass} pr-10`} />
                      <button type="button" onClick={() => setShowSignupPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition" tabIndex={-1}>
                        {showSignupPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    <input type="text" placeholder="College Name" value={collegeName} onChange={(e) => setCollegeName(e.target.value)} className={inputClass} />
                    <div className="grid grid-cols-2 gap-3">
                      <input type="text" placeholder="Course" value={course} onChange={(e) => setCourse(e.target.value)} className={inputClass} />
                      <select value={branch} onChange={(e) => setBranch(e.target.value)} className={inputClass}>
                        <option value="" disabled>Select Branch*</option>
                        {DEPARTMENTS.map((d) => (
                          <option key={d.value} value={d.value}>{d.value}</option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input type="number" placeholder="Grad Year" value={gradYear} onChange={(e) => setGradYear(e.target.value)} className={inputClass} />
                      <input type="tel" placeholder="Mobile (+91...)" value={mobile} onChange={(e) => setMobile(e.target.value)} className={inputClass} />
                    </div>
                    <button onClick={handleRegister} disabled={loading} className="w-full py-3 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 font-semibold hover:opacity-90 transition disabled:opacity-50">
                      {loading ? 'Creating Account...' : 'Verify & Create Account'}
                    </button>
                    <ModeSwitcher mode={mode} accentColor="cyan" onSwitch={switchMode} />
                  </>
                )}
              </>
            )}
          </div>
        )}

        {/* ── Step 3: Faculty Form ── */}
        {step === 'faculty' && (
          <div className="space-y-4">
            <button onClick={() => setStep('choose')} className="text-sm text-cyan-400 hover:underline">← Back</button>
            <h2 className="text-2xl font-bold">
              {mode === 'forgot' ? 'Reset Password' : mode === 'login' ? 'Faculty / Department Login' : 'Faculty / Department Sign Up'}
            </h2>

            {/* ── FORGOT PASSWORD mode ── */}
            {mode === 'forgot' && (
              <ForgotPasswordForm
                accentClass="text-blue-400" error={error} loading={loading}
                email={email} setEmail={setEmail}
                forgotOtpSent={forgotOtpSent} forgotOtp={forgotOtp} setForgotOtp={setForgotOtp}
                newPassword={newPassword} setNewPassword={setNewPassword} forgotDone={forgotDone}
                onSendOtp={handleForgotSendOtp} onReset={handleResetPassword}
                onBackToLogin={() => switchMode('login')} inputClass={inputClass}
              />
            )}

            {/* ── LOGIN mode ── */}
            {mode === 'login' && (
              <>
                {error && <p className="text-red-400 text-sm bg-red-500/10 p-2 rounded">{error}</p>}
                <p className="text-gray-400 text-xs">Use the email and password you registered with</p>
                <input type="email" placeholder="Faculty Email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleLogin()} className={inputClass} />
                <div className="relative">
                  <input type={showFacultyPassword ? 'text' : 'password'} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleLogin()} className={`${inputClass} pr-10`} />
                  <button type="button" onClick={() => setShowFacultyPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition" tabIndex={-1}>
                    {showFacultyPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {/* Forgot password link */}
                <div className="text-right -mt-1">
                  <button
                    className="text-xs text-blue-400/70 hover:text-blue-400 transition hover:underline"
                    onClick={() => switchMode('forgot')}
                  >
                    Forgot password?
                  </button>
                </div>

                <button onClick={handleLogin} disabled={loading} className="w-full py-3 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold hover:opacity-90 transition disabled:opacity-50">
                  {loading ? 'Logging in...' : 'Login'}
                </button>
                <ModeSwitcher mode={mode} accentColor="blue" onSwitch={switchMode} />
              </>
            )}

            {/* ── SIGNUP mode ── */}
            {mode === 'signup' && (
              <>
                {error && !showFacultyReqForm && <p className="text-red-400 text-sm bg-red-500/10 p-2 rounded">{error}</p>}

                {/* Hide these when the request form is open — faculty is getting a code, not entering one */}
                {!showFacultyReqForm && (
                  <>
                    <p className="text-gray-400 text-xs">Enter your college's unique department code</p>
                    <input type="text" placeholder="Department Code (e.g. VBSPU-IT-2024)" value={deptCode} onChange={(e) => setDeptCode(e.target.value)} className={inputClass} />
                  </>
                )}

                {/* "Don't have a code?" toggle */}
                <p className="text-xs text-blue-300/70">
                  {showFacultyReqForm ? (
                    <button type="button" className="underline hover:text-blue-300 transition font-medium"
                      onClick={() => { setShowFacultyReqForm(false); setFacReqError(''); setFacReqSuccess(false); setFacReqWarningType('none'); setFacReqExistingCode(''); setFacReqDept(''); setFacReqDeptSelect(''); setFacReqDeptCustom(''); }}>
                      ← Back to department code entry
                    </button>
                  ) : (
                    <>Don't have a code?{' '}
                      <button type="button" className="underline hover:text-blue-300 transition font-medium"
                        onClick={() => { setShowFacultyReqForm(true); setFacReqError(''); }}>
                        Request your college's department code
                      </button>
                    </>
                  )}
                </p>

                {/* ── Faculty Code Request Panel ── */}
                {showFacultyReqForm && (
                  <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4 space-y-3">
                    {facReqSuccess ? (
                      <div className="text-center py-2 space-y-2">
                        <CheckCircle size={32} className="text-emerald-400 mx-auto" />
                        <p className="text-emerald-400 font-semibold text-sm">Request submitted!</p>
                        <p className="text-gray-400 text-xs">
                          We'll email your department code to <span className="text-white">{facReqEmail}</span> within 24 hours.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center space-x-2">
                          <GraduationCap size={16} className="text-indigo-400 flex-shrink-0" />
                          <p className="text-indigo-300 text-sm font-medium">Request a Department Code</p>
                        </div>
                        <p className="text-gray-400 text-xs">Fill in your details and we'll issue a unique code for your department within 24 hours.</p>
                        {facReqWarningType === 'already_issued' && (
                          <div className="bg-yellow-500/10 border border-yellow-500/40 rounded-lg p-3 space-y-1">
                            <p className="text-yellow-300 text-xs font-semibold">⚠ Department code already issued</p>
                            <p className="text-yellow-200/80 text-xs">
                              A unique code for <span className="font-medium text-yellow-100">{facReqDept}</span> has already been issued to your college. Your department head or the faculty who requested it has the code. Ask them to share it with you.
                            </p>
                          </div>
                        )}

                        {facReqWarningType === 'pending_dept' && (
                          <div className="bg-amber-500/10 border border-amber-500/40 rounded-lg p-3 space-y-1">
                            <p className="text-amber-300 text-xs font-semibold">⏳ Request already submitted</p>
                            <p className="text-amber-200/80 text-xs">
                              Someone from <span className="font-medium text-amber-100">{facReqDept}</span> at your college has already requested a code and it is pending approval. Once issued, the code will be emailed to them. Ask your department for it.
                            </p>
                          </div>
                        )}

                        {facReqWarningType === 'pending_email' && (
                          <div className="bg-amber-500/10 border border-amber-500/40 rounded-lg p-3 space-y-1">
                            <p className="text-amber-300 text-xs font-semibold">⏳ Request already submitted</p>
                            <p className="text-amber-200/80 text-xs">
                              You already have a pending request. We will email the department code to{' '}
                              <span className="font-medium text-amber-100">{facReqEmail}</span> once it is approved.
                            </p>
                          </div>
                        )}

                        {/* ── Generic error ── */}
                        {facReqError && <p className="text-red-400 text-xs bg-red-500/10 p-2 rounded">{facReqError}</p>}
                        <input type="text" placeholder="Your Full Name*" value={facReqName} onChange={(e) => setFacReqName(e.target.value)} className={inputClass} />
                        <input type="email" placeholder="Your College / Institutional Email*" value={facReqEmail} onChange={(e) => setFacReqEmail(e.target.value)} className={inputClass} />
                        <input type="text" placeholder="College / University Name*" value={facReqCollege} onChange={(e) => setFacReqCollege(e.target.value)} className={inputClass} />
                        <select
                          value={facReqDeptSelect}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFacReqDeptSelect(val);
                            if (val !== '__other__') {
                              setFacReqDept(val);
                              setFacReqDeptCustom('');
                            } else {
                              setFacReqDept('');
                            }
                          }}
                          className={inputClass}
                        >
                          <option value="" disabled>Select Department*</option>
                          {DEPARTMENTS.map((d) => (
                            <option key={d.value} value={d.value}>{d.value} — {d.label.split('—')[1]?.trim() ?? d.label}</option>
                          ))}
                          <option value="__other__">Other / Not listed — type below</option>
                        </select>
                        {facReqDeptSelect === '__other__' && (
                          <input
                            type="text"
                            placeholder="Type your department name*"
                            value={facReqDeptCustom}
                            onChange={(e) => { setFacReqDeptCustom(e.target.value); setFacReqDept(e.target.value); }}
                            className={inputClass}
                          />
                        )}
                        <textarea rows={2} placeholder="Any message for us? (optional)" value={facReqMessage} onChange={(e) => setFacReqMessage(e.target.value)} className={inputClass} />
                        <button
                          onClick={handleFacultyCodeRequest}
                          disabled={facReqLoading}
                          className="w-full py-2.5 rounded-lg bg-gradient-to-r from-indigo-500 to-blue-600 font-semibold text-sm hover:opacity-90 transition disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                          <Send size={14} />
                          {facReqLoading ? 'Submitting...' : 'Request Department Code'}
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* Only show the registration form when the request panel is NOT open */}
                {!showFacultyReqForm && (
                  <>
                    <input type="email" placeholder="Faculty Email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />

                    {!otpSent ? (
                      <>
                        <button onClick={handleSendOtp} disabled={loading} className="w-full py-3 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold hover:opacity-90 transition disabled:opacity-50">
                          {loading ? 'Checking...' : 'Verify Code & Send OTP'}
                        </button>
                        <ModeSwitcher mode={mode} accentColor="blue" onSwitch={switchMode} />
                      </>
                    ) : (
                      <>
                        <input type="text" placeholder="Enter 6-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value)} className={inputClass} maxLength={6} />
                        <input type="text" placeholder="Full Name*" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
                        <div className="relative">
                          <input type={showFacultySignupPassword ? 'text' : 'password'} placeholder="Create Password*" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputClass} pr-10`} />
                          <button type="button" onClick={() => setShowFacultySignupPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition" tabIndex={-1}>
                            {showFacultySignupPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                        <input type="text" placeholder="College Name" value={collegeName} onChange={(e) => setCollegeName(e.target.value)} className={inputClass} />
                        <input
                          type="tel"
                          placeholder="Mobile (e.g. +919876543210)"
                          value={mobile}
                          onChange={(e) => setMobile(e.target.value)}
                          className={inputClass}
                        />
                        <button onClick={handleRegister} disabled={loading} className="w-full py-3 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold hover:opacity-90 transition disabled:opacity-50">
                          {loading ? 'Creating Account...' : 'Verify & Create Account'}
                        </button>
                        <ModeSwitcher mode={mode} accentColor="blue" onSwitch={switchMode} />
                      </>
                    )}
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
