import { useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage, isValidEmail } from '../utils/validation';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();

  // Profile form state
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [profileFieldErrors, setProfileFieldErrors] = useState({});
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Change password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState({});
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
    setEmail(user?.email || '');
  }, [user]);

  function validateProfileForm() {
    const errors = {};
    if (!name.trim()) {
      errors.name = 'Name is required.';
    }
    if (!email.trim()) {
      errors.email = 'Email is required.';
    } else if (!isValidEmail(email)) {
      errors.email = 'Please enter a valid email address.';
    }
    return errors;
  }

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    const errors = validateProfileForm();
    if (Object.keys(errors).length > 0) {
      setProfileFieldErrors(errors);
      return;
    }

    setProfileFieldErrors({});
    setSavingProfile(true);

    try {
      const { data } = await api.put('/users/profile', {
        name: name.trim(),
        email: email.trim().toLowerCase(),
      });
      setUser(data.user);
      setProfileSuccess('Profile updated successfully.');
      toast.success('Profile updated.');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to update profile.');
      setProfileError(msg);
      toast.error(msg);
    } finally {
      setSavingProfile(false);
    }
  }

  function validatePasswordForm() {
    const errors = {};
    if (!currentPassword) {
      errors.currentPassword = 'Current password is required.';
    }
    if (!newPassword) {
      errors.newPassword = 'New password is required.';
    } else if (newPassword.length < 6) {
      errors.newPassword = 'New password must be at least 6 characters long.';
    }
    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.';
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    return errors;
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    const errors = validatePasswordForm();
    if (Object.keys(errors).length > 0) {
      setPasswordFieldErrors(errors);
      return;
    }

    setPasswordFieldErrors({});
    setChangingPassword(true);

    try {
      const { data } = await api.put('/users/change-password', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      const msg = data.message || 'Password updated successfully.';
      setPasswordSuccess(msg);
      toast.success(msg);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to update password.');
      setPasswordError(msg);
      toast.error(msg);
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <section className="page-container profile-page">
      <div className="profile-header">
        <h1>Account Settings</h1>
        <p className="subtitle">Manage your profile information and password.</p>
      </div>

      <div className="profile-grid">
        <div className="card">
          <h2>Profile Details</h2>
          <p className="subtitle">Update your display name and email address.</p>

          {profileError && (
            <div className="alert alert-error" role="alert">
              {profileError}
            </div>
          )}
          {profileSuccess && (
            <div className="alert alert-success" role="status">
              {profileSuccess}
            </div>
          )}

          <form onSubmit={handleProfileSubmit} className="form" noValidate>
            <div className="field">
              <label htmlFor="profile-name">Name</label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (profileFieldErrors.name) {
                    setProfileFieldErrors((prev) => ({ ...prev, name: '' }));
                  }
                  if (profileError) setProfileError('');
                  if (profileSuccess) setProfileSuccess('');
                }}
                placeholder="Your name"
                autoComplete="name"
                disabled={savingProfile}
                aria-invalid={Boolean(profileFieldErrors.name)}
                aria-describedby={
                  profileFieldErrors.name ? 'profile-name-error' : undefined
                }
                className={profileFieldErrors.name ? 'input-error' : undefined}
              />
              {profileFieldErrors.name && (
                <span id="profile-name-error" className="field-error" role="alert">
                  {profileFieldErrors.name}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="profile-email">Email</label>
              <input
                id="profile-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (profileFieldErrors.email) {
                    setProfileFieldErrors((prev) => ({ ...prev, email: '' }));
                  }
                  if (profileError) setProfileError('');
                  if (profileSuccess) setProfileSuccess('');
                }}
                placeholder="you@example.com"
                autoComplete="email"
                disabled={savingProfile}
                aria-invalid={Boolean(profileFieldErrors.email)}
                aria-describedby={
                  profileFieldErrors.email ? 'profile-email-error' : undefined
                }
                className={profileFieldErrors.email ? 'input-error' : undefined}
              />
              {profileFieldErrors.email && (
                <span id="profile-email-error" className="field-error" role="alert">
                  {profileFieldErrors.email}
                </span>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={savingProfile}
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>

        <div className="card">
          <div className="card-header-row">
            <div>
              <h2>Change Password</h2>
              <p className="subtitle">Choose a strong password of at least 6 characters.</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowPasswords((prev) => !prev)}
              disabled={changingPassword}
            >
              {showPasswords ? 'Hide' : 'Show'}
            </button>
          </div>

          {passwordError && (
            <div className="alert alert-error" role="alert">
              {passwordError}
            </div>
          )}
          {passwordSuccess && (
            <div className="alert alert-success" role="status">
              {passwordSuccess}
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} className="form" noValidate>
            <div className="field">
              <label htmlFor="current-password">Current Password</label>
              <input
                id="current-password"
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (passwordFieldErrors.currentPassword) {
                    setPasswordFieldErrors((prev) => ({
                      ...prev,
                      currentPassword: '',
                    }));
                  }
                  if (passwordError) setPasswordError('');
                  if (passwordSuccess) setPasswordSuccess('');
                }}
                placeholder="Enter current password"
                autoComplete="current-password"
                disabled={changingPassword}
                aria-invalid={Boolean(passwordFieldErrors.currentPassword)}
                aria-describedby={
                  passwordFieldErrors.currentPassword
                    ? 'current-password-error'
                    : undefined
                }
                className={
                  passwordFieldErrors.currentPassword ? 'input-error' : undefined
                }
              />
              {passwordFieldErrors.currentPassword && (
                <span id="current-password-error" className="field-error" role="alert">
                  {passwordFieldErrors.currentPassword}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="new-password">New Password</label>
              <input
                id="new-password"
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (passwordFieldErrors.newPassword) {
                    setPasswordFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                  }
                  if (passwordError) setPasswordError('');
                  if (passwordSuccess) setPasswordSuccess('');
                }}
                placeholder="At least 6 characters"
                autoComplete="new-password"
                disabled={changingPassword}
                aria-invalid={Boolean(passwordFieldErrors.newPassword)}
                aria-describedby={
                  passwordFieldErrors.newPassword ? 'new-password-error' : undefined
                }
                className={passwordFieldErrors.newPassword ? 'input-error' : undefined}
              />
              {passwordFieldErrors.newPassword && (
                <span id="new-password-error" className="field-error" role="alert">
                  {passwordFieldErrors.newPassword}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="confirm-password">Confirm New Password</label>
              <input
                id="confirm-password"
                type={showPasswords ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (passwordFieldErrors.confirmPassword) {
                    setPasswordFieldErrors((prev) => ({
                      ...prev,
                      confirmPassword: '',
                    }));
                  }
                  if (passwordError) setPasswordError('');
                  if (passwordSuccess) setPasswordSuccess('');
                }}
                placeholder="Re-enter new password"
                autoComplete="new-password"
                disabled={changingPassword}
                aria-invalid={Boolean(passwordFieldErrors.confirmPassword)}
                aria-describedby={
                  passwordFieldErrors.confirmPassword
                    ? 'confirm-password-error'
                    : undefined
                }
                className={
                  passwordFieldErrors.confirmPassword ? 'input-error' : undefined
                }
              />
              {passwordFieldErrors.confirmPassword && (
                <span id="confirm-password-error" className="field-error" role="alert">
                  {passwordFieldErrors.confirmPassword}
                </span>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={changingPassword}
            >
              {changingPassword ? 'Updating...' : 'Change Password'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
