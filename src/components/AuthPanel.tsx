import React, { useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import type { StudentProfileData } from '../services/userProfileService';
import { resizeProfilePhoto } from '../utils/imageHelper';
import { StudentAvatar } from './StudentAvatar';

type AuthMode = 'signin' | 'register' | 'reset';

interface AuthPanelProps {
  currentUser: User | null;
  authReady: boolean;
  profile: StudentProfileData | null;
  selectedSeatCode: string | null;
  reservedBookCount: number;
  studentPhotoUrl?: string | null;
  hasCustomPhoto?: boolean;
  onUpdatePhoto?: (photoUrl: string | null, targetUid?: string) => void;
  onSaveProfile: (displayName: string, rollNumber: string, department: string) => Promise<void>;
  onRegistrationMetadata: (meta: { displayName: string; rollNumber: string; department: string }) => void;
  onAuthSuccess?: () => void;
  compactModal?: boolean;
}

const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Electronics & Communication',
  'Mechanical Engineering',
  'Civil Engineering',
  'BBA / Management',
  'B.Sc. / Applied Sciences',
  'Other',
];

const LOCAL_META_PREFIX = 'grantha_student_meta_';

interface MappedAuthError {
  message: string;
  needsEmailProviderEnable?: boolean;
  location?: 'top' | 'form';
}

function mapAuthError(err: unknown): MappedAuthError {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        message: 'Galat email ya password. Kripya apna email aur password check karein.',
      };
    case 'auth/email-already-in-use':
      return {
        message: 'Yeh email pehle se registered hai. Upar "Sign In" tab par jaakar login karein.',
      };
    case 'auth/weak-password':
      return {
        message: 'Password bahut kamzor hai. Kam se kam 6–8 characters ka strong password rakhein (e.g. Student@2026).',
      };
    case 'auth/password-does-not-meet-requirements':
      return {
        message:
          'Password policy match nahi hui. Strong password use karein jisme kam se kam 8 characters, 1 uppercase (A-Z), 1 lowercase (a-z), 1 number (0-9) aur 1 special symbol (@, #, !) ho (jaise Student@2026).',
      };
    case 'auth/invalid-email':
      return {
        message: 'Kripya ek sahi email address daalein (e.g. name@college.edu).',
      };
    case 'auth/popup-closed-by-user':
      return {
        message: 'Google sign-in popup band ho gaya. Dobara try karein.',
      };
    case 'auth/popup-blocked':
      return {
        message: 'Browser ne Google sign-in popup block kar diya. Popups allow karein aur dobara click karein.',
      };
    case 'auth/unauthorized-domain':
      return {
        message:
          'Yeh domain Firebase Auth ke Authorized Domains mein added nahi hai. Firebase Console > Authentication > Settings > Authorized domains mein add karein.',
      };
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
    case 'auth/admin-restricted-operation':
      return {
        message:
          'Firebase Project mein Email/Password Sign-In abhi OFF hai, isliye password se registration block ho rahi hai.',
        needsEmailProviderEnable: true,
      };
    case 'auth/network-request-failed':
      return {
        message: 'Network error aa raha hai. Internet connection check karke dobara try karein.',
      };
    case 'auth/too-many-requests':
      return {
        message: 'Bahut zyada attempts ho gaye hain. 1 minute ruk kar dobara try karein.',
      };
    default:
      return {
        message:
          err instanceof Error
            ? `${err.message}${code ? ` (${code})` : ''}`
            : 'Authentication fail ho gaya. Dobara try karein.',
      };
  }
}

export const AuthPanel: React.FC<AuthPanelProps> = ({
  currentUser,
  authReady,
  profile,
  selectedSeatCode,
  reservedBookCount,
  studentPhotoUrl = null,
  hasCustomPhoto = false,
  onUpdatePhoto,
  onSaveProfile,
  onRegistrationMetadata,
  onAuthSuccess,
  compactModal = false,
}) => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [regPhotoPreview, setRegPhotoPreview] = useState<string | null>(null);
  const [photoProcessing, setPhotoProcessing] = useState(false);

  const profilePhotoInputRef = useRef<HTMLInputElement | null>(null);
  const regPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const formFeedbackRef = useRef<HTMLDivElement | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorState, setErrorState] = useState<MappedAuthError | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (errorState?.location === 'form') {
      formFeedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [errorState]);

  // Editable signed-in profile state
  const [editName, setEditName] = useState('');
  const [editRoll, setEditRoll] = useState('');
  const [editDept, setEditDept] = useState(DEPARTMENTS[0]);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (profile) {
      setEditName(profile.displayName);
      setEditRoll(profile.rollNumber);
      setEditDept(profile.department || DEPARTMENTS[0]);
    } else if (currentUser) {
      let localMeta: { displayName?: string; rollNumber?: string; department?: string } = {};
      try {
        const raw = localStorage.getItem(`${LOCAL_META_PREFIX}${currentUser.uid}`);
        if (raw) localMeta = JSON.parse(raw) as typeof localMeta;
      } catch {
        // Ignore storage error
      }
      setEditName(
        localMeta.displayName ||
          currentUser.displayName ||
          currentUser.email?.split('@')[0] ||
          'Student'
      );
      setEditRoll(localMeta.rollNumber || '');
      setEditDept(localMeta.department || DEPARTMENTS[0]);
    }
  }, [profile, currentUser]);

  const handleGoogleSignIn = async () => {
    setErrorState(null);
    setInfoMsg(null);
    setIsSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onAuthSuccess?.();
    } catch (err) {
      setErrorState({ ...mapAuthError(err), location: 'top' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorState(null);
    setInfoMsg(null);
    if (!email.trim() || !password) {
      setErrorState({ message: 'Kripya email aur password dono daalein.', location: 'form' });
      return;
    }
    setIsSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      onAuthSuccess?.();
    } catch (err) {
      setErrorState({ ...mapAuthError(err), location: 'form' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorState(null);
    setInfoMsg(null);

    if (!fullName.trim()) {
      setErrorState({ message: 'Kripya apna Full Name daalein.', location: 'form' });
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorState({ message: 'Kripya sahi email address daalein.', location: 'form' });
      return;
    }
    if (password.length < 6) {
      setErrorState({
        message: 'Password kam se kam 6 characters ka hona chahiye (e.g. Student@2026).',
        location: 'form',
      });
      return;
    }
    if (password !== confirmPassword) {
      setErrorState({
        message: 'Password aur Confirm Password match nahi kar rahe. Dono mein same password daalein.',
        location: 'form',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const meta = {
        displayName: fullName.trim(),
        rollNumber: rollNumber.trim(),
        department,
      };
      onRegistrationMetadata(meta);

      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: meta.displayName });

      try {
        localStorage.setItem(`${LOCAL_META_PREFIX}${cred.user.uid}`, JSON.stringify(meta));
      } catch {
        // Ignore storage error
      }

      if (regPhotoPreview) {
        onUpdatePhoto?.(regPhotoPreview, cred.user.uid);
        setRegPhotoPreview(null);
      }

      try {
        await sendEmailVerification(cred.user);
        setInfoMsg(
          'Registration successful! Aapke email par verification link bheja gaya hai — inbox (ya spam) check karein.'
        );
      } catch {
        setInfoMsg('Registration successful! Aapka student account ban gaya hai.');
      }
      // Keep user in panel after registration so they see the verification/account confirmation clearly
    } catch (err) {
      setErrorState({ ...mapAuthError(err), location: 'form' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorState(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorState({ message: 'Pehle apna registered email address daalein.', location: 'form' });
      return;
    }
    setIsSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg('Password reset link aapke email par bhej diya gaya hai.');
    } catch (err) {
      setErrorState({ ...mapAuthError(err), location: 'form' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setErrorState(null);
    setInfoMsg(null);
    setIsSubmitting(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setInfoMsg('Verification email dobara bhej diya gaya hai! Inbox check karein.');
    } catch (err) {
      setErrorState(mapAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setErrorState(null);
    setIsSubmitting(true);
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        setInfoMsg('Email verify ho gaya! Ab cloud sync active hai.');
        window.location.reload();
      } else {
        setErrorState({
          message: 'Email abhi verify nahi hua hai. Inbox mein aaye link par click karein, phir Refresh dabayein.',
        });
      }
    } catch (err) {
      setErrorState(mapAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      setErrorState({ message: 'Name khaali nahi ho sakta.' });
      return;
    }
    setErrorState(null);
    setInfoMsg(null);
    setSavingProfile(true);
    try {
      if (currentUser) {
        try {
          localStorage.setItem(
            `${LOCAL_META_PREFIX}${currentUser.uid}`,
            JSON.stringify({
              displayName: editName.trim(),
              rollNumber: editRoll.trim(),
              department: editDept,
            })
          );
        } catch {
          // Ignore storage error
        }
      }
      await onSaveProfile(editName.trim(), editRoll.trim(), editDept);
      setInfoMsg('Student profile save ho gayi hai.');
    } catch (err) {
      setErrorState({
        message: err instanceof Error ? err.message : 'Profile save karne mein error aaya.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignedInPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorState(null);
    setInfoMsg(null);
    setPhotoProcessing(true);
    try {
      const dataUrl = await resizeProfilePhoto(file, 192);
      onUpdatePhoto?.(dataUrl, currentUser?.uid);
      setInfoMsg('Student photo upload ho gayi hai aur aapke Library Pass par dikh rahi hai.');
    } catch (err) {
      setErrorState({
        message: err instanceof Error ? err.message : 'Photo upload nahi ho saki.',
      });
    } finally {
      setPhotoProcessing(false);
    }
  };

  const handleRemoveSignedInPhoto = () => {
    setErrorState(null);
    onUpdatePhoto?.(null, currentUser?.uid);
    setInfoMsg('Uploaded photo hata di gayi hai.');
  };

  const handleRegPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorState(null);
    setPhotoProcessing(true);
    try {
      const dataUrl = await resizeProfilePhoto(file, 192);
      setRegPhotoPreview(dataUrl);
    } catch (err) {
      setErrorState({
        message: err instanceof Error ? err.message : 'Photo select karne mein error aaya.',
      });
    } finally {
      setPhotoProcessing(false);
    }
  };

  const handleSignOut = async () => {
    setErrorState(null);
    setInfoMsg(null);
    await signOut(auth);
  };

  const firebaseProvidersUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

  if (!authReady) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 flex items-center justify-center gap-3 text-sm text-slate-600">
        <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
        <span>Checking authentication session...</span>
      </div>
    );
  }

  // Signed-in Student Account View
  if (currentUser) {
    return (
      <div className={compactModal ? 'space-y-5' : 'max-w-3xl space-y-6'}>
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-4 min-w-0">
              <StudentAvatar
                name={profile?.displayName || editName || currentUser.displayName || 'Student'}
                photoUrl={studentPhotoUrl}
                size="lg"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-blue-700">Student Library Account</p>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5 truncate">
                  {profile?.displayName || editName || currentUser.displayName || 'College Student'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {currentUser.email}
                  {profile?.rollNumber || editRoll ? ` · Roll No: ${profile?.rollNumber || editRoll}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    ref={profilePhotoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleSignedInPhotoChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={photoProcessing}
                    onClick={() => profilePhotoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-md transition-colors cursor-pointer"
                  >
                    {photoProcessing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    <span>{studentPhotoUrl ? 'Change Photo' : 'Upload Photo'}</span>
                  </button>
                  {hasCustomPhoto && (
                    <button
                      type="button"
                      onClick={handleRemoveSignedInPhoto}
                      className="inline-flex items-center gap-1 px-2 py-1 text-red-700 hover:bg-red-50 text-xs font-medium rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg hover:bg-red-50 hover:text-red-700 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>

          {/* Email Verification & Sync Status */}
          {currentUser.emailVerified ? (
            <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 flex items-center gap-2.5 text-xs text-green-900">
              <ShieldCheck className="w-4 h-4 text-green-600 shrink-0" />
              <span>
                <span className="font-semibold">Verified Account:</span> Your selected seat (
                {selectedSeatCode || 'None'}) and book holds ({reservedBookCount}) sync
                automatically to Firestore.
              </span>
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-950">
                <MailCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Verify your email to enable cloud sync</p>
                  <p className="mt-0.5 text-amber-900">
                    Your account is logged in and seat/book holds are saved on this device. Click
                    the verification link sent to your email, then press Refresh below.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleResendVerification}
                  className="px-3 py-1.5 bg-white border border-amber-300 text-amber-900 text-xs font-medium rounded-md hover:bg-amber-100 cursor-pointer"
                >
                  Resend Link
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleRefreshVerification}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-800 text-white text-xs font-medium rounded-md hover:bg-amber-900 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>I&apos;ve Verified — Refresh</span>
                </button>
              </div>
            </div>
          )}

          {errorState && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 flex items-center gap-2 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorState.message}</span>
            </div>
          )}
          {infoMsg && (
            <div className="bg-green-50 border border-green-200 rounded-lg px-3.5 py-2.5 flex items-center gap-2 text-xs text-green-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* Profile Editor Form */}
          <form onSubmit={handleProfileSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label htmlFor="profile-name" className="block text-xs font-medium text-slate-600 mb-1">
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={80}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="profile-roll" className="block text-xs font-medium text-slate-600 mb-1">
                College Roll Number / ID
              </label>
              <input
                id="profile-roll"
                type="text"
                maxLength={32}
                placeholder="e.g. 24CSE042"
                value={editRoll}
                onChange={(e) => setEditRoll(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="profile-dept" className="block text-xs font-medium text-slate-600 mb-1">
                Department
              </label>
              <select
                id="profile-dept"
                value={editDept}
                onChange={(e) => setEditDept(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Profile</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Signed-Out Login / Registration / Sign-In Panel
  return (
    <div className={compactModal ? 'space-y-5' : 'max-w-xl mx-auto space-y-6'}>
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-blue-700">Student Portal Access</p>
          <h2 className="text-xl font-bold text-slate-900">
            {mode === 'signin'
              ? 'Sign in to Grantha Library'
              : mode === 'register'
                ? 'Create Student Account'
                : 'Reset Your Password'}
          </h2>
          <p className="text-xs text-slate-500">
            Save your library seat reservations, book holds, and student details securely.
          </p>
        </div>

        {/* Mode Segmented Switch */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setPassword('');
              setConfirmPassword('');
              setErrorState(null);
              setInfoMsg(null);
            }}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'signin'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setPassword('');
              setConfirmPassword('');
              setErrorState(null);
              setInfoMsg(null);
            }}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('reset');
              setErrorState(null);
              setInfoMsg(null);
            }}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'reset'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Forgot Password
          </button>
        </div>

        {/* Google One-Click Sign-In / Registration */}
        {mode !== 'reset' && (
          <>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 bg-white border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              <span>
                {mode === 'register' ? 'Register instantly with Google' : 'Continue with Google'}
              </span>
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200" />
              <span className="shrink mx-3 text-xs text-slate-400">or use email</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>
          </>
        )}

        {/* Top Feedback (only for Google sign-in errors or top-level notices) */}
        {errorState && errorState.location !== 'form' && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3.5 space-y-2.5 text-xs text-red-800 leading-relaxed">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{errorState.message}</span>
            </div>
          </div>
        )}

        {/* Form 1: Sign In */}
        {mode === 'signin' && (
          <form onSubmit={handleEmailSignIn} noValidate className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-600 mb-1">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@college.edu"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-slate-600 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 pr-10 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorState && errorState.location === 'form' && (
              <div
                ref={formFeedbackRef}
                className="bg-red-50 border border-red-200 rounded-lg p-3.5 space-y-2.5 text-xs text-red-800 leading-relaxed"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{errorState.message}</span>
                </div>
                {errorState.needsEmailProviderEnable && (
                  <div className="pl-6 space-y-2">
                    <p className="text-[11px] text-red-900">
                      1) Niche link kholein · 2) <strong>Email/Password</strong> par click karke{' '}
                      <strong>Enable</strong> ON karein aur Save karein · 3) Wapas aakar login karein.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={firebaseProvidersUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-red-300 text-red-800 font-semibold rounded-md hover:bg-red-100"
                      >
                        <span>Open Firebase Sign-in Providers</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        className="px-3 py-1.5 bg-blue-700 text-white font-semibold rounded-md hover:bg-blue-800 cursor-pointer"
                      >
                        Use Google Sign-In Now
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {infoMsg && (
              <div className="bg-green-50 border border-green-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2 text-xs text-green-800 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>Sign In</span>
            </button>
          </form>
        )}

        {/* Form 2: Registration */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} noValidate className="space-y-3.5">
            {/* Optional Student ID Photo Picker */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-3 min-w-0">
                <StudentAvatar
                  name={fullName || 'Student'}
                  photoUrl={regPhotoPreview}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800">
                    Student ID Photo (Optional)
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Library pass aur profile par show hogi
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  ref={regPhotoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleRegPhotoChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={photoProcessing}
                  onClick={() => regPhotoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-md hover:bg-slate-100 cursor-pointer"
                >
                  {photoProcessing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  <span>{regPhotoPreview ? 'Change' : 'Add Photo'}</span>
                </button>
                {regPhotoPreview && (
                  <button
                    type="button"
                    onClick={() => setRegPhotoPreview(null)}
                    aria-label="Remove selected photo"
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="reg-name" className="block text-xs font-medium text-slate-600 mb-1">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-roll" className="block text-xs font-medium text-slate-600 mb-1">
                  Roll Number (Optional)
                </label>
                <input
                  id="reg-roll"
                  type="text"
                  maxLength={32}
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="24CSE042"
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label htmlFor="reg-dept" className="block text-xs font-medium text-slate-600 mb-1">
                  Department
                </label>
                <select
                  id="reg-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-slate-600 mb-1">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@college.edu"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-slate-600 mb-1">
                  Password (min 6–8 chars)
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="e.g. Student@2026"
                    className="w-full px-3.5 py-2 pr-9 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-xs font-medium text-slate-600 mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    id="reg-confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full px-3.5 py-2 pr-9 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((p) => !p)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Live Password Guidance & Match Status */}
            <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <span>Minimum 6 characters required (strong example: Student@2026)</span>
              {confirmPassword.length > 0 && (
                <span
                  className={`font-semibold ${
                    password === confirmPassword ? 'text-green-700' : 'text-red-700'
                  }`}
                >
                  {password === confirmPassword ? 'Passwords match' : 'Passwords do not match'}
                </span>
              )}
            </div>

            {errorState && errorState.location === 'form' && (
              <div
                ref={formFeedbackRef}
                className="bg-red-50 border border-red-200 rounded-lg p-3.5 space-y-2.5 text-xs text-red-800 leading-relaxed"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span className="font-medium">{errorState.message}</span>
                </div>
                {errorState.needsEmailProviderEnable && (
                  <div className="pl-6 space-y-2">
                    <p className="text-[11px] text-red-900">
                      1) Niche link kholein · 2) <strong>Email/Password</strong> par click karke{' '}
                      <strong>Enable</strong> ON karein aur Save karein · 3) Wapas aakar Register karein.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={firebaseProvidersUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-red-300 text-red-800 font-semibold rounded-md hover:bg-red-100"
                      >
                        <span>Enable Email/Password in Firebase Console</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        className="px-3 py-1.5 bg-blue-700 text-white font-semibold rounded-md hover:bg-blue-800 cursor-pointer"
                      >
                        Register with Google Now
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {infoMsg && (
              <div className="bg-green-50 border border-green-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2 text-xs text-green-800 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              <span>Register Account</span>
            </button>
          </form>
        )}

        {/* Form 3: Password Reset */}
        {mode === 'reset' && (
          <form onSubmit={handleResetPassword} noValidate className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-medium text-slate-600 mb-1">
                Registered Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@college.edu"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            {errorState && errorState.location === 'form' && (
              <div
                ref={formFeedbackRef}
                className="bg-red-50 border border-red-200 rounded-lg p-3.5 space-y-2 text-xs text-red-800 leading-relaxed"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{errorState.message}</span>
                </div>
              </div>
            )}

            {infoMsg && (
              <div className="bg-green-50 border border-green-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2 text-xs text-green-800 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Send Password Reset Link</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
