import { FC, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Button, InputLabel, TextField as MuiTextField } from '@mui/material';
import LanguageSelector from '../../../component/i18next/LanguageSelector';
import logo from '../../../assets/images/logo.png';
import { get, post } from '../../../assets/utils/api';
import { useSignIn } from '../../../hooks/useAuth';
import { useAppDispatch } from '../../../redux/store';
import { clearCurrentUser } from '../../../redux/user/user.slice';
import { clearAuthStorage } from '../../../lib/auth-storage';
import { setActiveChildId } from '../../../lib/family-child';
import { getHomePath } from '../../../assets/utils/home-path';
import { useRtlClass } from '../../../assets/utils/utils';
import { activationFailure, type ActivationProblem } from './activate.utils';
import '../signin/signin.styles.scss';
import '../../../component/login/login.styles.scss';

/**
 * Activate an account Nafham made: the link in the email or WhatsApp message
 * brings its owner here (/activate/<token>). They choose a password, the
 * account is active and they are signed in. Until then it cannot sign in.
 * The link is the proof, so nothing else is asked (26 Dec 2026; there was a
 * WhatsApp code before).
 */
type Info = {
  first_name: string;
  email: string;
  state: 'pending' | 'active';
};

const Activate: FC = () => {
  const { t } = useTranslation();
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const rtlClass = useRtlClass();
  const signIn = useSignIn();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  const [info, setInfo] = useState<Info | null>(null);
  // Kept as a key, so the sentence follows the language switch
  const [problem, setProblem] = useState<ActivationProblem | null>(null);
  // The first load failed for a reason other than the link: offer it again
  const [canRetry, setCanRetry] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The account became active here, but signing in right after failed
  const [activated, setActivated] = useState<{ email: string | null } | null>(
    null,
  );
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let stale = false;
    setProblem(null);
    setCanRetry(false);
    get(`/activations/${encodeURIComponent(token)}`)
      .then((res) => {
        if (!stale) setInfo(res.data.data);
      })
      .catch((err) => {
        if (stale) return;
        // "Bad link" only when the server says so; a dropped connection is
        // "could not load, try again"
        const failure = activationFailure(err, 'load');
        setProblem(failure.problem);
        setCanRetry(failure.retry);
      });
    return () => {
      stale = true;
    };
  }, [token, attempt]);

  // The server says the account is active: the page offers sign in
  const showActive = () =>
    setInfo((known) => (known ? { ...known, state: 'active' } : known));

  const activate = async () => {
    setProblem(null);
    if (password.length < 6)
      return setProblem({ key: 'ACTIVATE.PASSWORD_SHORT' });
    if (password !== confirm)
      return setProblem({ key: 'ACTIVATE.PASSWORD_MISMATCH' });
    setBusy(true);
    let email: string | null;
    try {
      const res = await post(`/activations/${encodeURIComponent(token)}`, {
        password,
        password_confirmation: confirm,
      });
      email = res.data.data.email ?? null;
    } catch (err) {
      setBusy(false);
      const failure = activationFailure(err, 'action');
      if (failure.code === 'active') return showActive();
      return setProblem(failure.problem);
    }

    // The account is active from here on, whatever happens next
    try {
      // The link can be opened on a browser where someone else is signed in
      // (a parent's other account, or staff viewing as a customer). They
      // are not who this link is for: their session, the child they had
      // picked (sent as X-Child-Id on every request) and what was loaded
      // for them go before the new session starts.
      clearAuthStorage();
      setActiveChildId(null);
      dispatch(clearCurrentUser());
      queryClient.clear();
      const user = await signIn.mutateAsync({ email: email ?? '', password });
      navigate(getHomePath(user));
    } catch {
      // Only the automatic sign-in failed (the connection dropped, say).
      // Sending the form again could only answer "active already", so the
      // page says the account is active and points to sign in.
      setActivated({ email });
    } finally {
      setBusy(false);
    }
  };

  // The account as it waits to be activated here; null in every other state
  const pending = !activated && info?.state === 'pending' ? info : null;

  return (
    <div className="signin">
      <aside className="signin__panel">
        <span className="signin__ring signin__ring--a" aria-hidden="true" />
        <span className="signin__ring signin__ring--b" aria-hidden="true" />
        <span className="signin__ring signin__ring--c" aria-hidden="true" />
        <Link to="/" className="signin__logo" aria-label="Nafham">
          <img src={logo} alt="" />
        </Link>
        <div className="signin__panel-copy">
          <h2 className="signin__headline">{t('ACTIVATE.PANEL_TITLE')}</h2>
          <p className="signin__sub">{t('ACTIVATE.PANEL_SUBTITLE')}</p>
        </div>
      </aside>

      <main className="signin__form">
        <div className="signin__top">
          <LanguageSelector />
        </div>
        <div className="signin__form-inner">
          <div className="login-container">
            <div className="login-container__header">
              <h1 className="title">
                {activated
                  ? t('ACTIVATE.ACTIVATED_TITLE')
                  : info
                    ? t('ACTIVATE.TITLE', { name: info.first_name })
                    : t('ACTIVATE.TITLE_PLAIN')}
              </h1>
              {pending && (
                <p className="sub-title">
                  {t('ACTIVATE.SUBTITLE', { email: pending.email })}
                </p>
              )}
            </div>

            {activated && (
              <div className={`login-container__form ${rtlClass}`}>
                <p
                  className="sub-title"
                  role="status"
                  data-testid="text-activated"
                >
                  {t('ACTIVATE.ACTIVATED')}
                </p>
                {activated.email && (
                  <p className="sub-title">
                    {t('ACTIVATE.ACTIVATED_EMAIL', { email: activated.email })}
                  </p>
                )}
                <Button
                  variant="contained"
                  className="btn-custom-style"
                  onClick={() => navigate('/login')}
                  data-testid="button-activated-sign-in"
                >
                  {t('ACTIVATE.GO_SIGN_IN')}
                </Button>
              </div>
            )}

            {!info && !problem && (
              <p className="sub-title">{t('ACTIVATE.LOADING')}</p>
            )}

            {!activated && info?.state === 'active' && (
              <div className={`login-container__form ${rtlClass}`}>
                <p className="sub-title">{t('ACTIVATE.ALREADY_ACTIVE')}</p>
                <Button
                  variant="contained"
                  className="btn-custom-style"
                  onClick={() => navigate('/login')}
                  data-testid="button-go-sign-in"
                >
                  {t('ACTIVATE.GO_SIGN_IN')}
                </Button>
              </div>
            )}

            {pending && (
              <form
                className={`login-container__form ${rtlClass}`}
                onSubmit={(e) => {
                  e.preventDefault();
                  activate();
                }}
              >
                <div className="auth-field">
                  <InputLabel htmlFor="new-password">
                    {t('ACTIVATE.PASSWORD')}
                  </InputLabel>
                  <MuiTextField
                    id="new-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    inputProps={{ autoComplete: 'new-password' }}
                    variant="outlined"
                    className="custom-input-style"
                    fullWidth
                    data-testid="input-activation-password"
                  />
                </div>
                <div className="auth-field">
                  <InputLabel htmlFor="confirm-password">
                    {t('ACTIVATE.CONFIRM')}
                  </InputLabel>
                  <MuiTextField
                    id="confirm-password"
                    type="password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    inputProps={{ autoComplete: 'new-password' }}
                    variant="outlined"
                    className="custom-input-style"
                    fullWidth
                    data-testid="input-activation-confirm"
                  />
                </div>
                <Button
                  type="submit"
                  variant="contained"
                  className="btn-custom-style"
                  disabled={busy}
                  data-testid="button-activate"
                >
                  {busy ? t('ACTIVATE.ACTIVATING') : t('ACTIVATE.SET_PASSWORD')}
                </Button>
              </form>
            )}

            {problem && (
              <p
                className="sub-title"
                role="alert"
                style={{ color: '#c62828' }}
                data-testid="text-activation-problem"
              >
                {'key' in problem ? t(problem.key) : problem.text}
              </p>
            )}

            {!info && canRetry && (
              <div className={`login-container__form ${rtlClass}`}>
                <Button
                  variant="contained"
                  className="btn-custom-style"
                  onClick={() => setAttempt((count) => count + 1)}
                  data-testid="button-activation-retry"
                >
                  {t('ACTIVATE.RETRY')}
                </Button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Activate;
