import React, { useState, useEffect } from 'react';
import { Box, TextField, Button, Typography, CircularProgress, Alert, InputAdornment, Link as MuiLink } from '@mui/material';
import { useAppTheme } from '../hooks/useAppTheme';
import api from '../api';
import { useT } from '../i18n';
import LanguageSwitcher from '../components/LanguageSwitcher';

const APP = "DentalEase";
const ICONS: Record<string, string> = {"moon": "M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z", "heart": "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z", "medical": "M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM10 4h4v2h-4V4zm6 11h-3v3h-2v-3H8v-2h3v-3h2v3h3v2z", "lock": "M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z", "chart": "M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z", "people": "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z", "shield": "M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z", "ok": "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"};
const BRAND: { logo: string; eyebrow: string; title: string; benefits: string[]; sample: { value: string; label: string; note: string; pct: number } | null } = {"logo": "medical", "eyebrow": "One short form", "title": "Create your ClinicFlow account.", "benefits": ["Digital dental Dental Records", "Interactive tooth chart and dental examination", "Each role sees only what it needs"], "sample": null};
// the bars under the password: the rules the server checks (compliance/hipaa_password)
const STRENGTH_WORDS = ['auth.strength_weak', 'auth.strength_weak', 'auth.strength_fair', 'auth.strength_good', 'auth.strength_strong'];
const STRENGTH_COLOURS = ['#D0D5DD', '#D92D20', '#DC6803', '#0E9384', '#067647'];

const Signup: React.FC = () => {
  const theme = useAppTheme();
  const { t } = useT();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [captchaId, setCaptchaId] = useState('');
  const [captchaQuestion, setCaptchaQuestion] = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const fetchCaptcha = async () => {
    try {
      const res = await api.get('/api/auth/captcha');
      setCaptchaId(res.data.captcha_id || '');
      setCaptchaQuestion(res.data.question || '');
      setCaptchaAnswer('');
    } catch {
      // Captcha endpoint may not exist — continue without
    }
  };

  useEffect(() => { fetchCaptcha(); }, []);

  // the name is one field on the account (full_name): first and last joined
  const fullName = [firstName.trim(), lastName.trim()].filter(Boolean).join(' ');
  const strength = [password.length >= 8, /[a-z]/.test(password) && /[A-Z]/.test(password), /\d/.test(password),
                    /[^A-Za-z0-9]/.test(password)].filter(Boolean).length;
  const passwordsMatch = password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!firstName.trim()) { setError('First name is required.'); return; }
    if (!email.trim()) { setError('Email is required.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (!passwordsMatch) { setError(t('auth.passwords_differ')); return; }

    setLoading(true);
    try {
      await api.post('/api/auth/register', {
        email,
        password,
        full_name: fullName,
        ...(captchaId ? { captcha_id: captchaId, captcha_answer: captchaAnswer } : {}),
      });
      // the server signed the new account in (its login cookie)
      setSuccess(true);
    } catch (err: any) {
      // No server: say so. This used to show "account created" for an account that was never made.
      if (!err?.response || err?.code === 'ERR_NETWORK') {
        setError(t('auth.no_server'));
        return;
      }
      setError(err?.response?.data?.detail || 'Registration failed. Please try again.');
      fetchCaptcha();
    } finally {
      setLoading(false);
    }
  };

  const compliance: string[] = ["HIPAA", "UK GDPR", "GDPR"];

  if (success) {
    return (
      <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background === '#FFFFFF' ? '#F5F6FD' : theme.background, p: 3, overflowX: 'clip' }}>
        <Box role="status" sx={{ textAlign: 'center', maxWidth: 440, width: '100%', p: { xs: 3, md: 4 }, borderRadius: '24px', backgroundColor: 'rgba(255,255,255,0.85)', boxShadow: '0 10px 30px rgba(31,41,90,0.08)' }}>
          <Box sx={{ width: 64, height: 64, borderRadius: '50%', backgroundColor: `${theme.primary}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 3 }}>
            <svg width="34" height="34" viewBox="0 0 24 24" fill={theme.primary} aria-hidden><path d={ICONS.ok} /></svg>
          </Box>
          <Typography component="h1" sx={{ fontSize: '1.5rem', fontWeight: 800, mb: 1, color: '#101828', fontFamily: theme.fontFamily }}>{t('auth.account_ready')}</Typography>
          <Typography sx={{ color: '#475467', mb: 4, fontFamily: theme.fontFamily }}>
            {t('auth.signed_in_now')}
          </Typography>
          <Button variant="contained" href="/home" sx={{ height: 52, borderRadius: '14px', textTransform: 'none', fontWeight: 700, px: 5, backgroundColor: theme.primary }}>
            {t('auth.continue')}
          </Button>
        </Box>
      </Box>
    );
  }

  const P = theme.primary || '#4F46E5';
  const S = theme.secondary || P;
  const pageBg = !theme.background || /^#f{6}$/i.test(theme.background) ? '#F5F6FD' : theme.background;
  const ink = '#101828';
  const muted = '#475467';
  const glass = {
    background: 'linear-gradient(135deg, rgba(255,255,255,0.80), rgba(255,255,255,0.55))',
    border: '1px solid rgba(255,255,255,0.85)',
    backdropFilter: 'blur(18px) saturate(160%)', WebkitBackdropFilter: 'blur(18px) saturate(160%)',
    boxShadow: '0 10px 30px rgba(31,41,90,0.08), 0 0 0 1px rgba(79,70,229,0.05), inset 0 1px 0 #fff',
  };
  const labelSx = { display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#344054', fontFamily: theme.fontFamily, mb: 0.7 };
  const fieldSx = { mb: 2, '& .MuiOutlinedInput-root': { minHeight: 48, borderRadius: '12px', backgroundColor: '#fff', color: ink, fontFamily: theme.fontFamily, fontSize: '1rem',
    '& fieldset': { borderColor: '#D0D5DD' }, '&.Mui-focused fieldset': { borderColor: P }, '&.Mui-focused': { boxShadow: `0 0 0 4px ${P}26` } },
    '& input::placeholder': { color: '#98A2B3', opacity: 1 } };
  const btnSx = { height: 52, borderRadius: '14px', textTransform: 'none', fontSize: '1rem', fontWeight: 700, fontFamily: theme.fontFamily,
    backgroundColor: P, color: '#fff', boxShadow: `0 12px 30px ${P}59`, '&:hover': { backgroundColor: P, filter: 'brightness(0.95)' } };
  const linkSx = { color: P, fontWeight: 700, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } };
  const required = <Box component="span" aria-hidden sx={{ color: theme.error }}> *</Box>;
  const Ico = ({ d, c, s = 18 }: { d: string; c: string; s?: number }) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={c} aria-hidden><path d={d} /></svg>
  );
  const showHide = (shown: boolean, toggle: () => void) => (
    <InputAdornment position="end">
      <Button type="button" onClick={toggle} aria-label={shown ? t('auth.hide') : t('auth.show')}
        sx={{ minWidth: 56, height: 36, mr: -0.5, borderRadius: '9px', backgroundColor: '#F2F4F7', color: '#344054', textTransform: 'none', fontWeight: 600, fontSize: '0.82rem' }}>
        {shown ? t('auth.hide') : t('auth.show')}
      </Button>
    </InputAdornment>
  );
  const badgesOn = (center: boolean) => compliance.length > 0 && (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: center ? 'center' : 'flex-start' }}>
      {compliance.map(c => (
        <Box key={c} sx={{ px: 1.3, py: 0.4, borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.8)', border: '1px solid rgba(15,23,42,0.06)',
                           fontSize: '0.75rem', fontWeight: 600, color: '#344054', fontFamily: theme.fontFamily }}>
          {c}
        </Box>
      ))}
    </Box>
  );
  // "Built to support HIPAA & NIST CSF controls": support, never a claim of meeting them
  const supportList = compliance.length > 1 ? `${compliance.slice(0, -1).join(', ')} & ${compliance[compliance.length - 1]}` : (compliance[0] || '');
  const complianceLine = compliance.length > 0 && (
    <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.8 }}>
      <Ico d={ICONS.lock} c="#067647" s={15} />
      <Typography sx={{ fontSize: '0.82rem', color: muted, fontFamily: theme.fontFamily, textAlign: 'center' }}>
        {t('auth.built_to_support', { list: supportList })}
      </Typography>
    </Box>
  );
  const tints = [
    { bg: `${P}1A`, fg: P, icon: ICONS.chart },
    { bg: '#FEF3C7', fg: '#B45309', icon: ICONS.people },
    { bg: '#D1FAE5', fg: '#047857', icon: ICONS.shield },
  ];
  const brandPanel = (compact: boolean) => (
    <Box data-auth-brand sx={{ ...glass, borderRadius: '28px', p: compact ? 3 : { xs: 3, md: 5 }, flex: '1 1 420px', minWidth: 0,
                               display: { xs: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'center', gap: 2 }}>
      {BRAND.eyebrow && (
        <Box sx={{ alignSelf: 'flex-start', px: 1.4, py: 0.5, borderRadius: '999px', backgroundColor: `${P}14`, color: P, fontSize: '0.78rem', fontWeight: 700, fontFamily: theme.fontFamily }}>
          {BRAND.eyebrow}
        </Box>
      )}
      <Typography component="h2" sx={{ fontSize: compact ? '1.6rem' : '2.25rem', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.12, color: ink, fontFamily: theme.fontFamily }}>
        {BRAND.title}
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.4 }}>
        {BRAND.benefits.map((b, i) => (
          <Box key={b} sx={{ display: 'flex', alignItems: 'center', gap: 1.4 }}>
            <Box sx={{ width: 34, height: 34, borderRadius: '10px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: tints[i % 3].bg }}>
              <Ico d={tints[i % 3].icon} c={tints[i % 3].fg} s={17} />
            </Box>
            <Typography sx={{ fontSize: '0.98rem', color: '#344054', fontFamily: theme.fontFamily }}>{b}</Typography>
          </Box>
        ))}
      </Box>
      {BRAND.sample && (
        <Box sx={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 1.6, px: 2, py: 1.6, borderRadius: '18px', backgroundColor: 'rgba(255,255,255,0.85)', border: '1px solid rgba(15,23,42,0.06)', boxShadow: '0 8px 24px rgba(31,41,90,0.08)' }}>
          <Box sx={{ width: 52, height: 52, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                     background: `conic-gradient(${P} 0 ${BRAND.sample.pct}%, ${P}1F ${BRAND.sample.pct}% 100%)` }}>
            <Box sx={{ width: 40, height: 40, borderRadius: '50%', backgroundColor: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.95rem', fontWeight: 800, color: ink, fontFamily: theme.fontFamily }}>
              {BRAND.sample.value}
            </Box>
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: '0.92rem', fontWeight: 700, color: ink, fontFamily: theme.fontFamily }}>{BRAND.sample.label}</Typography>
            <Typography sx={{ fontSize: '0.8rem', color: muted, fontFamily: theme.fontFamily }}>Sample{BRAND.sample.note ? ` · ${BRAND.sample.note}` : ''}</Typography>
          </Box>
        </Box>
      )}
      {badgesOn(false)}
    </Box>
  );

  return (
    <Box data-preview-variant="split_left" sx={{ minHeight: '100vh', overflowX: 'clip', position: 'relative', backgroundColor: pageBg, fontFamily: theme.fontFamily }}>
      <Box aria-hidden sx={{ position: 'absolute', top: -120, left: -120, width: 420, height: 420, borderRadius: '50%', filter: 'blur(60px)', pointerEvents: 'none', background: `radial-gradient(circle, ${P}40, transparent 70%)` }} />
      <Box aria-hidden sx={{ position: 'absolute', bottom: -140, right: -100, width: 460, height: 460, borderRadius: '50%', filter: 'blur(60px)', pointerEvents: 'none', background: `radial-gradient(circle, ${S}38, transparent 70%)` }} />
      <Box sx={{ position: 'relative', zIndex: 1, maxWidth: 1080, mx: 'auto', px: { xs: 2, sm: 3 }, pt: 3, pb: 5 }}>
      <Box component="header" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, minWidth: 0 }}>
          <Box sx={{ width: 40, height: 40, borderRadius: '12px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `linear-gradient(135deg, ${P}, ${S})`, boxShadow: `0 8px 20px ${P}40` }}>
            <Ico d={ICONS[BRAND.logo] || ICONS.medical} c={BRAND.logo === 'moon' ? '#FCD34D' : '#fff'} s={20} />
          </Box>
          <Typography noWrap sx={{ fontSize: '1.05rem', fontWeight: 800, color: ink, fontFamily: theme.fontFamily }}>{APP}</Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <LanguageSwitcher color={ink} />
          <Typography sx={{ fontSize: '0.85rem', color: muted, fontFamily: theme.fontFamily }}>
            {t('auth.have_account')}{' '}
            <MuiLink href="/login" sx={linkSx}>{t('auth.sign_in')}</MuiLink>
          </Typography>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', gap: { xs: 2, md: 3 }, alignItems: 'stretch', flexWrap: 'wrap' }}>
        {brandPanel(false)}
        <Box sx={{ ...glass, borderRadius: '24px', p: { xs: 3, md: 4 }, width: '100%', maxWidth: { xs: 'none', md: 440 }, flex: '1 1 360px', minWidth: 0, boxSizing: 'border-box' }}>
          <Box component="form" onSubmit={handleSubmit} noValidate sx={{ width: '100%' }}>
            <Typography component="h1" sx={{ fontSize: { xs: '1.45rem', md: '1.7rem' }, fontWeight: 800, letterSpacing: '-0.02em', color: ink, fontFamily: theme.fontFamily, mb: 0.5 }}>
              {t('auth.signup_title')}
            </Typography>
            <Typography sx={{ fontSize: '0.95rem', color: muted, fontFamily: theme.fontFamily, mb: 3 }}>
              {t('auth.signup_sub')}
            </Typography>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
              <Box sx={{ flex: '1 1 140px', minWidth: 0 }}>
                <Typography component="label" htmlFor="signup-first" sx={labelSx}>{t('auth.first_name')}{required}</Typography>
                <TextField id="signup-first" fullWidth value={firstName} onChange={e => setFirstName(e.target.value)} required sx={fieldSx} autoComplete="given-name" placeholder={t('auth.first_name_ph')} />
              </Box>
              <Box sx={{ flex: '1 1 140px', minWidth: 0 }}>
                <Typography component="label" htmlFor="signup-last" sx={labelSx}>{t('auth.last_name')}</Typography>
                <TextField id="signup-last" fullWidth value={lastName} onChange={e => setLastName(e.target.value)} sx={fieldSx} autoComplete="family-name" placeholder={t('auth.last_name_ph')} />
              </Box>
            </Box>
            <Typography component="label" htmlFor="signup-email" sx={labelSx}>{t('auth.email')}{required}</Typography>
            <TextField id="signup-email" fullWidth type="email" value={email} onChange={e => setEmail(e.target.value)} required sx={fieldSx} autoComplete="email" placeholder={t('auth.email_ph')} />

            <Typography component="label" htmlFor="signup-password" sx={labelSx}>{t('auth.password')}{required}</Typography>
            <TextField id="signup-password" fullWidth type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required
              sx={{ ...fieldSx, mb: 1 }} autoComplete="new-password" placeholder={t('auth.new_password_ph')}
              inputProps={{ 'aria-describedby': 'signup-password-help' }}
              InputProps={{ endAdornment: showHide(showPassword, () => setShowPassword(v => !v)) }} />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6, mb: 0.6 }}>
              {[0, 1, 2, 3].map(i => <Box key={i} aria-hidden sx={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < strength ? STRENGTH_COLOURS[strength] : '#E4E7EC' }} />)}
              <Typography sx={{ minWidth: 52, textAlign: 'right', fontSize: '0.8rem', fontWeight: 700, color: password ? STRENGTH_COLOURS[strength] : muted, fontFamily: theme.fontFamily }}>
                {password ? t(STRENGTH_WORDS[strength]) : ''}
              </Typography>
            </Box>
            <Typography id="signup-password-help" sx={{ fontSize: '0.82rem', color: muted, fontFamily: theme.fontFamily, mb: 2 }}>{t('auth.password_rules')}</Typography>
            <Typography component="label" htmlFor="signup-confirm" sx={labelSx}>{t('auth.repeat_password')}{required}</Typography>
            <TextField id="signup-confirm" fullWidth type={showPassword ? 'text' : 'password'} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required
              sx={{ ...fieldSx, mb: confirmPassword ? 0.8 : 2 }} autoComplete="new-password" placeholder={t('auth.repeat_password_ph')} />
            {confirmPassword && (
              <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 0.6, mb: 2, color: passwordsMatch ? '#067647' : theme.error }}>
                <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, fontFamily: theme.fontFamily }}>
                  {passwordsMatch ? t('auth.passwords_match') : t('auth.passwords_differ')}
                </Typography>
              </Box>
            )}
            {captchaQuestion && (
              <>
                <Typography component="label" htmlFor="signup-captcha" sx={labelSx}>{captchaQuestion}{required}</Typography>
                <TextField id="signup-captcha" fullWidth value={captchaAnswer} onChange={e => setCaptchaAnswer(e.target.value)} required sx={fieldSx} inputProps={{ inputMode: 'numeric' }} />
              </>
            )}

            <Button type="submit" fullWidth variant="contained" disabled={loading} sx={{ ...btnSx, mt: 1 }}>
              {loading ? <CircularProgress size={22} color="inherit" /> : t('auth.create_account')}
            </Button>
          </Box>
          {complianceLine}
        </Box>
      </Box>
      </Box>
    </Box>
  );
};

export default Signup;
