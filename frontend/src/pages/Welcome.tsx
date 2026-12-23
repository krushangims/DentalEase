import React, { useMemo } from 'react';
import { useAppTheme } from '../hooks/useAppTheme';
import { Box, Typography } from '@mui/material';
import { primaryButtonSx, secondaryButtonSx, cardSx } from '../utils/themeStyles';
import { NAV_ICONS } from '../config/previewPages';
import { SECTION_REGISTRY } from '../config/sectionRegistry';
import { resolveSections, resolveTextVars } from '../utils/sectionHelpers';
import { getFeatureDisplayForWelcome, FeatureDisplayInfo } from '../config/featureDisplay';
import PreviewBrandMark from '../shared/PreviewBrandMark';
import { GLASS_CARD, GLASS_CARD_STRONG } from '../shared/glassLook';
import { complianceBadgeLabel, withoutComplianceClaim, badgeName } from '../shared/complianceBadge';
// The landing words the preview showed, read from the idea.
const IDEA_WELCOME_TEXTS: any = {"hero": {"texts": {"subtitle": "ClinicFlow brings Dental Patient registration and management, online appointment booking and digital dental Dental Records together in one place.", "primaryButton": "Get started", "secondaryButton": "See how it works", "mockTitle": "Today's Dental Patients", "mockStat1": "Dental Patients", "mockStat2": "On track", "mockStat3": "Doses due", "mockCol1": "Dental Patient", "mockCol3": "Status", "mockLevels": "Review|Due|Done", "subject": "dental", "audience": "both", "headline": "DentalEase – Smart Dental Clinic."}}, "features": {"texts": {"heading": "Everything you need, in one place.", "subtitle": "DentalEase – Smart Dental Clinic.", "feature1Title": "Dental Patient registration and management", "feature1Desc": "Dental Patient registration and management, in one place and easy to follow.", "feature2Title": "Online appointment booking", "feature2Desc": "Book and manage visits in a few taps.", "feature3Title": "Digital dental Dental Records", "feature3Desc": "Keep your records in one place, ready when you need them.", "feature4Title": "Interactive tooth chart and dental examination", "feature4Desc": "Keep your records in one place, ready when you need them.", "feature5Title": "Dental X-ray and image management", "feature5Desc": "Dental x-ray and image management, in one place and easy to follow.", "feature6Title": "Dental Treatment planning and tracking", "feature6Desc": "A plan set for you by your care team, one session at a time.", "ideaFeatures": "1", "feature7Title": "Prescription and billing management", "feature7Desc": "Keep track of medicines and doses in one list.", "feature8Title": "AI-assisted clinical documentation", "feature8Desc": "Keep your records in one place, ready when you need them.", "feature9Title": "Dental Patient follow-ups and reminders", "feature9Desc": "Reminders at the times you choose, so nothing is missed.", "feature10Title": "Secure Dentist-Dental Patient communication", "feature10Desc": "Secure Dentist-Dental Patient communication, in one place and easy to follow."}}, "how-it-works": {"texts": {"stat1Value": "", "stat1Label": "", "stat2Value": "", "stat2Label": "", "stat3Value": "", "stat3Label": "", "stat4Value": "", "stat4Label": "", "heading": "Up and running in 3 steps", "subtitle": "", "step1Title": "Create your account", "step1Desc": "Sign up with your email in a few minutes.", "step2Title": "Log your first entries", "step2Desc": "Add a few days of entries. ClinicFlow keeps everything in one place.", "step3Title": "Follow your progress", "step3Desc": "See your Dental Treatment planning and tracking and how things change over time."}}, "cta": {"texts": {"heading": "Ready to try ClinicFlow?", "subtitle": "", "primaryButton": "Get started", "secondaryButton": "Talk to us"}}, "footer": {"texts": {"faq1Q": "What does ClinicFlow do?", "faq1A": "It brings together Dental Patient registration and management, online appointment booking, digital dental Dental Records and interactive tooth chart and dental examination in one app.", "faq2Q": "Can a clinic use ClinicFlow for its Dental Patients?", "faq2A": "Yes. Staff sign in with their own role and see the Dental Patients they look after.", "faq3Q": "Who can see my data?", "faq3A": "Only you and the people your organisation gives access to. Each role sees only what it needs, and every access is logged.", "faq4Q": "Is ClinicFlow a replacement for a Dentist?", "faq4A": "No. ClinicFlow does not give a Dental Examination. Talk to a qualified clinician about Dental Examination or Dental Treatment.", "faq5Q": "", "faq5A": "", "faq6Q": "", "faq6A": "", "privacyHeading": "Your health data stays yours"}}};



// A value the project's config did not provide. Declared `any` so a
// guard built from it is not a compile error; it is still undefined at runtime.
const cfgMissing: any = undefined;

const compliance: string[] = ["HIPAA", "UK GDPR", "GDPR"];

/** Section texts map with template vars already resolved */
type ST = Record<string, Record<string, string>>;

/* ── Shared helpers ────────────────────────────────────── */

const SECURITY_ICON = 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM12 17c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-6H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z';

const INTEGRATIONS: string[] = [];

const PALETTE_CYCLE = (theme: any) => [theme.primary, theme.info, theme.success, theme.warning, '#9c27b0', theme.error];

// Premium White (variant 10). Kept up here, outside the variant's own block:
// the build strips unused variants from their "/* ═══" comment to the next,
// and it expects the comment to be followed directly by the component.
const PW_INK = '#0B1220';
const PW_MUTED = '#667085';
const PW_LINE = '#EDF1F6';
const PW_SOFT = '#F7F9FC';
const PW_BLUE = '#2563EB';
const PW_FONT = '"Plus Jakarta Sans", "Inter", -apple-system, "Segoe UI", sans-serif';
const PW_SAMPLE_PEOPLE = ['Ramesh Patel', 'Anita Shah', 'Priya Mehta'];
/** Every sample figure the premium landing's app view shows, in one place, so
 *  real data can replace it. The page labels all of it "Sample data". */
const PW_SAMPLE = {
  sleep: {
    score: 82,
    tiles: [['Time asleep', '7h 24m'], ['Fell asleep in', '18 min'], ['Wake-ups', '2'], ['Deep sleep', '1h 38m']],
    stages: [['Awake', 6], ['REM', 22], ['Light', 50], ['Deep', 22]] as [string, number][],
    tip: 'You fell asleep faster on nights with no screens in the last hour. Try it again tonight.',
    weekLabel: 'Hours slept',
    trendLabel: 'Sleep score',
  },
  generic: {
    score: 82,
    tiles: [['Entries this week', '5'], ['Streak', '4 days'], ['Goals met', '3 of 4'], ['Next check-in', 'Tomorrow']],
    weekLabel: 'Entries',
    trendLabel: 'Progress',
  },
  week: [6.8, 7.4, 5.9, 7.1, 8.0, 6.2, 7.4],
  trend: [64, 66, 69, 68, 72, 75, 79, 82],
  clinic: { kpis: ['128', '91%', '6'], pct: [92, 78, 95] },
};
const PW_CHECK = 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z';

/** "Every dose on time. Every risk caught early." → accent the last phrase. */
/** The premium landings' colours, from the app's own theme, so the landing
 *  and the signed-in pages read as one product: its words, lines, cards and
 *  page; on a dark page (an idea's dark theme) the solid dark fills become a
 *  raised surface. The PW_ values stand in for a theme field that is empty. */
function pwPalette(theme: any) {
  const hex = (c: string | undefined, fb: string) => (/^#[0-9a-fA-F]{6}$/.test(c || '') ? (c as string) : fb);
  const page = hex(theme.background, '#FFFFFF');
  const n = parseInt(page.slice(1), 16);
  const lin = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const dark = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255) < 0.2;
  const ink = hex(theme.text, PW_INK);
  const card = hex(theme.surface, '#FFFFFF');
  return {
    dark, page, card, ink,
    muted: hex(theme.textSecondary, PW_MUTED),
    line: hex(theme.border, PW_LINE),
    soft: hex(theme.surfaceAlt, PW_SOFT),
    solid: dark ? hex(theme.surfaceAlt, card) : ink,
    font: theme.fontFamily || PW_FONT,
  };
}

function pwSplitHeadline(headline: string): { first: string; lead: string; accent: string } {
  const text = (headline || '').trim();
  const sentences = text.split(/(?<=\.)\s+/).filter(Boolean);
  if (sentences.length > 1) {
    const last = sentences.pop() as string;
    const words = last.split(' ');
    const cut = Math.max(1, words.length - 2);
    return { first: sentences.join(' '), lead: `${words.slice(0, cut).join(' ')} `, accent: words.slice(cut).join(' ') };
  }
  const words = text.split(' ');
  if (words.length < 3) return { first: '', lead: '', accent: text };
  const cut = words.length - 2;
  return { first: '', lead: `${words.slice(0, cut).join(' ')} `, accent: words.slice(cut).join(' ') };
}

function buildFeatures(theme: any, t: Record<string, string>, contextFeatures?: FeatureDisplayInfo[]) {
  // Features read from the idea's own text (utils/ideaLandingTexts) are the
  // most specific there are; otherwise the selected features' catalogue cards.
  if (contextFeatures && contextFeatures.length > 0 && !t.ideaFeatures) {
    const colors = PALETTE_CYCLE(theme);
    return contextFeatures.map((f, i) => ({
      icon: NAV_ICONS[f.icon] || NAV_ICONS['dashboard'],
      title: f.title,
      description: f.description,
      color: colors[i % colors.length],
    }));
  }

  // Fallback: use section registry defaults. Slots 7-10 hold the rest of an
  // idea's own feature list (ideaLandingTexts keeps up to 10).
  const icons = [NAV_ICONS['medical'], NAV_ICONS['calendar'], SECURITY_ICON, NAV_ICONS['chart'], NAV_ICONS['video'], NAV_ICONS['prescription']];
  const colors = [theme.primary, theme.info, theme.success, theme.warning, '#9c27b0', theme.error];
  return Array.from({ length: MAX_FEATURE_CARDS }, (_, i) => ({
    icon: icons[i % icons.length] || NAV_ICONS['dashboard'],
    title: t[`feature${i + 1}Title`] || '',
    description: t[`feature${i + 1}Desc`] || '',
    color: colors[i % colors.length],
  })).filter(x => x.title);
}

/** The most feature cards a landing shows (the idea's own list, up to 10). */
const MAX_FEATURE_CARDS = 10;
/** The looks whose cards each carry a picture show 6 of them; the rest of the
 *  idea's features follow as plain cards in a full row. */
const PICTURE_CARDS = 6;
/** The idea's own list shows up to 10; the catalogue's cards stay at 6. */
const featureCap = (t: Record<string, string>) => (t.ideaFeatures ? MAX_FEATURE_CARDS : PICTURE_CARDS);

function buildSteps(t: Record<string, string>) {
  return [
    { step: t.step1Number || '01', title: t.step1Title || '', description: t.step1Desc || '' },
    { step: t.step2Number || '02', title: t.step2Title || '', description: t.step2Desc || '' },
    { step: t.step3Number || '03', title: t.step3Title || '', description: t.step3Desc || '' },
  ].filter(s => s.title);
}

// Only the figures the app was actually given.
//
// These used to fall back to a customer count, an uptime percentage, an
// integration count and a review score — all invented, for a product that
// had just been generated and had no users at all. An app that supplies
// no figures now shows no figures, and the bar hides itself.
function buildStats(t: Record<string, string>) {
  return [
    { value: t.stat1Value || '', label: t.stat1Label || '' },
    { value: t.stat2Value || '', label: t.stat2Label || '' },
    { value: t.stat3Value || '', label: t.stat3Label || '' },
    { value: t.stat4Value || '', label: t.stat4Label || '' },
  ].filter(s => s.value);
}

// Only the quotes the app was actually given — see buildStats. The defaults
// behind these were three invented people with names, job titles and
// opinions about a product nobody had used yet.
function buildTestimonials(t: Record<string, string>) {
  return [
    { name: t.testimonial1Name || '', role: t.testimonial1Role || '', quote: t.testimonial1Quote || '' },
    { name: t.testimonial2Name || '', role: t.testimonial2Role || '', quote: t.testimonial2Quote || '' },
    { name: t.testimonial3Name || '', role: t.testimonial3Role || '', quote: t.testimonial3Quote || '' },
  ].filter(x => x.quote);
}

/* ── Shared components ─────────────────────────────────── */

const Navbar: React.FC<{ config: any; t: Record<string, string>;
 }> = ({ config, t }) => {
  const theme = useAppTheme();
  const m = (typeof window !== 'undefined' && window.innerWidth < 760);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: m ? 1.5 : 3, py: m ? 1 : 1.5, background: theme.headerGradient, position: 'sticky', top: 0, zIndex: 10 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
        <PreviewBrandMark logoUrl={cfgMissing} logoMark={cfgMissing} alt={"DentalEase"} sx={{ width: 30, height: 30, borderRadius: `${theme.borderRadius / 2}px`, backgroundColor: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff">
            <path d="M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM10 4h4v2h-4V4zm6 11h-3v3h-2v-3H8v-2h3v-3h2v3h3v2z" />
          </svg>
        </PreviewBrandMark>
        <Typography sx={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff', fontFamily: theme.fontFamily }}>Revolutionize Your Dental Practice</Typography>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        {!m && [t.navLink1, t.navLink2, t.navLink3].filter(Boolean).map(label => (
          <Box key={label} sx={{ px: 1.5, py: 0.5, fontSize: '0.75rem', fontWeight: 500, color: 'rgba(255,255,255,0.85)', fontFamily: theme.fontFamily, cursor: 'pointer', borderRadius: '6px', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)', color: '#fff' }, transition: 'all 0.15s' }}>
            {label}
          </Box>
        ))}
        <Box onClick={() => (window.location.href = '/login')} sx={{ px: 1.5, py: 0.5, fontSize: '0.75rem', fontWeight: 600, color: '#fff', fontFamily: theme.fontFamily, cursor: 'pointer', borderRadius: '6px', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' }, transition: 'all 0.15s', ml: 0.5 }}>
          {t.signInLink || 'Sign In'}
        </Box>
        <Box onClick={() => (window.location.href = '/signup')} sx={{ px: 2, py: 0.5, fontSize: '0.75rem', fontWeight: 600, color: theme.primary, fontFamily: theme.fontFamily, cursor: 'pointer', borderRadius: '8px', backgroundColor: '#fff', ml: 0.5, '&:hover': { opacity: 0.9 }, transition: 'all 0.15s' }}>
          {t.signUpButton || 'Sign Up'}
        </Box>
      </Box>
    </Box>
  );
};


const FooterSection: React.FC<{ config: any; t: Record<string, string> }> = ({ config, t }) => {
  const theme = useAppTheme();
  const m = (typeof window !== 'undefined' && window.innerWidth < 760);
  return (
    <Box sx={{ py: m ? 2 : 3, px: m ? 2 : 4, backgroundColor: theme.surface, borderTop: `1px solid ${theme.border}` }}>
      <Box sx={{ display: 'flex', flexDirection: m ? 'column' : 'row', justifyContent: m ? 'center' : 'space-between', alignItems: m ? 'flex-start' : 'center', flexWrap: 'wrap', gap: m ? 1.5 : 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <PreviewBrandMark logoUrl={cfgMissing} logoMark={cfgMissing} alt={"DentalEase"} sx={{ width: 24, height: 24, borderRadius: `${theme.borderRadius / 3}px`, background: theme.headerGradient, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="#fff"><path d="M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM10 4h4v2h-4V4zm6 11h-3v3h-2v-3H8v-2h3v-3h2v3h3v2z" fill="white"/></svg>
          </PreviewBrandMark>
          <Typography sx={{ fontSize: '0.72rem', color: theme.textSecondary, fontFamily: theme.fontFamily }}>
            {t.copyright || `\u00A9 2026 ${"DentalEase"}. All rights reserved.`}
          </Typography>
        </Box>
        {(cfgMissing || cfgMissing || cfgMissing) && (
          <Typography sx={{ fontSize: '0.7rem', color: theme.textSecondary, fontFamily: theme.fontFamily }}>
            {[cfgMissing, cfgMissing, cfgMissing].filter(Boolean).join('  ·  ')}
          </Typography>
        )}
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', minWidth: 0 }}>
          {compliance.map(c => (
            <Box key={c} sx={{ px: 1.5, py: 0.3, borderRadius: '12px', backgroundColor: `${theme.success}12`, fontSize: '0.65rem', fontWeight: 600, color: theme.success, fontFamily: theme.fontFamily, whiteSpace: 'nowrap' }}>{badgeName(c)}</Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
};

/* ── Premium landing (the ten older landings, every screen size) ──
   The ten older landings now draw one light, glass page: a frosted sticky
   header with section links (a menu button on narrow screens), a two-column
   hero (words left, a small view of the app right), a bento of feature cards,
   three steps, a privacy block, an FAQ, a call to action and a footer, over
   soft pastel glows. Each older landing keeps a look of its own: its glow
   palette and its card layout (bento / list / grid). Every word comes from the
   section texts the idea produced (utils/ideaLandingTexts: subject, audience,
   feature benefits, steps, FAQ); the app view's figures are PW_SAMPLE and are
   labelled "Sample data". It lays itself out from its own width, so the side
   preview panel, the full-screen preview and the built app match. Kept up
   here, before the variants, so the build keeps it.
   PREMIUM_LANDING = false brings the older pages back. */
const PREMIUM_LANDING = true;
const PW_GLOW = { indigo: '129,140,248', lilac: '216,180,254', sky: '125,211,252', pink: '249,168,212', mint: '110,231,183', butter: '253,224,71' };
const COMPACT_LOOKS: { glows: [string, string, string]; cards: 'bento' | 'list' | 'grid' }[] = [
  { glows: [PW_GLOW.indigo, PW_GLOW.lilac, PW_GLOW.butter], cards: 'bento' },  // 0 Classic
  { glows: [PW_GLOW.sky, PW_GLOW.mint, PW_GLOW.lilac], cards: 'list' },        // 1 Split hero
  { glows: [PW_GLOW.pink, PW_GLOW.lilac, PW_GLOW.sky], cards: 'grid' },        // 2 Cinematic
  { glows: [PW_GLOW.indigo, PW_GLOW.sky, PW_GLOW.mint], cards: 'bento' },      // 3 Minimal
  { glows: [PW_GLOW.lilac, PW_GLOW.pink, PW_GLOW.butter], cards: 'grid' },     // 4 Cards first
  { glows: [PW_GLOW.mint, PW_GLOW.sky, PW_GLOW.indigo], cards: 'bento' },      // 5 Bento grid
  { glows: [PW_GLOW.butter, PW_GLOW.pink, PW_GLOW.indigo], cards: 'list' },    // 6 Video hero
  { glows: [PW_GLOW.sky, PW_GLOW.indigo, PW_GLOW.pink], cards: 'list' },       // 7 Sidebar landing
  { glows: [PW_GLOW.mint, PW_GLOW.butter, PW_GLOW.lilac], cards: 'grid' },     // 8 Timeline
  { glows: [PW_GLOW.pink, PW_GLOW.indigo, PW_GLOW.mint], cards: 'bento' },     // 9 Magazine
];
/** Icons read from a feature's meaning (what it does first, its subject last). */
const PW_ICONS = {
  moon: 'M12.34 2.02C6.59 1.82 2 6.42 2 12c0 5.52 4.48 10 10 10 3.71 0 6.93-2.02 8.66-5.02-7.51-.25-12.09-8.43-8.32-14.96z',
  insights: 'M21 8c-1.45 0-2.26 1.44-1.93 2.51l-3.55 3.56c-.3-.09-.74-.09-1.04 0l-2.55-2.55C12.27 10.45 11.46 9 10 9c-1.45 0-2.27 1.44-1.93 2.52l-4.56 4.55C2.44 15.74 1 16.55 1 18c0 1.1.9 2 2 2 1.45 0 2.26-1.44 1.93-2.51l4.55-4.56c.3.09.74.09 1.04 0l2.55 2.55C12.73 16.55 13.54 18 15 18c1.45 0 2.27-1.44 1.93-2.52l3.56-3.55c1.07.33 2.51-.48 2.51-1.93 0-1.1-.9-2-2-2z',
  gauge: 'M20.38 8.57l-1.23 1.85a8 8 0 0 1-.22 7.58H5.07A8 8 0 0 1 15.58 6.85l1.85-1.23A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0-.27-10.44zm-9.79 6.84a2 2 0 0 0 2.83 0l5.66-8.49-8.49 5.66a2 2 0 0 0 0 2.83z',
  checklist: 'M22 7h-9v2h9V7zm0 8h-9v2h9v-2zM5.54 11 2 7.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L5.54 11zm0 8L2 15.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L5.54 19z',
  alert: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
  report: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
  trending: 'M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z',
  watch: 'M20 12c0-2.54-1.19-4.81-3.04-6.27L16 0H8l-.95 5.73C5.19 7.19 4 9.45 4 12s1.19 4.81 3.05 6.27L8 24h8l.96-5.73C18.81 16.81 20 14.54 20 12zM6 12c0-3.31 2.69-6 6-6s6 2.69 6 6-2.69 6-6 6-6-2.69-6-6z',
  heart: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
  pill: 'M4.22 11.29l5.07-5.07a6 6 0 0 1 8.49 8.49l-5.07 5.07a6 6 0 0 1-8.49-8.49zm1.42 1.42a4 4 0 0 0 5.66 5.66l2.5-2.5-5.66-5.66-2.5 2.5z',
  calendar: 'M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11z',
  chat: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
  shield: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z',
  menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
  close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  play: 'M8 5v14l11-7z',
  plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  medical: 'M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM10 4h4v2h-4V4zm6 11h-3v3h-2v-3H8v-2h3v-3h2v3h3v2z',
};
const PW_ICON_RULES: [RegExp, string][] = [
  [/wearable|device|watch|sync|import|sensor/i, PW_ICONS.watch],
  [/analy|pattern|trend|insight/i, PW_ICONS.insights],
  [/score|assess|scale|questionnaire|gauge|risk|screening/i, PW_ICONS.gauge],
  [/recommend|plan|goal|checklist|tip|improv|coach/i, PW_ICONS.checklist],
  [/detect|disturb|alert|warning|flag|identif|disorder/i, PW_ICONS.alert],
  [/report|summar|document|record|note/i, PW_ICONS.report],
  [/progress|monitor|track/i, PW_ICONS.trending],
  [/heart|cardio|vital|blood pressure/i, PW_ICONS.heart],
  [/medic|pill|dose|prescri|pharm|drug/i, PW_ICONS.pill],
  [/appoint|book|schedul|calendar|visit/i, PW_ICONS.calendar],
  [/chat|message|tele|video|consult|community/i, PW_ICONS.chat],
  [/sleep|night|bed|insomnia/i, PW_ICONS.moon],
];
/** One icon per role, read from the role's own name ("Physiotherapist" -> a
 *  runner, "Dental Patient" -> a person), so two roles never share a letter tile. */
const PW_ROLE_ICONS = {
  person: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  run: 'M13.49 5.48c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-3.6 13.9 1-4.4 2.1 2v6h2v-7.5l-2.1-2 .6-3c1.3 1.5 3.3 2.5 5.5 2.5v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1l-5.2 2.2v4.7h2v-3.4l1.8-.7-1.6 8.1-4.9-1-.4 2 7 1.4z',
  family: 'M16.5 12c1.38 0 2.49-1.12 2.49-2.5S17.88 7 16.5 7C15.12 7 14 8.12 14 9.5s1.12 2.5 2.5 2.5zM9 11c1.66 0 2.99-1.34 2.99-3S10.66 5 9 5C7.34 5 6 6.34 6 8s1.34 3 3 3zm7.5 3c-1.83 0-5.5.92-5.5 2.75V19h11v-2.25c0-1.83-3.67-2.75-5.5-2.75zM9 13c-2.33 0-7 1.17-7 3.5V19h7v-2.25c0-.85.33-2.34 2.37-3.47C10.5 13.1 9.66 13 9 13z',
};
const PW_ROLE_RULES: [RegExp, string][] = [
  [/physio|therap|rehab|trainer|coach|fitness|exercise|sport/i, PW_ROLE_ICONS.run],
  [/caregiver|carer|family|parent|guardian|relative/i, PW_ROLE_ICONS.family],
  [/admin|manager|owner|operator|super/i, PW_ICONS.shield],
  [/pharma|chemist/i, PW_ICONS.pill],
  [/lab|technician|radiolog|patholog/i, PW_ICONS.report],
  [/research|analyst|scientist/i, PW_ICONS.insights],
  [/nurse|midwife/i, PW_ICONS.heart],
  [/sleep/i, PW_ICONS.moon],
  [/cardio|heart/i, PW_ICONS.heart],
  [/doctor|physician|clinician|surgeon|specialist|dentist|provider|gp\b|psychiatr|consultant/i, PW_ICONS.medical],
  [/patient|client|member|user|customer|person|individual/i, PW_ROLE_ICONS.person],
];
function pwRoleIcon(role: string, side?: string): string {
  const hit = PW_ROLE_RULES.find(([re]) => re.test(role || ''));
  return hit ? hit[1] : (side === 'self' ? PW_ROLE_ICONS.person : PW_ICONS.medical);
}
function pwIconFor(title: string, fallback: string): string {
  const hit = PW_ICON_RULES.find(([re]) => re.test(title || ''));
  return hit ? hit[1] : (fallback || PW_ICONS.checklist);
}
/** "Smart Sleep Monitoring & Wellness." → ["Smart Sleep Monitoring", "& Wellness."]: the
 *  second line is the one drawn in the gradient. */
function pwTwoLines(headline: string): [string, string] {
  const text = (headline || '').trim();
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (sentences.length > 1) return [sentences.slice(0, -1).join(' '), sentences[sentences.length - 1]];
  const amp = text.search(/\s(?:&|and)\s[^&]*$/);
  if (amp > 0 && text.length - amp < 40) return [text.slice(0, amp), text.slice(amp + 1)];
  const words = text.split(/\s+/);
  if (words.length <= 3) return ['', text];
  const cut = words.length - Math.max(2, Math.ceil(words.length / 3));
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
}
/** The registry's default steps (about departments and hospital workflows), told
 *  apart so the page never shows them; spelled so the words never reach a build. */
const PW_DEFAULT_STEPS_RE = /departments|clinical\s+work|Go Live/i;
/** One plain line per selected standard for "Your data, protected", keyed by
 *  the badge name in capitals without spaces. Ready / built-with / scaffolded
 *  words only: no certification, no clearance, no promise. A standard not
 *  listed reads "Built with <name> controls." */
const PW_STANDARD_LINES: Record<string, string> = {
  HIPAA: 'HIPAA-ready: role-based access and audit logs around protected health information.',
  HITECH: 'Built with HITECH controls, alongside HIPAA.',
  GDPR: 'Built with GDPR controls: consent, and requests to see or delete personal data.',
  UKGDPR: 'Built with UK GDPR controls for people in the United Kingdom.',
  DPDPACT: 'Built with DPDP Act controls for consent and personal data in India.',
  CCPA: 'Built with CCPA controls for people in California.',
  CPRA: 'Built with CPRA controls for people in California.',
  PIPEDA: 'Built with PIPEDA controls for personal health data in Canada.',
  LGPD: 'Built with LGPD controls for personal data in Brazil.',
  POPIA: 'Built with POPIA controls for personal data in South Africa.',
  PDPA: 'Built with PDPA controls for personal data.',
  HL7FHIR: 'Dental Health Records scaffolded against the HL7 FHIR data standard.',
  HL7: 'Dental Health Records scaffolded against the HL7 data standard.',
  WCAG21: 'Screens built with WCAG 2.1 accessibility guidance in mind.',
  SECTION508: 'Screens built with Section 508 accessibility guidance in mind.',
  NISTCSF: 'Scaffolded against NIST CSF security controls.',
  NIS2: 'Scaffolded against NIS2 security controls.',
  SOC2: 'Scaffolded against SOC 2 controls. No SOC 2 report is claimed.',
};
function pwStandardLine(name: string): string {
  const own = PW_STANDARD_LINES[String(name || '').toUpperCase().replace(/[^A-Z0-9]/g, '')];
  return withoutComplianceClaim(own, `Built with ${name} controls.`);
}

const CompactLanding: React.FC<any & { look: number }> = ({ config, st, show, contextFeatures, look }) => {
  const theme = useAppTheme();
  const pw = pwPalette(theme);
  const font = pw.font;
  const style = COMPACT_LOOKS[look] || COMPACT_LOOKS[0];
  // its own width decides the layout: the side panel (~470 px), a tablet, a desktop
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = React.useState<number>((typeof window !== 'undefined' && window.innerWidth < 760) ? 400 : 1200);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [tab, setTab] = React.useState(0);
  const [faqOpen, setFaqOpen] = React.useState(0);
  React.useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  React.useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);
  const phone = (typeof window !== 'undefined' && window.innerWidth < 760) || width < 640;
  const menuMode = (typeof window !== 'undefined' && window.innerWidth < 760) || width < 860;
  const twoCol = !(typeof window !== 'undefined' && window.innerWidth < 760) && width >= 1024;
  const cols = phone ? 1 : width < 980 ? 2 : 3;
  const px = phone ? 2 : 3;

  const ink = pw.dark ? PW_INK : pw.ink;
  const muted = '#475467';
  const page = '#F5F6FD';
  const accent = theme.primary || '#4F46E5';
  const accent2 = theme.secondary || '#A855F7';
  const navT = st['navbar'] || {};
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const hiwT = st['how-it-works'] || {};
  const ctaT = st['cta'] || {};
  const footT = st['footer'] || {};
  const appName = "DentalEase" || 'App';
  const isSleep = heroT.subject === 'sleep';
  const audience = heroT.audience || '';
  const badges = compliance.map(c => badgeName(c));
  const tints = [accent, '#7E22CE', '#B45309', '#0369A1', '#BE185D', '#047857'];
  const features = buildFeatures(theme, featT, contextFeatures).slice(0, featureCap(featT))
    .map((f, i) => ({ ...f, icon: pwIconFor(f.title, f.icon), tint: tints[i % tints.length] }));
  const descOf = (f: { title: string; description: string }) => {
    const n = (s: string) => (s || '').replace(/[.\s]+$/, '').trim().toLowerCase();
    return f.description && n(f.description) !== n(f.title) ? f.description : '';
  };
  const f0 = features[0]?.title || appName;
  const rawSteps = buildSteps(hiwT);
  const genericSteps = rawSteps.length === 0 || rawSteps.some(s => PW_DEFAULT_STEPS_RE.test(`${s.title} ${s.description}`));
  const steps = genericSteps
    ? [
        { step: '1', title: 'Create your account', description: 'Sign up with your email in a few minutes.' },
        { step: '2', title: `Start with ${f0.charAt(0).toLowerCase()}${f0.slice(1)}`, description: `Add your first entries. ${appName} keeps them in one place.` },
        { step: '3', title: 'Follow your progress', description: 'See how things change over time.' },
      ]
    : rawSteps;
  const stepsHeading = !hiwT.heading || /get started in minutes/i.test(hiwT.heading) ? 'Up and running in 3 steps' : hiwT.heading;
  const [line1, line2] = pwTwoLines(heroT.headline || appName);
  const subtitle = cfgMissing || heroT.subtitle || '';
  const faqs: [string, string][] = [];
  for (let i = 1; i <= 6; i++) if (footT[`faq${i}Q`] && footT[`faq${i}A`]) faqs.push([footT[`faq${i}Q`], footT[`faq${i}A`]]);
  if (!faqs.length) {
    faqs.push(['Who can see my data?', 'Only you and the people your organisation gives access to. Each role sees only what it needs, and every access is logged.']);
    faqs.push([`Is ${appName} a replacement for a Dentist?`, `No. ${appName} does not give a Dental Examination. Talk to a qualified clinician about Dental Examination or Dental Treatment.`]);
  }
  const privacyCards: [string, string][] = [
    ['Secure sign-in', 'Every request is checked against the signed-in account.'],
    ['Role-based access', 'Each person sees only what their role allows.'],
    footT.consent === '1' ? ['Consent first', 'You choose what to share, and can change it later.'] : ['Your own records', 'People see only their own data, never anyone else’s.'],
    ['Audit trail', 'Every access to health data is logged for review.'],
  ];
  const showYou = audience === 'self' || audience === 'both';
  const showClinic = audience === 'staff' || audience === 'both' || !audience;
  const tabs = [...(showYou ? ['you'] : []), ...(showClinic ? ['clinic'] : [])];
  const activeTab = tabs[Math.min(tab, tabs.length - 1)] || 'clinic';
  const people = (heroT.mockPeople ? heroT.mockPeople.split('|') : PW_SAMPLE_PEOPLE).slice(0, 3);
  const levels = (heroT.mockLevels || 'Review|Due|On track').split('|');
  const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const personal = isSleep ? PW_SAMPLE.sleep : PW_SAMPLE.generic;
  const reduceMotion = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = (id: string) => {
    setMenuOpen(false);
    const el = rootRef.current?.querySelector(`[data-pw="${id}"]`) as HTMLElement | null;
    el?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };
  // Ready sections, each shown only when the idea gave what it needs
  // (utils/ideaLandingTexts): "Who it's for" (who* in how-it-works, two or
  // more roles), "Inside the app" (inside* in features: the idea's own
  // features each role uses) and the selected standards, one line each.
  const whoCards = [1, 2, 3, 4]
    .map(i => ({ title: hiwT[`who${i}Title`] || '', desc: hiwT[`who${i}Desc`] || '', side: hiwT[`who${i}Side`] || '' }))
    .filter(r => r.title);
  const showWho = !!show['how-it-works'] && whoCards.length >= 2;
  const insideRoles = [1, 2, 3, 4]
    .map(i => ({ role: featT[`inside${i}Role`] || '', items: (featT[`inside${i}Items`] || '').split('|').map(s => s.trim()).filter(Boolean) }))
    .filter(r => r.role && r.items.length);
  const showInside = !!show['features'] && insideRoles.length >= 2;
  const standardLines = badges.map(b => [b, pwStandardLine(b)] as [string, string]);
  const links: [string, string][] = [
    ...(show['features'] && features.length ? [['features', 'Features'] as [string, string]] : []),
    ...(showWho ? [['who', 'Who it’s for'] as [string, string]] : []),
    ...(showInside ? [['inside', 'Inside the app'] as [string, string]] : []),
    ...(show['how-it-works'] ? [['how', 'How it works'] as [string, string]] : []),
    ['privacy', 'Privacy'],
    ['faq', 'FAQ'],
  ];
  // Six links do not fit beside the brand and buttons below ~1120 px: the menu button takes them.
  const navMenuMode = menuMode || (links.length > 4 && width < 1120);

  // shared looks
  // the one glass look (shared/glassLook.ts), shared with sign-in and the app's pages
  const glass = GLASS_CARD;
  const glassStrong = GLASS_CARD_STRONG;
  const lift = {
    transition: 'transform .2s, box-shadow .2s, border-color .2s',
    '&:hover': { transform: 'translateY(-4px)', borderColor: 'rgba(165,180,252,.7)', boxShadow: `0 22px 48px ${accent}24, inset 0 1px 0 #fff` },
    '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&:hover': { transform: 'none' } },
  };
  const focus = { '&:focus-visible': { outline: '3px solid #A5B4FC', outlineOffset: '2px' } };
  const btnBase = { border: 0, m: 0, fontFamily: font, cursor: 'pointer', minHeight: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 1, ...focus };
  const primaryBtn = { ...btnBase, px: 3, py: 1.3, borderRadius: '14px', backgroundColor: accent, color: '#fff', fontWeight: 700, fontSize: '0.95rem', boxShadow: `0 12px 30px ${accent}59` };
  const secondaryBtn = { ...btnBase, ...glass, px: 3, py: 1.3, borderRadius: '14px', color: ink, fontWeight: 600, fontSize: '0.95rem' };
  const h2 = { fontSize: phone ? '1.75rem' : '2.4rem', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.12, color: ink, fontFamily: font };
  const eyebrow = { fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase' as const, color: accent, fontFamily: font };
  const wrap = { position: 'relative' as const, zIndex: 1, maxWidth: 1180, mx: 'auto' };
  const section = (id: string) => ({ component: 'section' as const, 'data-pw': id, 'aria-labelledby': `pw-${id}-h` });
  const sectionSx = { position: 'relative' as const, overflow: 'clip', scrollMarginTop: '84px', px };
  const Glow = ({ c, size, pos }: { c: string; size: number; pos: Record<string, number | string> }) => (
    <Box aria-hidden sx={{ position: 'absolute', width: size, height: size, borderRadius: '50%', filter: 'blur(50px)', pointerEvents: 'none', zIndex: 0,
                           background: `radial-gradient(circle, rgba(${c},.45), transparent 70%)`, ...pos }} />
  );
  const Icon = ({ d, c, s = 20 }: { d: string; c: string; s?: number }) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={c} aria-hidden><path d={d} /></svg>
  );
  const IconTile = ({ d, c, s = 46 }: { d: string; c: string; s?: number }) => (
    <Box sx={{ width: s, height: s, borderRadius: '16px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
               backgroundColor: `${c}14`, border: `1px solid ${c}33`, boxShadow: `0 8px 20px ${c}2E` }}>
      <Icon d={d} c={c} s={Math.round(s * 0.46)} />
    </Box>
  );
  const SampleTag = () => (
    <Typography component="span" sx={{ fontSize: '0.66rem', fontWeight: 700, color: muted, fontFamily: font, px: 1, py: 0.3, borderRadius: '999px', backgroundColor: 'rgba(255,255,255,.7)', border: '1px solid rgba(15,23,42,.06)', whiteSpace: 'nowrap' }}>Sample</Typography>
  );
  const logoPath = isSleep ? PW_ICONS.moon : heroT.subject === 'heart' ? PW_ICONS.heart : PW_ICONS.medical;
  const logoColor = isSleep ? '#FCD34D' : '#fff';
  const Logo = () => (
    <PreviewBrandMark logoUrl={cfgMissing} logoMark={cfgMissing} alt={appName}
      sx={{ width: 40, height: 40, borderRadius: '12px', background: `linear-gradient(135deg, ${accent}, ${accent2})`, boxShadow: `0 8px 20px ${accent}40`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill={logoColor} aria-hidden><path d={logoPath} /></svg>
    </PreviewBrandMark>
  );
  const tile = { p: 1.4, borderRadius: '14px', backgroundColor: 'rgba(255,255,255,.7)', border: '1px solid rgba(15,23,42,.06)', minWidth: 0 };

  // ── the small view of the app (sample data) ──
  const ringId = `pwRing${look}`;
  const ring = (score: number, label: string) => {
    const r = 46, c = 2 * Math.PI * r;
    return (
      <Box role="img" aria-label={`${label} ${score} out of 100`} sx={{ position: 'relative', width: 120, height: 120, flexShrink: 0 }}>
        <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden>
          <defs><linearGradient id={ringId} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={accent} /><stop offset="100%" stopColor={accent2} /></linearGradient></defs>
          <circle cx="60" cy="60" r={r} fill="none" stroke={`${accent}1F`} strokeWidth="11" />
          <circle cx="60" cy="60" r={r} fill="none" stroke={`url(#${ringId})`} strokeWidth="11" strokeLinecap="round"
                  strokeDasharray={`${(c * score) / 100} ${c}`} transform="rotate(-90 60 60)" />
        </svg>
        <Box sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <Typography sx={{ fontSize: '1.9rem', fontWeight: 800, color: ink, fontFamily: font, lineHeight: 1 }}>{score}</Typography>
          <Typography sx={{ fontSize: '0.66rem', color: muted, fontFamily: font }}>{label}</Typography>
        </Box>
      </Box>
    );
  };
  const stageColors = ['#FBBF24', '#A78BFA', '#6366F1', '#312E81'];
  const personalView = (
    <Box>
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexDirection: phone ? 'column' : 'row' }}>
        {ring(personal.score, isSleep ? 'Sleep score' : 'This week')}
        <Box sx={{ flex: 1, width: '100%', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
          {personal.tiles.map(([l, v]) => (
            <Box key={l} sx={tile}>
              <Typography noWrap sx={{ fontSize: '0.7rem', color: muted, fontFamily: font }}>{l}</Typography>
              <Typography sx={{ fontSize: '1.05rem', fontWeight: 800, color: ink, fontFamily: font }}>{v}</Typography>
            </Box>
          ))}
        </Box>
      </Box>
      {isSleep && (
        <Box sx={{ mt: 2 }}>
          <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: ink, fontFamily: font, mb: 0.8 }}>Last night&apos;s stages</Typography>
          <Box sx={{ display: 'flex', height: 12, borderRadius: '999px', overflow: 'hidden' }}>
            {PW_SAMPLE.sleep.stages.map(([l, p], k) => <Box key={l} sx={{ width: `${p}%`, backgroundColor: stageColors[k] }} />)}
          </Box>
          <Box sx={{ mt: 0.8, display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            {PW_SAMPLE.sleep.stages.map(([l], k) => (
              <Box key={l} sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                <Box sx={{ width: 8, height: 8, borderRadius: '3px', backgroundColor: stageColors[k] }} />
                <Typography sx={{ fontSize: '0.7rem', color: muted, fontFamily: font }}>{l}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}
      <Box sx={{ mt: 2, p: 1.6, borderRadius: '16px', backgroundColor: '#FFFAEB', border: '1px solid #FDE68A', display: 'flex', gap: 1.2 }}>
        <Icon d={isSleep ? PW_ICONS.moon : PW_ICONS.checklist} c="#B54708" s={18} />
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: '0.78rem', fontWeight: 800, color: '#B54708', fontFamily: font }}>{isSleep ? 'Tonight’s tip' : 'Next step'}</Typography>
          <Typography sx={{ fontSize: '0.78rem', color: '#7A2E0E', fontFamily: font, lineHeight: 1.5 }}>
            {isSleep ? PW_SAMPLE.sleep.tip : `Open ${f0.charAt(0).toLowerCase()}${f0.slice(1)} to see what changed this week.`}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
  const clinicView = (
    <Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1, mb: 1.5 }}>
        {[heroT.mockStat1 || 'Dental Patients', heroT.mockStat2 || 'On track', heroT.mockStat3 || 'Needs review'].map((l, k) => (
          <Box key={l} sx={tile}>
            <Typography noWrap sx={{ fontSize: '0.7rem', color: muted, fontFamily: font }}>{l}</Typography>
            <Typography sx={{ fontSize: '1.25rem', fontWeight: 800, color: ink, fontFamily: font }}>{PW_SAMPLE.clinic.kpis[k]}</Typography>
          </Box>
        ))}
      </Box>
      {people.map((p, k) => (
        <Box key={p} sx={{ display: 'flex', alignItems: 'center', gap: 1.2, py: 1, borderTop: '1px solid rgba(15,23,42,.06)' }}>
          <Box sx={{ width: 32, height: 32, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: k === 1 ? '#ECFDF3' : `${accent}1A`, color: k === 1 ? '#05603A' : accent, fontSize: '0.68rem', fontWeight: 800, fontFamily: font }}>{initials(p)}</Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: '0.8rem', fontWeight: 700, color: ink, fontFamily: font }}>{p}</Typography>
            <Box sx={{ mt: 0.5, height: 6, borderRadius: '999px', backgroundColor: `${accent}1A` }}>
              <Box sx={{ width: `${PW_SAMPLE.clinic.pct[k]}%`, height: '100%', borderRadius: '999px', background: `linear-gradient(90deg, ${accent}, ${accent2})` }} />
            </Box>
          </Box>
          <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: ink, fontFamily: font, width: 28, textAlign: 'right' }}>{PW_SAMPLE.clinic.pct[k]}</Typography>
          <Box component="span" sx={{ px: 1, py: 0.3, borderRadius: '999px', fontSize: '0.66rem', fontWeight: 700, fontFamily: font, whiteSpace: 'nowrap',
                 ...(k === 0 ? { color: '#B54708', backgroundColor: '#FFFAEB', border: '1px solid #FDE68A' } : { color: '#05603A', backgroundColor: '#ECFDF3', border: '1px solid #A7F3D0' }) }}>{levels[k] || ''}</Box>
        </Box>
      ))}
      <Box component="button" type="button" onClick={() => (window.location.href = '/login')} sx={{ ...btnBase, mt: 1, px: 0, background: 'none', color: accent, fontWeight: 700, fontSize: '0.82rem' }}>
        Open dashboard →
      </Box>
    </Box>
  );
  const appView = (
    <Box sx={{ ...glassStrong, borderRadius: '28px', p: phone ? 2 : 2.5, width: '100%', minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 2 }}>
        {tabs.length > 1 ? (
          <Box role="tablist" aria-label="Sample views"
            onKeyDown={(e: React.KeyboardEvent) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setTab(t => (t + 1) % tabs.length); }
            }}
            sx={{ display: 'inline-flex', p: 0.5, borderRadius: '999px', backgroundColor: 'rgba(15,23,42,.05)' }}>
            {tabs.map((t, k) => (
              <Box key={t} component="button" type="button" role="tab" aria-selected={activeTab === t} tabIndex={activeTab === t ? 0 : -1}
                onClick={() => setTab(k)}
                sx={{ ...btnBase, minHeight: 36, px: 2, borderRadius: '999px', fontSize: '0.8rem', fontWeight: 700,
                      color: activeTab === t ? ink : muted, backgroundColor: activeTab === t ? '#fff' : 'transparent',
                      boxShadow: activeTab === t ? '0 2px 8px rgba(31,41,90,.10)' : 'none' }}>
                {t === 'you' ? 'For you' : 'For clinics'}
              </Box>
            ))}
          </Box>
        ) : (
          <Typography sx={{ fontSize: '0.95rem', fontWeight: 800, color: ink, fontFamily: font }}>{activeTab === 'you' ? (isSleep ? 'Your night' : 'Your week') : (heroT.mockTitle || "Today's overview")}</Typography>
        )}
        <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, color: muted, fontFamily: font, whiteSpace: 'nowrap' }}>Sample data</Typography>
      </Box>
      <Box role={tabs.length > 1 ? 'tabpanel' : undefined}>{activeTab === 'you' ? personalView : clinicView}</Box>
    </Box>
  );

  // feature card spans: bento keeps a wide first card, a full last one
  const spans = (() => {
    if (style.cards !== 'bento' || cols === 1) return features.map(() => 1);
    const base = cols === 3 ? [2, 1, 1, 1, 1, 3] : [2, 1, 1, 1, 1, 2];
    const sp = features.map((_, i) => Math.min(base[i] || 1, cols));
    let used = 0;
    sp.forEach((s, i) => {
      if (used + s > cols) used = 0;
      used += s;
      if (i === sp.length - 1 && used < cols) sp[i] += cols - used;
      if (used >= cols) used = 0;
    });
    return sp;
  })();
  const weekChart = (
    <Box sx={{ mt: 2, p: 1.6, borderRadius: '16px', backgroundColor: 'rgba(255,255,255,.6)', border: '1px solid rgba(15,23,42,.06)' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: ink, fontFamily: font }}>{personal.weekLabel} · this week</Typography>
        <SampleTag />
      </Box>
      <Box aria-hidden sx={{ display: 'flex', alignItems: 'flex-end', gap: 1, height: 70 }}>
        {PW_SAMPLE.week.map((h, k) => (
          <Box key={k} sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, height: '100%', justifyContent: 'flex-end' }}>
            <Box sx={{ width: '100%', height: `${(h / 8) * 100}%`, borderRadius: '6px', background: `linear-gradient(180deg, ${accent2}, ${accent})` }} />
            <Typography sx={{ fontSize: '0.62rem', color: muted, fontFamily: font }}>{'MTWTFSS'[k]}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
  const trend = PW_SAMPLE.trend;
  const tMin = Math.min(...trend) - 4, tMax = Math.max(...trend) + 4;
  const tPts = trend.map((v, k) => `${(k / (trend.length - 1)) * 300},${70 - ((v - tMin) / (tMax - tMin)) * 60}`).join(' ');
  const sparkline = (
    <Box sx={{ mt: 2, p: 1.6, borderRadius: '16px', backgroundColor: 'rgba(255,255,255,.6)', border: '1px solid rgba(15,23,42,.06)' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, gap: 1 }}>
        <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: ink, fontFamily: font }}>{personal.trendLabel} · last 8 weeks</Typography>
        <SampleTag />
      </Box>
      <svg width="100%" height="72" viewBox="0 0 300 72" preserveAspectRatio="none" aria-hidden>
        <defs><linearGradient id={`pwSpark${look}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#059669" stopOpacity="0.28" /><stop offset="100%" stopColor="#059669" stopOpacity="0" /></linearGradient></defs>
        <polygon points={`0,72 ${tPts} 300,72`} fill={`url(#pwSpark${look})`} />
        <polyline points={tPts} fill="none" stroke="#059669" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <Typography sx={{ fontSize: '0.66rem', color: muted, fontFamily: font }}>Week 1 · {trend[0]}</Typography>
        <Typography sx={{ fontSize: '0.66rem', color: muted, fontFamily: font }}>Week 8 · {trend[trend.length - 1]}</Typography>
      </Box>
    </Box>
  );

  return (
    <Box ref={rootRef} sx={{ height: '100%', overflowY: 'auto', overflowX: 'hidden', backgroundColor: page, fontFamily: font, color: ink,
                             scrollBehavior: reduceMotion ? 'auto' : 'smooth' }}>
      {show['navbar'] && (
        <Box component="header" sx={{ position: 'sticky', top: 0, zIndex: 20, backgroundColor: 'rgba(255,255,255,.62)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', borderBottom: '1px solid rgba(15,23,42,.06)' }}>
          <Box sx={{ maxWidth: 1180, mx: 'auto', px, py: 1.2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, minWidth: 0 }}>
              <Logo />
              <Typography noWrap sx={{ fontSize: '1.02rem', fontWeight: 800, color: ink, fontFamily: font }}>{appName}</Typography>
            </Box>
            {!navMenuMode && (
              <Box component="nav" aria-label="Main" sx={{ display: 'flex', gap: 3 }}>
                {links.map(([id, label]) => (
                  <Box key={id} component="button" type="button" onClick={() => go(id)} sx={{ ...btnBase, background: 'none', color: muted, fontSize: '0.88rem', fontWeight: 600, '&:hover': { color: ink } }}>{label}</Box>
                ))}
              </Box>
            )}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
              {!phone && (
                <Box component="button" type="button" onClick={() => (window.location.href = '/login')} sx={{ ...btnBase, px: 1.5, background: 'none', color: ink, fontSize: '0.88rem', fontWeight: 600 }}>{navT.signInLink || 'Sign in'}</Box>
              )}
              <Box component="button" type="button" onClick={() => (window.location.href = '/signup')} sx={{ ...primaryBtn, px: 2.2, py: 1, fontSize: '0.86rem' }}>{navT.signUpButton || 'Get started'}</Box>
              {navMenuMode && (
                <Box component="button" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}
                  sx={{ ...btnBase, width: 44, height: 44, borderRadius: '12px', ...glass }}>
                  <Icon d={menuOpen ? PW_ICONS.close : PW_ICONS.menu} c={ink} s={22} />
                </Box>
              )}
            </Box>
          </Box>
          {navMenuMode && menuOpen && (
            <Box component="nav" aria-label="Main" sx={{ px, pb: 2, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              {links.map(([id, label]) => (
                <Box key={id} component="button" type="button" onClick={() => go(id)} sx={{ ...btnBase, justifyContent: 'flex-start', px: 1.5, borderRadius: '12px', background: 'none', color: ink, fontSize: '0.95rem', fontWeight: 600, '&:hover': { backgroundColor: 'rgba(255,255,255,.7)' } }}>{label}</Box>
              ))}
              {phone && (
                <Box component="button" type="button" onClick={() => (window.location.href = '/login')} sx={{ ...btnBase, justifyContent: 'flex-start', px: 1.5, borderRadius: '12px', background: 'none', color: accent, fontSize: '0.95rem', fontWeight: 700 }}>{navT.signInLink || 'Sign in'}</Box>
              )}
            </Box>
          )}
        </Box>
      )}

      <Box component="main">
        {show['hero'] && (
          <Box {...section('hero')} sx={{ ...sectionSx, pt: phone ? 5 : 9, pb: phone ? 5 : 8 }}>
            <Glow c={style.glows[0]} size={520} pos={{ top: -160, left: -140 }} />
            <Glow c={style.glows[1]} size={460} pos={{ top: 40, right: -160 }} />
            <Glow c={style.glows[2]} size={360} pos={{ bottom: -140, left: '35%' }} />
            <Box sx={{ ...wrap, display: 'grid', gridTemplateColumns: twoCol ? 'minmax(0, 1.05fr) minmax(0, 1fr)' : 'minmax(0, 1fr)', gap: twoCol ? 6 : 4, alignItems: 'center' }}>
              <Box sx={{ minWidth: 0, textAlign: twoCol ? 'left' : 'center' }}>
                {features[0] && (
                  <Box sx={{ ...glass, display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.6, py: 0.7, mb: 2.5, borderRadius: '999px', maxWidth: '100%' }}>
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: accent, boxShadow: `0 0 0 4px ${accent}26, 0 0 12px ${accent}` }} />
                    <Typography noWrap sx={{ fontSize: '0.8rem', fontWeight: 600, color: ink, fontFamily: font }}>{features[0].title}</Typography>
                  </Box>
                )}
                <Typography id="pw-hero-h" component="h1" sx={{ fontSize: twoCol ? '3.6rem' : phone ? '2.35rem' : '3rem', fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1.08, color: ink, fontFamily: font }}>
                  {line1 && <>{line1}<br /></>}
                  <Box component="span" sx={{ background: `linear-gradient(90deg, ${accent}, ${accent2})`, WebkitBackgroundClip: 'text', backgroundClip: 'text', WebkitTextFillColor: 'transparent', color: accent }}>{line2}</Box>
                </Typography>
                {subtitle && (
                  <Typography sx={{ mt: 2.5, fontSize: phone ? '1rem' : '1.12rem', lineHeight: 1.6, color: muted, fontFamily: font, maxWidth: 560, mx: twoCol ? 0 : 'auto' }}>{subtitle}</Typography>
                )}
                <Box sx={{ mt: 3.5, display: 'flex', gap: 1.5, flexWrap: 'wrap', flexDirection: width < 480 ? 'column' : 'row', justifyContent: twoCol ? 'flex-start' : 'center' }}>
                  <Box component="button" type="button" onClick={() => (window.location.href = '/signup')} sx={primaryBtn}>{heroT.primaryButton || 'Get started'} →</Box>
                  <Box component="button" type="button" onClick={() => go('how')} sx={secondaryBtn}>
                    <Icon d={PW_ICONS.play} c={accent} s={18} />{heroT.secondaryButton || 'See how it works'}
                  </Box>
                </Box>
                <Box sx={{ mt: 2.5, display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: twoCol ? 'flex-start' : 'center' }}>
                  {[...badges.map(b => `${b}-ready`), 'Role-based access'].map(b => (
                    <Box key={b} sx={{ ...glass, display: 'inline-flex', alignItems: 'center', gap: 0.6, px: 1.2, py: 0.5, borderRadius: '999px' }}>
                      <Icon d={PW_CHECK} c="#05603A" s={14} />
                      <Typography sx={{ fontSize: '0.74rem', fontWeight: 600, color: ink, fontFamily: font }}>{b}</Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
              <Box sx={{ minWidth: 0, maxWidth: twoCol ? 'none' : 620, width: '100%', mx: 'auto' }}>{appView}</Box>
            </Box>
          </Box>
        )}

        {show['features'] && features.length > 0 && (
          <Box {...section('features')} sx={{ ...sectionSx, py: phone ? 5 : 8 }}>
            <Glow c={style.glows[1]} size={440} pos={{ top: 60, left: -180 }} />
            <Glow c={style.glows[2]} size={400} pos={{ bottom: -80, right: -140 }} />
            <Box sx={wrap}>
              <Box sx={{ textAlign: 'center', maxWidth: 720, mx: 'auto', mb: phone ? 3 : 5 }}>
                <Typography sx={eyebrow}>Features</Typography>
                <Typography id="pw-features-h" component="h2" sx={{ ...h2, mt: 1 }}>{featT.heading || 'Everything you need, in one place.'}</Typography>
                {featT.subtitle && <Typography sx={{ mt: 1.5, fontSize: '1rem', color: muted, fontFamily: font, lineHeight: 1.6 }}>{featT.subtitle}</Typography>}
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${style.cards === 'list' ? Math.min(cols, 2) : cols}, minmax(0, 1fr))`, gap: 2 }}>
                {features.map((f, i) => {
                  const desc = descOf(f);
                  const glowCorner = { position: 'absolute' as const, top: -60, right: -60, width: 180, height: 180, borderRadius: '50%', background: `radial-gradient(circle, ${f.tint}26, transparent 70%)`, pointerEvents: 'none' as const };
                  if (style.cards === 'list') {
                    return (
                      <Box key={f.title} sx={{ ...glass, ...lift, position: 'relative', overflow: 'hidden', borderRadius: '24px', p: 2.4, display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                        <Box aria-hidden sx={glowCorner} />
                        <IconTile d={f.icon} c={f.tint} />
                        <Box sx={{ minWidth: 0, position: 'relative' }}>
                          <Typography component="h3" sx={{ fontSize: '1.08rem', fontWeight: 700, color: ink, fontFamily: font, lineHeight: 1.3 }}>{f.title}</Typography>
                          {desc && <Typography sx={{ mt: 0.6, fontSize: '0.92rem', color: muted, fontFamily: font, lineHeight: 1.6 }}>{desc}</Typography>}
                        </Box>
                      </Box>
                    );
                  }
                  const span = spans[i];
                  const isBento = style.cards === 'bento';
                  return (
                    <Box key={f.title} sx={{ ...glass, ...lift, position: 'relative', overflow: 'hidden', borderRadius: '24px', p: phone ? 2.4 : 3, gridColumn: `span ${span}`, minWidth: 0 }}>
                      <Box aria-hidden sx={glowCorner} />
                      <Box sx={{ position: 'relative' }}>
                        <IconTile d={f.icon} c={f.tint} />
                        <Typography component="h3" sx={{ mt: 2, fontSize: '1.12rem', fontWeight: 700, color: ink, fontFamily: font, lineHeight: 1.3 }}>{f.title}</Typography>
                        {desc && <Typography sx={{ mt: 0.7, fontSize: '0.92rem', color: muted, fontFamily: font, lineHeight: 1.6 }}>{desc}</Typography>}
                        {isBento && i === 0 && span > 1 && weekChart}
                        {isBento && i === features.length - 1 && i >= 3 && span === cols && cols > 1 && sparkline}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            </Box>
          </Box>
        )}

        {showWho && (
          <Box {...section('who')} sx={{ ...sectionSx, py: phone ? 5 : 8 }}>
            <Glow c={style.glows[2]} size={400} pos={{ top: 20, right: -160 }} />
            <Box sx={wrap}>
              <Box sx={{ textAlign: 'center', maxWidth: 720, mx: 'auto', mb: phone ? 3 : 5 }}>
                <Typography sx={eyebrow}>Who it&apos;s for</Typography>
                <Typography id="pw-who-h" component="h2" sx={{ ...h2, mt: 1 }}>{hiwT.whoHeading || `Who ${appName} is for`}</Typography>
                {hiwT.whoSubtitle && <Typography sx={{ mt: 1.5, fontSize: '1rem', color: muted, fontFamily: font, lineHeight: 1.6 }}>{hiwT.whoSubtitle}</Typography>}
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(cols, whoCards.length === 4 ? 2 : whoCards.length)}, minmax(0, 1fr))`, gap: 2,
                         maxWidth: whoCards.length === 2 || whoCards.length === 4 ? 920 : 'none', mx: 'auto' }}>
                {whoCards.map((r, i) => {
                  const tint = tints[i % tints.length];
                  return (
                    <Box key={r.title} sx={{ ...glass, ...lift, position: 'relative', overflow: 'hidden', borderRadius: '24px', p: phone ? 2.4 : 3, minWidth: 0 }}>
                      <Box aria-hidden sx={{ position: 'absolute', top: -60, right: -60, width: 180, height: 180, borderRadius: '50%', background: `radial-gradient(circle, ${tint}26, transparent 70%)`, pointerEvents: 'none' }} />
                      <Box sx={{ position: 'relative' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.6 }}>
                          <IconTile d={pwRoleIcon(r.title, r.side)} c={tint} />
                          <Box sx={{ minWidth: 0 }}>
                            <Typography component="h3" sx={{ fontSize: '1.15rem', fontWeight: 800, color: ink, fontFamily: font, lineHeight: 1.25 }}>{r.title}</Typography>
                            <Typography sx={{ mt: 0.3, fontSize: '0.74rem', fontWeight: 700, color: muted, fontFamily: font }}>{r.side === 'self' ? 'Personal account' : 'Care team account'}</Typography>
                          </Box>
                        </Box>
                        {r.desc && <Typography sx={{ mt: 1.8, fontSize: '0.95rem', color: muted, fontFamily: font, lineHeight: 1.65 }}>{r.desc}</Typography>}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            </Box>
          </Box>
        )}

        {showInside && (
          <Box {...section('inside')} sx={{ ...sectionSx, py: phone ? 5 : 8 }}>
            <Glow c={style.glows[0]} size={420} pos={{ bottom: -100, left: -160 }} />
            <Box sx={wrap}>
              <Box sx={{ textAlign: 'center', maxWidth: 720, mx: 'auto', mb: phone ? 3 : 5 }}>
                <Typography sx={eyebrow}>Inside the app</Typography>
                <Typography id="pw-inside-h" component="h2" sx={{ ...h2, mt: 1 }}>{featT.insideHeading || 'What each role finds after signing in'}</Typography>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(cols, insideRoles.length === 4 ? 2 : insideRoles.length)}, minmax(0, 1fr))`, gap: 2,
                         maxWidth: insideRoles.length === 2 || insideRoles.length === 4 ? 920 : 'none', mx: 'auto' }}>
                {insideRoles.map(r => (
                  <Box key={r.role} sx={{ ...glassStrong, borderRadius: '28px', p: phone ? 2 : 2.5, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, pb: 1.6, mb: 0.4, borderBottom: '1px solid rgba(15,23,42,.06)' }}>
                      <Box aria-hidden sx={{ width: 40, height: 40, borderRadius: '12px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                             background: `linear-gradient(135deg, ${accent}, ${accent2})`, boxShadow: `0 8px 20px ${accent}40` }}>
                        <Icon d={pwRoleIcon(r.role)} c="#fff" s={20} />
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: muted, fontFamily: font }}>Signed in as</Typography>
                        <Typography component="h3" noWrap sx={{ fontSize: '1.05rem', fontWeight: 800, color: ink, fontFamily: font }}>{r.role}</Typography>
                      </Box>
                    </Box>
                    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                      {r.items.map(item => (
                        <Box component="li" key={item} sx={{ display: 'flex', alignItems: 'center', gap: 1.2, py: 1 }}>
                          <Box aria-hidden sx={{ width: 28, height: 28, borderRadius: '9px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: `${accent}14` }}>
                            <Icon d={pwIconFor(item, PW_CHECK)} c={accent} s={16} />
                          </Box>
                          <Typography sx={{ fontSize: '0.92rem', fontWeight: 600, color: ink, fontFamily: font, lineHeight: 1.4, minWidth: 0 }}>{item}</Typography>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
        )}

        {show['how-it-works'] && steps.length > 0 && (
          <Box {...section('how')} sx={{ ...sectionSx, py: phone ? 5 : 8 }}>
            <Glow c={style.glows[0]} size={420} pos={{ top: 0, right: -160 }} />
            <Box sx={wrap}>
              <Box sx={{ textAlign: 'center', mb: phone ? 3 : 5 }}>
                <Typography sx={eyebrow}>How it works</Typography>
                <Typography id="pw-how-h" component="h2" sx={{ ...h2, mt: 1 }}>{stepsHeading}</Typography>
                {!genericSteps && hiwT.subtitle && <Typography sx={{ mt: 1.5, fontSize: '1rem', color: muted, fontFamily: font }}>{hiwT.subtitle}</Typography>}
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: phone ? 'minmax(0, 1fr)' : `repeat(${steps.length}, minmax(0, 1fr))`, gap: 2 }}>
                {steps.map((s, i) => (
                  <Box key={s.title} sx={{ ...glass, ...lift, position: 'relative', borderRadius: '24px', p: 3 }}>
                    {!phone && i < steps.length - 1 && (
                      <Box aria-hidden sx={{ position: 'absolute', top: 48, left: 88, right: -16, borderTop: `2px dashed ${accent}40`, zIndex: 0 }} />
                    )}
                    <Box sx={{ position: 'relative', zIndex: 1, width: 48, height: 48, borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: '1.1rem', fontFamily: font,
                               background: `linear-gradient(135deg, ${accent}, ${accent2})`, boxShadow: `0 10px 24px ${accent}4D` }}>{i + 1}</Box>
                    <Typography component="h3" sx={{ mt: 2, fontSize: '1.1rem', fontWeight: 700, color: ink, fontFamily: font }}>{s.title}</Typography>
                    {s.description && <Typography sx={{ mt: 0.6, fontSize: '0.92rem', color: muted, fontFamily: font, lineHeight: 1.6 }}>{s.description}</Typography>}
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
        )}

        <Box {...section('privacy')} sx={{ ...sectionSx, py: phone ? 5 : 8 }}>
          <Glow c={style.glows[2]} size={420} pos={{ top: -40, left: -160 }} />
          <Box sx={{ ...wrap, display: 'grid', gridTemplateColumns: twoCol ? 'minmax(0, 0.9fr) minmax(0, 1.1fr)' : 'minmax(0, 1fr)', gap: 4, alignItems: 'center' }}>
            <Box sx={{ textAlign: twoCol ? 'left' : 'center' }}>
              <Typography sx={eyebrow}>Privacy &amp; security</Typography>
              <Typography id="pw-privacy-h" component="h2" sx={{ ...h2, mt: 1 }}>{footT.privacyHeading || 'Your health data stays yours'}</Typography>
              <Typography sx={{ mt: 2, fontSize: '1rem', color: muted, fontFamily: font, lineHeight: 1.65, maxWidth: 520, mx: twoCol ? 0 : 'auto' }}>
                {badges.length
                  ? `Built to support ${badges.length > 1 ? `${badges.slice(0, -1).join(', ')} and ${badges[badges.length - 1]}` : badges[0]} controls, so people and their care team know where their data goes.`
                  : 'Built so people and their care team know where their data goes.'}
              </Typography>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: phone ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              {privacyCards.map(([t, d]) => (
                <Box key={t} sx={{ ...glass, borderRadius: '24px', p: 2.4, display: 'flex', gap: 1.6, alignItems: 'flex-start' }}>
                  <IconTile d={PW_ICONS.shield} c="#047857" s={42} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography component="h3" sx={{ fontSize: '1rem', fontWeight: 700, color: ink, fontFamily: font }}>{t}</Typography>
                    <Typography sx={{ mt: 0.4, fontSize: '0.88rem', color: muted, fontFamily: font, lineHeight: 1.55 }}>{d}</Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
          {standardLines.length > 0 && (
            <Box sx={{ ...wrap, mt: phone ? 3 : 4 }}>
              <Typography sx={{ fontSize: '0.82rem', fontWeight: 800, color: ink, fontFamily: font, mb: 1.5, textAlign: twoCol ? 'left' : 'center' }}>Built with these standards</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(cols, standardLines.length)}, minmax(0, 1fr))`, gap: 2 }}>
                {standardLines.map(([b, line]) => (
                  <Box key={b} sx={{ ...glass, borderRadius: '20px', p: 2.2, display: 'flex', gap: 1.4, alignItems: 'flex-start', minWidth: 0 }}>
                    <Box aria-hidden sx={{ width: 32, height: 32, borderRadius: '10px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0478571A' }}>
                      <Icon d={PW_CHECK} c="#047857" s={16} />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography component="h3" sx={{ fontSize: '0.95rem', fontWeight: 800, color: ink, fontFamily: font }}>{b}</Typography>
                      <Typography sx={{ mt: 0.3, fontSize: '0.86rem', color: muted, fontFamily: font, lineHeight: 1.55 }}>{line}</Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
            </Box>
          )}
        </Box>

        <Box {...section('faq')} sx={{ ...sectionSx, py: phone ? 5 : 8 }}>
          <Box sx={{ ...wrap, maxWidth: 820 }}>
            <Box sx={{ textAlign: 'center', mb: 4 }}>
              <Typography sx={eyebrow}>FAQ</Typography>
              <Typography id="pw-faq-h" component="h2" sx={{ ...h2, mt: 1 }}>Questions, answered</Typography>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {faqs.map(([q, a], i) => {
                const open = faqOpen === i;
                return (
                  <Box key={q} sx={{ ...glass, borderRadius: '20px', overflow: 'hidden' }}>
                    <Box component="button" type="button" id={`pw-faq-q${look}-${i}`} aria-expanded={open} aria-controls={`pw-faq-a${look}-${i}`}
                      onClick={() => setFaqOpen(open ? -1 : i)}
                      sx={{ ...btnBase, width: '100%', justifyContent: 'space-between', textAlign: 'left', px: 2.4, py: 1.8, background: 'none', color: ink, fontSize: '1rem', fontWeight: 700 }}>
                      <span>{q}</span>
                      <Box component="span" aria-hidden sx={{ display: 'inline-flex', transition: 'transform .2s', transform: open ? 'rotate(45deg)' : 'none', '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}>
                        <Icon d={PW_ICONS.plus} c={accent} s={22} />
                      </Box>
                    </Box>
                    {open && (
                      <Box role="region" id={`pw-faq-a${look}-${i}`} aria-labelledby={`pw-faq-q${look}-${i}`} sx={{ px: 2.4, pb: 2 }}>
                        <Typography sx={{ fontSize: '0.95rem', color: muted, fontFamily: font, lineHeight: 1.65 }}>{a}</Typography>
                      </Box>
                    )}
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>

        {show['cta'] && (
          <Box {...section('start')} sx={{ ...sectionSx, py: phone ? 5 : 8 }}>
            <Glow c={PW_GLOW.indigo} size={460} pos={{ top: -40, left: '8%' }} />
            <Glow c={PW_GLOW.pink} size={420} pos={{ bottom: -80, right: '6%' }} />
            <Box sx={{ ...wrap, ...glassStrong, borderRadius: '32px', px: phone ? 2.5 : 6, py: phone ? 4 : 7, textAlign: 'center' }}>
              <Typography id="pw-start-h" component="h2" sx={h2}>{ctaT.heading || `Ready to try ${appName}?`}</Typography>
              <Typography sx={{ mt: 1.5, fontSize: '1.02rem', color: muted, fontFamily: font }}>{ctaT.subtitle || 'Create your account in a few minutes.'}</Typography>
              <Box sx={{ mt: 3, display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap', flexDirection: width < 480 ? 'column' : 'row' }}>
                <Box component="button" type="button" onClick={() => (window.location.href = '/signup')} sx={primaryBtn}>{ctaT.primaryButton || 'Get started'}</Box>
                <Box component="button" type="button" onClick={() => (window.location.href = '/login')} sx={secondaryBtn}>{navT.signInLink || 'Sign in'}</Box>
              </Box>
            </Box>
          </Box>
        )}
      </Box>

      {show['footer'] && (
        <Box component="footer" sx={{ backgroundColor: 'rgba(255,255,255,.55)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', borderTop: '1px solid rgba(15,23,42,.06)', px, pt: 5, pb: phone ? 12 : 4 }}>
          <Box sx={{ maxWidth: 1180, mx: 'auto' }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: phone ? 'minmax(0, 1fr)' : 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr)', gap: 3 }}>
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
                  <Logo />
                  <Typography sx={{ fontSize: '1rem', fontWeight: 800, color: ink, fontFamily: font }}>{appName}</Typography>
                </Box>
                {(cfgMissing || featT.subtitle) && (
                  <Typography sx={{ mt: 1.5, fontSize: '0.9rem', color: muted, fontFamily: font, lineHeight: 1.6, maxWidth: 360 }}>{cfgMissing || featT.subtitle}</Typography>
                )}
              </Box>
              <Box>
                <Typography sx={{ fontSize: '0.82rem', fontWeight: 800, color: ink, fontFamily: font, mb: 1 }}>Product</Typography>
                {links.filter(([id]) => id !== 'privacy').map(([id, label]) => (
                  <Box key={id} component="button" type="button" onClick={() => go(id)} sx={{ ...btnBase, display: 'flex', justifyContent: 'flex-start', minHeight: 36, px: 0, background: 'none', color: muted, fontSize: '0.88rem' }}>{label}</Box>
                ))}
              </Box>
              <Box>
                <Typography sx={{ fontSize: '0.82rem', fontWeight: 800, color: ink, fontFamily: font, mb: 1 }}>Company</Typography>
                {['Privacy policy', 'Terms', 'Contact'].map(l => (
                  <Typography key={l} sx={{ fontSize: '0.88rem', color: muted, fontFamily: font, py: 0.9 }}>{l}</Typography>
                ))}
                {(cfgMissing || cfgMissing) && (
                  <Typography sx={{ fontSize: '0.82rem', color: muted, fontFamily: font }}>{[cfgMissing, cfgMissing].filter(Boolean).join(' · ')}</Typography>
                )}
              </Box>
            </Box>
            <Box sx={{ mt: 4, pt: 2.5, borderTop: '1px solid rgba(15,23,42,.06)', display: 'flex', flexDirection: phone ? 'column' : 'row', justifyContent: 'space-between', alignItems: phone ? 'flex-start' : 'center', gap: 1.5 }}>
              <Typography sx={{ fontSize: '0.8rem', color: muted, fontFamily: font }}>{footT.copyright || `© 2026 ${appName}. All rights reserved.`}</Typography>
              {badges.length > 0 && (
                <Box sx={{ display: 'flex', gap: 0.8, flexWrap: 'wrap' }}>
                  {badges.map(b => (
                    <Box key={b} sx={{ ...glass, px: 1.2, py: 0.35, borderRadius: '999px', fontSize: '0.72rem', fontWeight: 600, color: ink, fontFamily: font }}>{b}</Box>
                  ))}
                </Box>
              )}
            </Box>
          </Box>
        </Box>
      )}

      {/* support button: stays at the bottom right of the page while it scrolls */}
      <Box sx={{ position: 'sticky', bottom: 16, height: 0, zIndex: 30, display: 'flex', justifyContent: 'flex-end', pr: 2, pointerEvents: 'none' }}>
        <Box component="button" type="button" aria-label="Chat with support" onClick={() => (window.location.href = '/login')}
          sx={{ ...btnBase, pointerEvents: 'auto', width: 56, height: 56, borderRadius: '50%', transform: 'translateY(-56px)', color: '#fff',
                background: `linear-gradient(135deg, ${accent}, ${accent2})`, boxShadow: `0 12px 30px ${accent}59` }}>
          <Icon d={PW_ICONS.chat} c="#fff" s={24} />
        </Box>
      </Box>
    </Box>
  );
};

/* ═══════════════════════════════════════════════════════════
   Variant 0:0 Classic (original)
   ═══════════════════════════════════════════════════════════ */
const Classic: React.FC<any> = ({ config, st, show, contextFeatures }) => {
  const theme = useAppTheme();
  const m = (typeof window !== 'undefined' && window.innerWidth < 760);
  // the premium page, in this landing's own look (see PREMIUM_LANDING)
  if (PREMIUM_LANDING || m) return <CompactLanding config={config} st={st} show={show} contextFeatures={contextFeatures} look={0} />;
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const hiwT = st['how-it-works'] || {};
  const ctaT = st['cta'] || {};
  const features = buildFeatures(theme, featT, contextFeatures);
  const steps = buildSteps(hiwT);

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }}>
      {show['navbar'] && <Navbar config={config} t={st['navbar'] || {}} />}

      {/* Hero */}
      {show['hero'] && (
        <Box sx={{ background: theme.headerGradient, py: m ? 4 : 6, px: m ? 2 : 4, textAlign: 'center', color: '#fff', position: 'relative', overflow: 'hidden' }}>
          <Box sx={{ position: 'absolute', top: -60, right: -60, width: 200, height: 200, borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.05)' }} />
          <Box sx={{ position: 'absolute', bottom: -40, left: -40, width: 150, height: 150, borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.04)' }} />
          <Box sx={{ position: 'absolute', top: '30%', right: '10%', width: 80, height: 80, borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.03)' }} />
          <PreviewBrandMark logoUrl={cfgMissing} logoMark={cfgMissing} alt={"DentalEase"} sx={{ width: 72, height: 72, borderRadius: `${theme.borderRadius}px`, backgroundColor: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 3, boxShadow: '0 4px 24px rgba(0,0,0,0.15)' }}>
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none"><path d="M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM10 4h4v2h-4V4zm6 11h-3v3h-2v-3H8v-2h3v-3h2v3h3v2z" fill="white"/></svg>
          </PreviewBrandMark>
          <Typography sx={{ fontSize: m ? '1.4rem' : '2.2rem', fontWeight: 800, fontFamily: theme.fontFamily, mb: 1.5, lineHeight: 1.2 }}>{heroT.headline || "DentalEase"}</Typography>
          <Typography sx={{ fontSize: m ? '0.82rem' : '1.05rem', opacity: 0.9, fontFamily: theme.fontFamily, mb: 1, maxWidth: 540, mx: 'auto', lineHeight: 1.6 }}>
            {cfgMissing || heroT.subtitle || ''}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap', mb: 4 }}>
            {compliance.map(c => (
              <Box key={c} sx={{ px: 1.5, py: 0.4, borderRadius: '20px', backgroundColor: 'rgba(255,255,255,0.18)', fontSize: '0.7rem', fontWeight: 600, fontFamily: theme.fontFamily }}>{complianceBadgeLabel(c)}</Box>
            ))}
          </Box>
          <Box sx={{ display: 'flex', flexDirection: m ? 'column' : 'row', gap: m ? 1.5 : 2, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: m ? 3 : 4, py: m ? 1 : 1.3, fontSize: m ? '0.82rem' : '0.92rem', fontWeight: 700, background: '#fff', color: theme.primary, boxShadow: '0 4px 16px rgba(0,0,0,0.15)', '&:hover': { opacity: 0.95, transform: 'translateY(-2px)', boxShadow: '0 6px 24px rgba(0,0,0,0.2)' }, transition: 'all 0.2s', ...(m ? { width: '100%', textAlign: 'center' } : {}) }}>
              {heroT.primaryButton || 'Get Started Free'}
            </Box>
            <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: m ? 3 : 4, py: m ? 1 : 1.3, fontSize: m ? '0.82rem' : '0.92rem', fontWeight: 600, border: '2px solid rgba(255,255,255,0.4)', color: '#fff', '&:hover': { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.6)' }, transition: 'all 0.2s', ...(m ? { width: '100%', textAlign: 'center' } : {}) }}>
              {heroT.secondaryButton || 'Request Demo'}
            </Box>
          </Box>
        </Box>
      )}



      {/* Features Grid */}
      {show['features'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, backgroundColor: theme.background }}>
          <Typography sx={{ fontSize: m ? '1.1rem' : '1.4rem', fontWeight: 800, textAlign: 'center', color: theme.text, fontFamily: theme.fontFamily, mb: 0.5 }}>{featT.heading || 'Everything You Need'}</Typography>
          <Typography sx={{ fontSize: m ? '0.75rem' : '0.85rem', textAlign: 'center', color: theme.textSecondary, fontFamily: theme.fontFamily, mb: m ? 2.5 : 4, maxWidth: 500, mx: 'auto' }}>
            {featT.subtitle || ''}
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: m ? 'repeat(2, 1fr)' : 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: m ? 1.5 : 2.5, maxWidth: 860, mx: 'auto' }}>
            {features.map((f, i) => (
              <Box key={i} sx={{ ...cardSx(theme), p: m ? 1.5 : 2.5, cursor: 'pointer', '&:hover': { transform: 'translateY(-3px)', boxShadow: `0 8px 24px ${f.color}15` }, transition: 'all 0.25s' }}>
                <Box sx={{ width: 44, height: 44, borderRadius: `${theme.borderRadius}px`, background: `${f.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 2 }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
                </Box>
                <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily, mb: 0.8 }}>{f.title}</Typography>
                <Typography sx={{ fontSize: '0.73rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.6 }}>{f.description}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* How It Works */}
      {show['how-it-works'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, backgroundColor: theme.surface, borderTop: `1px solid ${theme.border}`, borderBottom: `1px solid ${theme.border}` }}>
          <Typography sx={{ fontSize: m ? '1.1rem' : '1.3rem', fontWeight: 800, textAlign: 'center', color: theme.text, fontFamily: theme.fontFamily, mb: 0.5 }}>{hiwT.heading || 'Get Started in Minutes'}</Typography>
          <Typography sx={{ fontSize: m ? '0.75rem' : '0.82rem', textAlign: 'center', color: theme.textSecondary, fontFamily: theme.fontFamily, mb: m ? 2.5 : 4, maxWidth: 450, mx: 'auto' }}>
            {hiwT.subtitle || ''}
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: m ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: m ? 2 : 3, maxWidth: 760, mx: 'auto' }}>
            {steps.map((item, i) => (
              <Box key={i} sx={{ textAlign: 'center' }}>
                <Box sx={{ width: 52, height: 52, borderRadius: '50%', background: theme.headerGradient, display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 2, boxShadow: `0 4px 16px ${theme.primary}30` }}>
                  <Typography sx={{ fontSize: '1rem', fontWeight: 800, color: '#fff', fontFamily: theme.numberFont }}>{item.step}</Typography>
                </Box>
                <Typography sx={{ fontSize: '0.92rem', fontWeight: 700, color: theme.text, fontFamily: theme.fontFamily, mb: 0.8 }}>{item.title}</Typography>
                <Typography sx={{ fontSize: '0.73rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.6 }}>{item.description}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* Integrations.
          Guarded on the list as well as the section: with no integrations to
          name, the heading "Seamless Integrations" over an empty row is a
          worse claim than no section at all. A generated app ships an empty
          list, because it integrates with nothing. */}
      {show['how-it-works'] && INTEGRATIONS.length > 0 && (
        <Box sx={{ py: m ? 2.5 : 3.5, px: m ? 2 : 4, backgroundColor: theme.background }}>
          <Typography sx={{ fontSize: m ? '0.65rem' : '0.72rem', fontWeight: 600, textAlign: 'center', color: theme.textSecondary, fontFamily: theme.fontFamily, mb: m ? 1.5 : 2, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{hiwT.integrationsLabel || 'Seamless Integrations'}</Typography>
          <Box sx={{ display: 'flex', justifyContent: 'center', gap: m ? 1 : 2, flexWrap: 'wrap' }}>
            {INTEGRATIONS.map((name, i) => (
              <Box key={i} sx={{ px: m ? 1.5 : 2.5, py: m ? 0.6 : 1, borderRadius: `${theme.borderRadius}px`, border: `1px solid ${theme.border}`, backgroundColor: theme.surface, fontSize: m ? '0.68rem' : '0.78rem', fontWeight: 500, color: theme.text, fontFamily: theme.fontFamily }}>{name}</Box>
            ))}
          </Box>
        </Box>
      )}

      {/* CTA */}
      {show['cta'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, background: theme.headerGradient, textAlign: 'center', color: '#fff' }}>
          <Typography sx={{ fontSize: m ? '1.05rem' : '1.3rem', fontWeight: 800, fontFamily: theme.fontFamily, mb: 1 }}>{ctaT.heading || 'Ready to get started?'}</Typography>
          <Typography sx={{ fontSize: m ? '0.75rem' : '0.85rem', opacity: 0.9, fontFamily: theme.fontFamily, mb: m ? 2 : 3, maxWidth: 450, mx: 'auto' }}>
            {ctaT.subtitle || ''}
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: m ? 'column' : 'row', gap: m ? 1.5 : 2, justifyContent: 'center', alignItems: 'center' }}>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: m ? 3 : 4, py: m ? 1 : 1.2, fontSize: m ? '0.8rem' : '0.9rem', fontWeight: 700, background: '#fff', color: theme.primary, '&:hover': { opacity: 0.95, transform: 'translateY(-1px)' }, ...(m ? { width: '100%', textAlign: 'center' } : {}) }}>{ctaT.primaryButton || 'Start Free Trial'}</Box>
            <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: m ? 3 : 4, py: m ? 1 : 1.2, fontSize: m ? '0.8rem' : '0.9rem', border: '2px solid rgba(255,255,255,0.4)', color: '#fff', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' }, ...(m ? { width: '100%', textAlign: 'center' } : {}) }}>{ctaT.secondaryButton || 'Contact Sales'}</Box>
          </Box>
        </Box>
      )}

      {show['footer'] && <FooterSection config={config} t={st['footer'] || {}} />}
    </Box>
  );
};

/* ═══════════════════════════════════════════════════════════
   Variant 1:1 Split Hero
   ═══════════════════════════════════════════════════════════ */
const SplitHero: React.FC<any> = ({ config, st, show, contextFeatures }) => {
  const theme = useAppTheme();
  const m = (typeof window !== 'undefined' && window.innerWidth < 760);
  // the premium page, in this landing's own look (see PREMIUM_LANDING)
  if (PREMIUM_LANDING || m) return <CompactLanding config={config} st={st} show={show} contextFeatures={contextFeatures} look={1} />;
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const ctaT = st['cta'] || {};
  const features = buildFeatures(theme, featT, contextFeatures);

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }}>
      {show['navbar'] && <Navbar config={config} t={st['navbar'] || {}} />}

      {/* Two-column hero */}
      {show['hero'] && (
        <Box sx={{ background: theme.headerGradient, py: m ? 4 : 6, px: m ? 2 : 5, color: '#fff', display: 'flex', flexDirection: m ? 'column' : 'row', alignItems: 'center', gap: m ? 3 : 5, position: 'relative', overflow: 'hidden' }}>
          <Box sx={{ position: 'absolute', top: -80, right: -80, width: 250, height: 250, borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.04)' }} />
          <Box sx={{ flex: 1, textAlign: m ? 'center' : 'left' }}>
            <Typography sx={{ fontSize: m ? '1.3rem' : '2rem', fontWeight: 800, fontFamily: theme.fontFamily, mb: 1.5, lineHeight: 1.2 }}>
              {heroT.headline || "DentalEase"}
            </Typography>
            <Typography sx={{ fontSize: m ? '0.8rem' : '0.95rem', opacity: 0.9, fontFamily: theme.fontFamily, mb: 2, lineHeight: 1.6, maxWidth: 400 }}>
              {cfgMissing || heroT.subtitle || ''}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, mb: 3, flexWrap: 'wrap', justifyContent: m ? 'center' : 'flex-start' }}>
              {compliance.map(c => (
                <Box key={c} sx={{ px: 1.5, py: 0.4, borderRadius: '20px', backgroundColor: 'rgba(255,255,255,0.18)', fontSize: '0.7rem', fontWeight: 600, fontFamily: theme.fontFamily }}>{badgeName(c)}</Box>
              ))}
            </Box>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: m ? 'center' : 'flex-start' }}>
              <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 3, py: 1.2, background: '#fff', color: theme.primary, fontWeight: 700, '&:hover': { opacity: 0.95 } }}>{heroT.primaryButton || 'Get Started Free'}</Box>
              <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: 3, py: 1.2, border: '2px solid rgba(255,255,255,0.4)', color: '#fff', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' } }}>{heroT.secondaryButton || 'Request Demo'}</Box>
            </Box>
          </Box>
          {!m && (
            <Box sx={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5, maxWidth: 320 }}>
              {features.slice(0, 4).map((f, i) => (
                <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1, borderRadius: `${theme.borderRadius}px`, backgroundColor: 'rgba(255,255,255,0.1)' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
                  <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, fontFamily: theme.fontFamily }}>{f.title}</Typography>
                </Box>
              ))}
            </Box>
          )}
        </Box>
      )}



      {/* Horizontal feature row */}
      {show['features'] && (
        <Box sx={{ py: m ? 3 : 4, px: m ? 2 : 4, backgroundColor: theme.background }}>
          <Typography sx={{ fontSize: m ? '1rem' : '1.2rem', fontWeight: 800, textAlign: 'center', color: theme.text, fontFamily: theme.fontFamily, mb: m ? 2 : 3 }}>{featT.heading || 'Everything You Need'}</Typography>
          <Box sx={{ display: 'flex', gap: m ? 1.5 : 2, overflowX: 'auto', pb: 1 }}>
            {features.map((f, i) => (
              <Box key={i} sx={{ ...cardSx(theme), p: 2, minWidth: m ? 160 : 200, flexShrink: 0 }}>
                <Box sx={{ width: 36, height: 36, borderRadius: `${theme.borderRadius}px`, background: `${f.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1.5 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
                </Box>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily, mb: 0.5 }}>{f.title}</Typography>
                <Typography sx={{ fontSize: '0.68rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.5 }}>{f.description}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* CTA + Footer */}
      {show['cta'] && (
        <Box sx={{ py: m ? 3 : 4, px: m ? 2 : 4, background: theme.headerGradient, textAlign: 'center', color: '#fff' }}>
          <Typography sx={{ fontSize: m ? '1rem' : '1.2rem', fontWeight: 800, fontFamily: theme.fontFamily, mb: 1 }}>{ctaT.heading || 'Ready to get started?'}</Typography>
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', mt: 2 }}>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 3, py: 1, background: '#fff', color: theme.primary, fontWeight: 700 }}>{ctaT.primaryButton || 'Start Free Trial'}</Box>
          </Box>
        </Box>
      )}
      {show['footer'] && <FooterSection config={config} t={st['footer'] || {}} />}
    </Box>
  );
};

/* ═══════════════════════════════════════════════════════════
   Variant 2:2 Dark Cinematic
   ═══════════════════════════════════════════════════════════ */
const DarkCinematic: React.FC<any> = ({ config, st, show, contextFeatures }) => {
  const theme = useAppTheme();
  const m = (typeof window !== 'undefined' && window.innerWidth < 760);
  // the premium page, in this landing's own look (see PREMIUM_LANDING)
  if (PREMIUM_LANDING || m) return <CompactLanding config={config} st={st} show={show} contextFeatures={contextFeatures} look={2} />;
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const hiwT = st['how-it-works'] || {};
  const ctaT = st['cta'] || {};
  const features = buildFeatures(theme, featT, contextFeatures);
  const stats = buildStats(hiwT);

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }}>
      {show['navbar'] && <Navbar config={config} t={st['navbar'] || {}} />}

      {/* Full-bleed dark hero */}
      {show['hero'] && (
        <Box sx={{ background: theme.headerGradient, py: m ? 5 : 8, px: m ? 2 : 4, textAlign: 'center', color: '#fff', position: 'relative', overflow: 'hidden' }}>
          <Box sx={{ position: 'absolute', top: -100, left: '50%', transform: 'translateX(-50%)', width: 500, height: 500, borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.03)' }} />
          <Typography sx={{ fontSize: m ? '1.6rem' : '2.6rem', fontWeight: 900, fontFamily: theme.fontFamily, mb: 2, lineHeight: 1.15, maxWidth: 650, mx: 'auto' }}>
            {heroT.headline || "DentalEase"}
          </Typography>
          <Typography sx={{ fontSize: m ? '0.82rem' : '1rem', opacity: 0.85, fontFamily: theme.fontFamily, mb: 4, maxWidth: 500, mx: 'auto', lineHeight: 1.6 }}>
            {cfgMissing || heroT.subtitle || ''}
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: m ? 'column' : 'row', gap: 2, justifyContent: 'center', alignItems: 'center' }}>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 5, py: 1.4, fontSize: '1rem', fontWeight: 700, background: '#fff', color: theme.primary, boxShadow: '0 6px 24px rgba(0,0,0,0.2)', '&:hover': { transform: 'translateY(-2px)' }, transition: 'all 0.2s', ...(m ? { width: '100%', textAlign: 'center' } : {}) }}>
              {heroT.primaryButton || 'Get Started Free'}
            </Box>
            <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: 5, py: 1.4, fontSize: '1rem', border: '2px solid rgba(255,255,255,0.35)', color: '#fff', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' }, ...(m ? { width: '100%', textAlign: 'center' } : {}) }}>
              {heroT.secondaryButton || 'Request Demo'}
            </Box>
          </Box>
        </Box>
      )}



      {/* Stats bar */}
      {show['how-it-works'] && stats.length > 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: m ? 'repeat(2, 1fr)' : 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 0, borderBottom: `1px solid ${theme.border}` }}>
          {stats.map((s, i) => (
            <Box key={i} sx={{ py: m ? 2 : 3, textAlign: 'center', backgroundColor: theme.surface, borderRight: i < stats.length - 1 ? `1px solid ${theme.border}` : 'none' }}>
              <Typography sx={{ fontSize: m ? '1.2rem' : '1.6rem', fontWeight: 800, color: theme.primary, fontFamily: theme.numberFont }}>{s.value}</Typography>
              <Typography sx={{ fontSize: '0.68rem', color: theme.textSecondary, fontFamily: theme.fontFamily, mt: 0.3 }}>{s.label}</Typography>
            </Box>
          ))}
        </Box>
      )}

      {/* Light card section */}
      {show['features'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, backgroundColor: theme.background }}>
          <Typography sx={{ fontSize: m ? '1.1rem' : '1.4rem', fontWeight: 800, textAlign: 'center', color: theme.text, fontFamily: theme.fontFamily, mb: m ? 2.5 : 4 }}>
            {featT.heading || 'Everything You Need'}
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: m ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: m ? 1.5 : 2.5, maxWidth: 860, mx: 'auto' }}>
            {features.slice(0, 3).map((f, i) => (
              <Box key={i} sx={{ ...cardSx(theme), p: m ? 2 : 3 }}>
                <Box sx={{ width: 44, height: 44, borderRadius: `${theme.borderRadius}px`, background: `${f.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 2 }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
                </Box>
                <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily, mb: 0.8 }}>{f.title}</Typography>
                <Typography sx={{ fontSize: '0.73rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.6 }}>{f.description}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* CTA */}
      {show['cta'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, background: theme.headerGradient, textAlign: 'center', color: '#fff' }}>
          <Typography sx={{ fontSize: m ? '1rem' : '1.3rem', fontWeight: 800, fontFamily: theme.fontFamily, mb: 2 }}>{ctaT.heading || 'Ready to get started?'}</Typography>
          <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 4, py: 1.2, background: '#fff', color: theme.primary, fontWeight: 700, display: 'inline-flex' }}>
            {ctaT.primaryButton || 'Start Free Trial'}
          </Box>
        </Box>
      )}

      {show['footer'] && <FooterSection config={config} t={st['footer'] || {}} />}
    </Box>
  );
};

/* ═══════════════════════════════════════════════════════════
   Variant 3:3 Minimal
   ═══════════════════════════════════════════════════════════ */
const MinimalWelcome: React.FC<any> = ({ config, st, show, contextFeatures }) => {
  const theme = useAppTheme();
  const m = (typeof window !== 'undefined' && window.innerWidth < 760);
  // the premium page, in this landing's own look (see PREMIUM_LANDING)
  if (PREMIUM_LANDING || m) return <CompactLanding config={config} st={st} show={show} contextFeatures={contextFeatures} look={3} />;
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const hiwT = st['how-it-works'] || {};
  const ctaT = st['cta'] || {};
  const features = buildFeatures(theme, featT, contextFeatures);
  const steps = buildSteps(hiwT);

  return (
    <Box sx={{ height: '100%', overflow: 'auto', backgroundColor: theme.background }}>
      {show['navbar'] && <Navbar config={config} t={st['navbar'] || {}} />}

      {/* Oversized headline */}
      {show['hero'] && (
        <Box sx={{ py: m ? 5 : 8, px: m ? 2 : 4, textAlign: 'center' }}>
          <Typography sx={{ fontSize: m ? '1.6rem' : '2.8rem', fontWeight: 900, fontFamily: theme.fontFamily, color: theme.text, lineHeight: 1.1, mb: 2, maxWidth: 600, mx: 'auto' }}>
            {heroT.headline || "DentalEase"}
          </Typography>
          <Typography sx={{ fontSize: m ? '0.82rem' : '0.95rem', color: theme.textSecondary, fontFamily: theme.fontFamily, mb: 4, maxWidth: 450, mx: 'auto', lineHeight: 1.6 }}>
            {cfgMissing || heroT.subtitle || ''}
          </Typography>

          {/* Feature badges */}
          {show['features'] && (
            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap', mb: 4 }}>
              {features.map((f, i) => (
                <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 0.8, px: 1.5, py: 0.6, borderRadius: '999px', border: `1px solid ${theme.border}`, backgroundColor: theme.surface, fontSize: '0.72rem', fontWeight: 500, color: theme.text, fontFamily: theme.fontFamily }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
                  {f.title}
                </Box>
              ))}
            </Box>
          )}

          {/* CTAs */}
          <Box sx={{ display: 'flex', flexDirection: m ? 'column' : 'row', gap: 1.5, justifyContent: 'center', alignItems: 'center' }}>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 5, py: 1.3, fontSize: '0.95rem', fontWeight: 700, background: theme.headerGradient, color: '#fff', boxShadow: `0 4px 20px ${theme.primary}40`, '&:hover': { transform: 'translateY(-2px)' }, transition: 'all 0.2s', ...(m ? { width: '100%', textAlign: 'center' } : {}) }}>
              {heroT.primaryButton || 'Get Started Free'}
            </Box>
            <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: 4, py: 1.3, fontSize: '0.95rem', ...(m ? { width: '100%', textAlign: 'center' } : {}) }}>
              {heroT.secondaryButton || 'Request Demo'}
            </Box>
          </Box>
        </Box>
      )}



      {/* Features: the idea's own, as quiet bordered cards */}
      {show['features'] && (
        <Box sx={{ py: m ? 4 : 7, px: m ? 2 : 4, borderTop: `1px solid ${theme.border}` }}>
          <Typography sx={{ fontSize: m ? '0.68rem' : '0.74rem', fontWeight: 700, textAlign: 'center', color: theme.primary, fontFamily: theme.fontFamily, textTransform: 'uppercase', letterSpacing: '0.12em', mb: 1 }}>Features</Typography>
          <Typography sx={{ fontSize: m ? '1.2rem' : '1.7rem', fontWeight: 800, textAlign: 'center', color: theme.text, fontFamily: theme.fontFamily, mb: 1, lineHeight: 1.2 }}>{featT.heading || 'Everything You Need'}</Typography>
          {featT.subtitle && (
            <Typography sx={{ fontSize: m ? '0.78rem' : '0.88rem', textAlign: 'center', color: theme.textSecondary, fontFamily: theme.fontFamily, maxWidth: 520, mx: 'auto' }}>{featT.subtitle}</Typography>
          )}
          <Box sx={{ display: 'grid', gridTemplateColumns: m ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: m ? 1.5 : 2, maxWidth: 900, mx: 'auto', mt: m ? 3 : 4.5 }}>
            {features.map((f, i) => (
              <Box key={i} sx={{ p: m ? 2 : 2.75, borderRadius: `${theme.borderRadius}px`, border: `1px solid ${theme.border}`, backgroundColor: theme.surface, transition: 'border-color 0.2s, transform 0.2s', '&:hover': { borderColor: f.color, transform: 'translateY(-2px)' } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.25 }}>
                  <Box sx={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: `${f.color}14`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
                  </Box>
                  <Typography sx={{ fontSize: '0.92rem', fontWeight: 700, color: theme.text, fontFamily: theme.fontFamily, lineHeight: 1.3 }}>{f.title}</Typography>
                </Box>
                <Typography sx={{ fontSize: '0.76rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.65 }}>{f.description}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* How it works: numbered steps */}
      {show['how-it-works'] && (
        <Box sx={{ py: m ? 4 : 7, px: m ? 2 : 4, backgroundColor: theme.surface, borderTop: `1px solid ${theme.border}` }}>
          <Typography sx={{ fontSize: m ? '1.2rem' : '1.6rem', fontWeight: 800, textAlign: 'center', color: theme.text, fontFamily: theme.fontFamily, mb: 1 }}>{hiwT.heading || 'Get Started in Minutes'}</Typography>
          {hiwT.subtitle && (
            <Typography sx={{ fontSize: m ? '0.78rem' : '0.86rem', textAlign: 'center', color: theme.textSecondary, fontFamily: theme.fontFamily, maxWidth: 480, mx: 'auto' }}>{hiwT.subtitle}</Typography>
          )}
          <Box sx={{ display: 'grid', gridTemplateColumns: m ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: m ? 2.5 : 4, maxWidth: 820, mx: 'auto', mt: m ? 3 : 4.5 }}>
            {steps.map((item, i) => (
              <Box key={i} sx={{ textAlign: m ? 'left' : 'center', display: m ? 'flex' : 'block', gap: 2, alignItems: 'flex-start' }}>
                <Box sx={{ width: 44, height: 44, borderRadius: '50%', border: `2px solid ${theme.primary}`, color: theme.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', mx: m ? 0 : 'auto', mb: m ? 0 : 2, flexShrink: 0 }}>
                  <Typography sx={{ fontSize: '0.95rem', fontWeight: 800, fontFamily: theme.numberFont || theme.fontFamily }}>{item.step}</Typography>
                </Box>
                <Box>
                  <Typography sx={{ fontSize: '0.95rem', fontWeight: 700, color: theme.text, fontFamily: theme.fontFamily, mb: 0.6 }}>{item.title}</Typography>
                  <Typography sx={{ fontSize: '0.76rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.65 }}>{item.description}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* Integrations, only when there are some to name */}
      {show['how-it-works'] && INTEGRATIONS.length > 0 && (
        <Box sx={{ py: m ? 3 : 4, px: m ? 2 : 4, borderTop: `1px solid ${theme.border}` }}>
          <Typography sx={{ fontSize: m ? '0.66rem' : '0.72rem', fontWeight: 600, textAlign: 'center', color: theme.textSecondary, fontFamily: theme.fontFamily, mb: 2, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{hiwT.integrationsLabel || 'Seamless Integrations'}</Typography>
          <Box sx={{ display: 'flex', justifyContent: 'center', gap: m ? 1 : 1.5, flexWrap: 'wrap' }}>
            {INTEGRATIONS.map((name, i) => (
              <Box key={i} sx={{ px: m ? 1.5 : 2.25, py: m ? 0.6 : 0.9, borderRadius: '999px', border: `1px solid ${theme.border}`, fontSize: m ? '0.7rem' : '0.78rem', fontWeight: 500, color: theme.text, fontFamily: theme.fontFamily }}>{name}</Box>
            ))}
          </Box>
        </Box>
      )}

      {/* Call to action: a calm card, the button carries the colour */}
      {show['cta'] && (
        <Box sx={{ py: m ? 4 : 6, px: m ? 2 : 4, borderTop: `1px solid ${theme.border}` }}>
          <Box sx={{ maxWidth: 760, mx: 'auto', textAlign: 'center', p: m ? 3 : 5, borderRadius: `${Math.max(12, theme.borderRadius * 1.5)}px`, border: `1px solid ${theme.border}`, background: `linear-gradient(180deg, ${theme.primary}0D, ${theme.surface})` }}>
            <Typography sx={{ fontSize: m ? '1.15rem' : '1.5rem', fontWeight: 800, color: theme.text, fontFamily: theme.fontFamily, mb: 1 }}>{ctaT.heading || 'Ready to get started?'}</Typography>
            {ctaT.subtitle && (
              <Typography sx={{ fontSize: m ? '0.78rem' : '0.88rem', color: theme.textSecondary, fontFamily: theme.fontFamily, mb: 3, maxWidth: 480, mx: 'auto' }}>{ctaT.subtitle}</Typography>
            )}
            <Box sx={{ display: 'flex', flexDirection: m ? 'column' : 'row', gap: 1.5, justifyContent: 'center', alignItems: 'center', mt: ctaT.subtitle ? 0 : 2.5 }}>
              <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 4, py: 1.2, fontSize: '0.9rem', fontWeight: 700, background: theme.headerGradient, color: '#fff', boxShadow: `0 4px 16px ${theme.primary}35`, '&:hover': { transform: 'translateY(-1px)' }, transition: 'all 0.2s', ...(m ? { width: '100%', textAlign: 'center' } : {}) }}>{ctaT.primaryButton || 'Start Free Trial'}</Box>
              <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: 4, py: 1.2, fontSize: '0.9rem', ...(m ? { width: '100%', textAlign: 'center' } : {}) }}>{ctaT.secondaryButton || 'Contact Sales'}</Box>
            </Box>
          </Box>
        </Box>
      )}

      {/* Compliance strip */}
      {show['how-it-works'] && (
        <Box sx={{ py: 2.5, px: 3, textAlign: 'center', borderTop: `1px solid ${theme.border}`, borderBottom: `1px solid ${theme.border}`, backgroundColor: theme.surface }}>
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
            <Typography sx={{ fontSize: '0.68rem', fontWeight: 600, color: theme.textSecondary, fontFamily: theme.fontFamily, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{withoutComplianceClaim(heroT.complianceLabel, 'Built to support:')}</Typography>
            {compliance.map(c => (
              <Box key={c} sx={{ px: 1.5, py: 0.3, borderRadius: '12px', backgroundColor: `${theme.success}12`, fontSize: '0.65rem', fontWeight: 600, color: theme.success, fontFamily: theme.fontFamily }}>{badgeName(c)}</Box>
            ))}
          </Box>
        </Box>
      )}

      {show['footer'] && <FooterSection config={config} t={st['footer'] || {}} />}
    </Box>
  );
};

/* ═══════════════════════════════════════════════════════════
   Variant 4:4 Cards First
   ═══════════════════════════════════════════════════════════ */
const CardsFirst: React.FC<any> = ({ config, st, show, contextFeatures }) => {
  const theme = useAppTheme();
  const m = (typeof window !== 'undefined' && window.innerWidth < 760);
  // the premium page, in this landing's own look (see PREMIUM_LANDING)
  if (PREMIUM_LANDING || m) return <CompactLanding config={config} st={st} show={show} contextFeatures={contextFeatures} look={4} />;
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const hiwT = st['how-it-works'] || {};
  const ctaT = st['cta'] || {};
  const features = buildFeatures(theme, featT, contextFeatures);
  const testimonials = buildTestimonials(hiwT);

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }}>
      {show['navbar'] && <Navbar config={config} t={st['navbar'] || {}} />}

      {/* Compact hero */}
      {show['hero'] && (
        <Box sx={{ background: theme.headerGradient, py: m ? 3 : 4, px: m ? 2 : 4, textAlign: 'center', color: '#fff' }}>
          <Typography sx={{ fontSize: m ? '1.2rem' : '1.8rem', fontWeight: 800, fontFamily: theme.fontFamily, mb: 1, lineHeight: 1.2 }}>
            {heroT.headline || "DentalEase"}
          </Typography>
          <Typography sx={{ fontSize: m ? '0.8rem' : '0.9rem', opacity: 0.9, fontFamily: theme.fontFamily, mb: 2.5, maxWidth: 480, mx: 'auto' }}>
            {cfgMissing || heroT.subtitle || ''}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 3, py: 1, background: '#fff', color: theme.primary, fontWeight: 700 }}>{heroT.primaryButton || 'Get Started Free'}</Box>
            <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: 3, py: 1, border: '2px solid rgba(255,255,255,0.4)', color: '#fff' }}>{heroT.secondaryButton || 'Request Demo'}</Box>
          </Box>
        </Box>
      )}



      {/* Large feature cards (2-col) */}
      {show['features'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, backgroundColor: theme.background }}>
          <Typography sx={{ fontSize: m ? '1.1rem' : '1.4rem', fontWeight: 800, textAlign: 'center', color: theme.text, fontFamily: theme.fontFamily, mb: m ? 2.5 : 4 }}>
            {featT.heading || 'Everything You Need'}
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: m ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: m ? 2 : 3, maxWidth: 780, mx: 'auto' }}>
            {features.map((f, i) => (
              <Box key={i} sx={{ ...cardSx(theme), p: m ? 2 : 3, display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <Box sx={{ width: 50, height: 50, borderRadius: `${theme.borderRadius}px`, background: `${f.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
                </Box>
                <Box>
                  <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily, mb: 0.5 }}>{f.title}</Typography>
                  <Typography sx={{ fontSize: '0.73rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.6 }}>{f.description}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* Testimonials strip */}
      {show['how-it-works'] && testimonials.length > 0 && (
        <Box sx={{ py: m ? 3 : 4, px: m ? 2 : 4, backgroundColor: theme.surface, borderTop: `1px solid ${theme.border}` }}>
          <Typography sx={{ fontSize: m ? '0.65rem' : '0.72rem', fontWeight: 600, textAlign: 'center', color: theme.textSecondary, fontFamily: theme.fontFamily, mb: m ? 2 : 3, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{hiwT.testimonialsLabel || 'What Our Users Say'}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: m ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: m ? 1.5 : 2.5, maxWidth: 780, mx: 'auto' }}>
            {testimonials.map((item, i) => (
              <Box key={i} sx={{ ...cardSx(theme), p: 2 }}>
                <Typography sx={{ fontSize: '0.75rem', color: theme.text, fontFamily: theme.fontFamily, mb: 1.5, lineHeight: 1.6, fontStyle: 'italic' }}>
                  &ldquo;{item.quote}&rdquo;
                </Typography>
                <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily }}>{item.name}</Typography>
                <Typography sx={{ fontSize: '0.65rem', color: theme.textSecondary, fontFamily: theme.fontFamily }}>{item.role}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* CTA */}
      {show['cta'] && (
        <Box sx={{ py: m ? 3 : 4, px: m ? 2 : 4, background: theme.headerGradient, textAlign: 'center', color: '#fff' }}>
          <Typography sx={{ fontSize: m ? '1rem' : '1.2rem', fontWeight: 800, fontFamily: theme.fontFamily, mb: 2 }}>{ctaT.heading || 'Ready to get started?'}</Typography>
          <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 4, py: 1.2, background: '#fff', color: theme.primary, fontWeight: 700, display: 'inline-flex' }}>
            {ctaT.primaryButton || 'Start Free Trial'}
          </Box>
        </Box>
      )}

      {show['footer'] && <FooterSection config={config} t={st['footer'] || {}} />}
    </Box>
  );
};

/* ═══════════════════════════════════════════════════════════
   Variant 5:5 Bento Grid
   ═══════════════════════════════════════════════════════════ */
const BentoGrid: React.FC<any> = ({ config, st, show, contextFeatures }) => {
  const theme = useAppTheme();
  const m = (typeof window !== 'undefined' && window.innerWidth < 760);
  // the premium page, in this landing's own look (see PREMIUM_LANDING)
  if (PREMIUM_LANDING || m) return <CompactLanding config={config} st={st} show={show} contextFeatures={contextFeatures} look={5} />;
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const hiwT = st['how-it-works'] || {};
  const ctaT = st['cta'] || {};
  const features = buildFeatures(theme, featT, contextFeatures);
  const stats = buildStats(hiwT);

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }}>
      {show['navbar'] && <Navbar config={config} t={st['navbar'] || {}} />}

      {/* Bento hero: large card left + small cards right */}
      {show['hero'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, backgroundColor: theme.background }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: m ? '1fr' : '1.4fr 1fr', gap: m ? 2 : 2.5, maxWidth: 900, mx: 'auto' }}>
            {/* Main hero card */}
            <Box sx={{ ...cardSx(theme), p: m ? 2.5 : 4, background: theme.headerGradient, color: '#fff', borderRadius: `${theme.borderRadius + 4}px`, display: 'flex', flexDirection: 'column', justifyContent: 'center', position: 'relative', overflow: 'hidden', gridRow: m ? 'auto' : 'span 2' }}>
              <Box sx={{ position: 'absolute', top: -50, right: -50, width: 180, height: 180, borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.05)' }} />
              <Box sx={{ display: 'flex', gap: 0.8, mb: 2, flexWrap: 'wrap' }}>
                {compliance.map(c => (
                  <Box key={c} sx={{ px: 1.2, py: 0.3, borderRadius: '16px', backgroundColor: 'rgba(255,255,255,0.18)', fontSize: '0.62rem', fontWeight: 600, fontFamily: theme.fontFamily }}>{badgeName(c)}</Box>
                ))}
              </Box>
              <Typography sx={{ fontSize: m ? '1.3rem' : '2rem', fontWeight: 900, fontFamily: theme.fontFamily, mb: 1.5, lineHeight: 1.15 }}>
                {heroT.headline || "DentalEase"}
              </Typography>
              <Typography sx={{ fontSize: m ? '0.78rem' : '0.9rem', opacity: 0.88, fontFamily: theme.fontFamily, mb: 3, lineHeight: 1.6, maxWidth: 400 }}>
                {cfgMissing || heroT.subtitle || ''}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 3, py: 1.1, background: '#fff', color: theme.primary, fontWeight: 700, '&:hover': { opacity: 0.95 } }}>{heroT.primaryButton || 'Get Started Free'}</Box>
                <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: 3, py: 1.1, border: '2px solid rgba(255,255,255,0.35)', color: '#fff', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' } }}>{heroT.secondaryButton || 'Request Demo'}</Box>
              </Box>
            </Box>
            {/* Small feature cards */}
            {show['features'] && features.slice(0, 4).map((f, i) => (
              <Box key={i} sx={{ ...cardSx(theme), p: m ? 1.5 : 2, display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                <Box sx={{ width: 38, height: 38, borderRadius: `${theme.borderRadius}px`, background: `${f.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily, mb: 0.3 }}>{f.title}</Typography>
                  <Typography sx={{ fontSize: '0.65rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.5 }}>{f.description}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}



      {/* Stats row */}
      {show['how-it-works'] && (
        <Box sx={{ py: m ? 2.5 : 4, px: m ? 2 : 4, backgroundColor: theme.surface, borderTop: `1px solid ${theme.border}`, borderBottom: `1px solid ${theme.border}` }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: m ? 'repeat(2, 1fr)' : 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: m ? 1.5 : 3, maxWidth: 800, mx: 'auto' }}>
            {stats.map((s, i) => (
              <Box key={i} sx={{ textAlign: 'center' }}>
                <Typography sx={{ fontSize: m ? '1.3rem' : '1.8rem', fontWeight: 900, color: theme.primary, fontFamily: theme.numberFont, lineHeight: 1 }}>{s.value}</Typography>
                <Typography sx={{ fontSize: '0.68rem', color: theme.textSecondary, fontFamily: theme.fontFamily, mt: 0.5 }}>{s.label}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* CTA */}
      {show['cta'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, background: theme.headerGradient, textAlign: 'center', color: '#fff' }}>
          <Typography sx={{ fontSize: m ? '1rem' : '1.3rem', fontWeight: 800, fontFamily: theme.fontFamily, mb: 1 }}>{ctaT.heading || 'Ready to get started?'}</Typography>
          <Typography sx={{ fontSize: m ? '0.72rem' : '0.82rem', opacity: 0.9, fontFamily: theme.fontFamily, mb: m ? 2 : 3, maxWidth: 440, mx: 'auto' }}>{ctaT.subtitle || ''}</Typography>
          <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 4, py: 1.2, background: '#fff', color: theme.primary, fontWeight: 700, display: 'inline-flex' }}>
            {ctaT.primaryButton || 'Start Free Trial'}
          </Box>
        </Box>
      )}

      {show['footer'] && <FooterSection config={config} t={st['footer'] || {}} />}
    </Box>
  );
};

/* ═══════════════════════════════════════════════════════════
   Variant 6:6 Video Hero
   ═══════════════════════════════════════════════════════════ */
const VideoHero: React.FC<any> = ({ config, st, show, contextFeatures }) => {
  const theme = useAppTheme();
  const m = (typeof window !== 'undefined' && window.innerWidth < 760);
  // the premium page, in this landing's own look (see PREMIUM_LANDING)
  if (PREMIUM_LANDING || m) return <CompactLanding config={config} st={st} show={show} contextFeatures={contextFeatures} look={6} />;
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const hiwT = st['how-it-works'] || {};
  const ctaT = st['cta'] || {};
  const features = buildFeatures(theme, featT, contextFeatures);
  const steps = buildSteps(hiwT);

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }}>
      {show['navbar'] && <Navbar config={config} t={st['navbar'] || {}} />}

      {/* Full-width dark hero with play button */}
      {show['hero'] && (
        <Box sx={{ background: theme.headerGradient, py: m ? 5 : 8, px: m ? 2 : 4, textAlign: 'center', color: '#fff', position: 'relative', overflow: 'hidden' }}>
          <Box sx={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 40%, rgba(255,255,255,0.06) 0%, transparent 60%)' }} />
          <Typography sx={{ fontSize: m ? '1.5rem' : '2.4rem', fontWeight: 900, fontFamily: theme.fontFamily, mb: 1.5, lineHeight: 1.12, maxWidth: 600, mx: 'auto' }}>
            {heroT.headline || "DentalEase"}
          </Typography>
          <Typography sx={{ fontSize: m ? '0.8rem' : '0.95rem', opacity: 0.85, fontFamily: theme.fontFamily, mb: 4, maxWidth: 480, mx: 'auto', lineHeight: 1.6 }}>
            {cfgMissing || heroT.subtitle || ''}
          </Typography>
          {/* Play button */}
          <Box sx={{ width: 72, height: 72, borderRadius: '50%', border: '3px solid rgba(255,255,255,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 3, cursor: 'pointer', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)', borderColor: '#fff' }, transition: 'all 0.2s' }}>
            <Box sx={{ width: 0, height: 0, borderTop: '14px solid transparent', borderBottom: '14px solid transparent', borderLeft: '22px solid #fff', ml: '4px' }} />
          </Box>
          <Typography sx={{ fontSize: '0.72rem', opacity: 0.6, fontFamily: theme.fontFamily, mb: 3 }}>Watch 2-minute demo</Typography>
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 4, py: 1.2, background: '#fff', color: theme.primary, fontWeight: 700, '&:hover': { opacity: 0.95 } }}>{heroT.primaryButton || 'Get Started Free'}</Box>
            <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: 4, py: 1.2, border: '2px solid rgba(255,255,255,0.35)', color: '#fff', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' } }}>{heroT.secondaryButton || 'Request Demo'}</Box>
          </Box>
        </Box>
      )}

      {/* Feature icon strip */}
      {show['features'] && (
        <Box sx={{ py: m ? 2 : 3, px: m ? 2 : 4, backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}` }}>
          <Box sx={{ display: 'flex', justifyContent: 'center', gap: m ? 2 : 4, flexWrap: 'wrap', maxWidth: 860, mx: 'auto' }}>
            {features.map((f, i) => (
              <Box key={i} sx={{ textAlign: 'center', minWidth: m ? 60 : 80 }}>
                <Box sx={{ width: 44, height: 44, borderRadius: '50%', background: `${f.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 0.8 }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
                </Box>
                <Typography sx={{ fontSize: '0.65rem', fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily }}>{f.title}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}



      {/* Numbered "why us" section */}
      {show['how-it-works'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, backgroundColor: theme.background }}>
          <Typography sx={{ fontSize: m ? '1.1rem' : '1.3rem', fontWeight: 800, textAlign: 'center', color: theme.text, fontFamily: theme.fontFamily, mb: m ? 2.5 : 4 }}>{hiwT.heading || 'Get Started in Minutes'}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: m ? '1fr' : '1fr 1fr', gap: m ? 2 : 3, maxWidth: 700, mx: 'auto' }}>
            {steps.map((item, i) => (
              <Box key={i} sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <Box sx={{ width: 44, height: 44, borderRadius: '50%', background: theme.headerGradient, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Typography sx={{ fontSize: '0.9rem', fontWeight: 800, color: '#fff', fontFamily: theme.numberFont }}>{item.step}</Typography>
                </Box>
                <Box>
                  <Typography sx={{ fontSize: '0.88rem', fontWeight: 700, color: theme.text, fontFamily: theme.fontFamily, mb: 0.5 }}>{item.title}</Typography>
                  <Typography sx={{ fontSize: '0.73rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.6 }}>{item.description}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* CTA */}
      {show['cta'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, background: theme.headerGradient, textAlign: 'center', color: '#fff' }}>
          <Typography sx={{ fontSize: m ? '1rem' : '1.3rem', fontWeight: 800, fontFamily: theme.fontFamily, mb: 2 }}>{ctaT.heading || 'Ready to get started?'}</Typography>
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center' }}>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 4, py: 1.2, background: '#fff', color: theme.primary, fontWeight: 700 }}>{ctaT.primaryButton || 'Start Free Trial'}</Box>
          </Box>
        </Box>
      )}

      {show['footer'] && <FooterSection config={config} t={st['footer'] || {}} />}
    </Box>
  );
};

/* ═══════════════════════════════════════════════════════════
   Variant 7:7 Sidebar Landing
   ═══════════════════════════════════════════════════════════ */
const SidebarLanding: React.FC<any> = ({ config, st, show, contextFeatures }) => {
  const theme = useAppTheme();
  const m = (typeof window !== 'undefined' && window.innerWidth < 760);
  // the premium page, in this landing's own look (see PREMIUM_LANDING)
  if (PREMIUM_LANDING || m) return <CompactLanding config={config} st={st} show={show} contextFeatures={contextFeatures} look={7} />;
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const hiwT = st['how-it-works'] || {};
  const ctaT = st['cta'] || {};
  const features = buildFeatures(theme, featT, contextFeatures);
  const stats = buildStats(hiwT);

  // Mobile: fallback to stacked layout
  if (m) {
    return (
      <Box sx={{ height: '100%', overflow: 'auto' }}>
        {show['navbar'] && <Navbar config={config} t={st['navbar'] || {}} />}
        {show['hero'] && (
          <Box sx={{ background: theme.headerGradient, py: 4, px: 2, textAlign: 'center', color: '#fff' }}>
            <Typography sx={{ fontSize: '1.3rem', fontWeight: 900, fontFamily: theme.fontFamily, mb: 1, lineHeight: 1.15 }}>{heroT.headline || "DentalEase"}</Typography>
            <Typography sx={{ fontSize: '0.78rem', opacity: 0.9, fontFamily: theme.fontFamily, mb: 2 }}>{cfgMissing || heroT.subtitle || ''}</Typography>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 3, py: 1, background: '#fff', color: theme.primary, fontWeight: 700, width: '100%', textAlign: 'center' }}>{heroT.primaryButton || 'Get Started Free'}</Box>
          </Box>
        )}
  
        {show['features'] && features.slice(0, 4).map((f, i) => (
          <Box key={i} sx={{ display: 'flex', gap: 1.5, p: 2, borderBottom: `1px solid ${theme.border}`, backgroundColor: theme.background }}>
            <Box sx={{ width: 36, height: 36, borderRadius: `${theme.borderRadius}px`, background: `${f.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
            </Box>
            <Box>
              <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily }}>{f.title}</Typography>
              <Typography sx={{ fontSize: '0.68rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.5 }}>{f.description}</Typography>
            </Box>
          </Box>
        ))}
        {show['footer'] && <FooterSection config={config} t={st['footer'] || {}} />}
      </Box>
    );
  }

  return (
    <Box sx={{ height: '100%', display: 'flex' }}>
      {/* Sticky left panel */}
      <Box sx={{ width: 260, flexShrink: 0, background: theme.headerGradient, color: '#fff', display: 'flex', flexDirection: 'column', p: 3, position: 'sticky', top: 0, height: '100%' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 4 }}>
          <PreviewBrandMark logoUrl={cfgMissing} logoMark={cfgMissing} alt={"DentalEase"} sx={{ width: 30, height: 30, borderRadius: `${theme.borderRadius / 2}px`, backgroundColor: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="#fff"><path d="M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM10 4h4v2h-4V4zm6 11h-3v3h-2v-3H8v-2h3v-3h2v3h3v2z" /></svg>
          </PreviewBrandMark>
          <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, fontFamily: theme.fontFamily }}>{"DentalEase"}</Typography>
        </Box>

        <Typography sx={{ fontSize: '1.4rem', fontWeight: 900, fontFamily: theme.fontFamily, mb: 1.5, lineHeight: 1.15, flex: 0 }}>
          {heroT.headline || "DentalEase"}
        </Typography>
        <Typography sx={{ fontSize: '0.78rem', opacity: 0.85, fontFamily: theme.fontFamily, mb: 3, lineHeight: 1.6 }}>
          {cfgMissing || heroT.subtitle || ''}
        </Typography>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 3 }}>
          <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 2.5, py: 1, background: '#fff', color: theme.primary, fontWeight: 700, textAlign: 'center', '&:hover': { opacity: 0.95 } }}>{heroT.primaryButton || 'Get Started Free'}</Box>
          <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: 2.5, py: 1, border: '2px solid rgba(255,255,255,0.35)', color: '#fff', textAlign: 'center', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' } }}>{heroT.secondaryButton || 'Request Demo'}</Box>
        </Box>

        <Box sx={{ mt: 'auto', display: 'flex', gap: 0.8, flexWrap: 'wrap' }}>
          {compliance.map(c => (
            <Box key={c} sx={{ px: 1, py: 0.3, borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.15)', fontSize: '0.6rem', fontWeight: 600, fontFamily: theme.fontFamily }}>{badgeName(c)}</Box>
          ))}
        </Box>
      </Box>

      {/* Right scrollable content */}
      <Box sx={{ flex: 1, overflow: 'auto', backgroundColor: theme.background }}>
        {/* Feature list */}
        {show['features'] && (
          <Box sx={{ py: 4, px: 4 }}>
            <Typography sx={{ fontSize: '1.2rem', fontWeight: 800, color: theme.text, fontFamily: theme.fontFamily, mb: 3 }}>{featT.heading || 'Everything You Need'}</Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              {features.map((f, i) => (
                <Box key={i} sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                  <Box sx={{ width: 44, height: 44, borderRadius: `${theme.borderRadius}px`, background: `${f.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
                  </Box>
                  <Box>
                    <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily, mb: 0.5 }}>{f.title}</Typography>
                    <Typography sx={{ fontSize: '0.73rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.6 }}>{f.description}</Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        )}

        {/* Stats */}
        {show['how-it-works'] && (
          <Box sx={{ py: 3, px: 4, backgroundColor: theme.surface, borderTop: `1px solid ${theme.border}` }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 2 }}>
              {stats.map((s, i) => (
                <Box key={i} sx={{ textAlign: 'center' }}>
                  <Typography sx={{ fontSize: '1.4rem', fontWeight: 900, color: theme.primary, fontFamily: theme.numberFont }}>{s.value}</Typography>
                  <Typography sx={{ fontSize: '0.65rem', color: theme.textSecondary, fontFamily: theme.fontFamily }}>{s.label}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        )}

        {/* Inline CTA */}
        {show['cta'] && (
          <Box sx={{ py: 4, px: 4, background: theme.headerGradient, textAlign: 'center', color: '#fff' }}>
            <Typography sx={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: theme.fontFamily, mb: 2 }}>{ctaT.heading || 'Ready to get started?'}</Typography>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 4, py: 1.2, background: '#fff', color: theme.primary, fontWeight: 700, display: 'inline-flex' }}>{ctaT.primaryButton || 'Start Free Trial'}</Box>
          </Box>
        )}

        {show['footer'] && <FooterSection config={config} t={st['footer'] || {}} />}
      </Box>
    </Box>
  );
};

/* ═══════════════════════════════════════════════════════════
   Variant 8:8 Timeline
   ═══════════════════════════════════════════════════════════ */
const TimelineWelcome: React.FC<any> = ({ config, st, show, contextFeatures }) => {
  const theme = useAppTheme();
  const m = (typeof window !== 'undefined' && window.innerWidth < 760);
  // the premium page, in this landing's own look (see PREMIUM_LANDING)
  if (PREMIUM_LANDING || m) return <CompactLanding config={config} st={st} show={show} contextFeatures={contextFeatures} look={8} />;
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const ctaT = st['cta'] || {};
  const features = buildFeatures(theme, featT, contextFeatures);

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }}>
      {show['navbar'] && <Navbar config={config} t={st['navbar'] || {}} />}

      {/* Compact hero */}
      {show['hero'] && (
        <Box sx={{ background: theme.headerGradient, py: m ? 4 : 5, px: m ? 2 : 4, textAlign: 'center', color: '#fff' }}>
          <Typography sx={{ fontSize: m ? '1.3rem' : '2rem', fontWeight: 900, fontFamily: theme.fontFamily, mb: 1, lineHeight: 1.15 }}>
            {heroT.headline || "DentalEase"}
          </Typography>
          <Typography sx={{ fontSize: m ? '0.78rem' : '0.92rem', opacity: 0.88, fontFamily: theme.fontFamily, mb: 3, maxWidth: 500, mx: 'auto', lineHeight: 1.6 }}>
            {cfgMissing || heroT.subtitle || ''}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 4, py: 1.2, background: '#fff', color: theme.primary, fontWeight: 700, '&:hover': { opacity: 0.95 } }}>{heroT.primaryButton || 'Get Started Free'}</Box>
            <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: 4, py: 1.2, border: '2px solid rgba(255,255,255,0.35)', color: '#fff', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' } }}>{heroT.secondaryButton || 'Request Demo'}</Box>
          </Box>
        </Box>
      )}



      {/* Features as alternating timeline */}
      {show['features'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, backgroundColor: theme.background }}>
          <Typography sx={{ fontSize: m ? '1.1rem' : '1.3rem', fontWeight: 800, textAlign: 'center', color: theme.text, fontFamily: theme.fontFamily, mb: m ? 2.5 : 4 }}>{featT.heading || 'Everything You Need'}</Typography>

          {/* Timeline center line */}
          <Box sx={{ position: 'relative', maxWidth: 700, mx: 'auto' }}>
            {!m && <Box sx={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 2, backgroundColor: theme.border, transform: 'translateX(-50%)' }} />}

            {features.map((f, i) => {
              const isLeft = i % 2 === 0;
              return (
                <Box key={i} sx={{
                  display: 'flex',
                  flexDirection: m ? 'row' : (isLeft ? 'row' : 'row-reverse'),
                  alignItems: 'flex-start',
                  gap: m ? 1.5 : 0,
                  mb: m ? 2 : 3,
                  position: 'relative',
                }}>
                  {/* Card */}
                  <Box sx={{
                    flex: m ? 1 : '0 0 44%',
                    ...cardSx(theme),
                    p: m ? 1.5 : 2.5,
                    ...(m ? {} : isLeft ? { mr: '6%' } : { ml: '6%' }),
                  }}>
                    <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                      <Box sx={{ width: 38, height: 38, borderRadius: `${theme.borderRadius}px`, background: `${f.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
                      </Box>
                      <Box>
                        <Typography sx={{ fontSize: '0.85rem', fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily, mb: 0.5 }}>{f.title}</Typography>
                        <Typography sx={{ fontSize: '0.7rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.6 }}>{f.description}</Typography>
                      </Box>
                    </Box>
                  </Box>

                  {/* Timeline dot */}
                  {!m && (
                    <Box sx={{
                      position: 'absolute',
                      left: '50%',
                      top: 16,
                      transform: 'translateX(-50%)',
                      width: 14,
                      height: 14,
                      borderRadius: '50%',
                      backgroundColor: f.color,
                      border: `3px solid ${theme.background}`,
                      boxShadow: `0 0 0 2px ${f.color}40`,
                      zIndex: 1,
                    }} />
                  )}

                  {/* Spacer for opposite side */}
                  {!m && <Box sx={{ flex: '0 0 44%' }} />}
                </Box>
              );
            })}
          </Box>
        </Box>
      )}

      {/* CTA */}
      {show['cta'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, background: theme.headerGradient, textAlign: 'center', color: '#fff' }}>
          <Typography sx={{ fontSize: m ? '1rem' : '1.3rem', fontWeight: 800, fontFamily: theme.fontFamily, mb: 1 }}>{ctaT.heading || 'Ready to get started?'}</Typography>
          <Typography sx={{ fontSize: m ? '0.72rem' : '0.82rem', opacity: 0.9, fontFamily: theme.fontFamily, mb: m ? 2 : 3, maxWidth: 440, mx: 'auto' }}>{ctaT.subtitle || ''}</Typography>
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 4, py: 1.2, background: '#fff', color: theme.primary, fontWeight: 700 }}>{ctaT.primaryButton || 'Start Free Trial'}</Box>
            <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: 4, py: 1.2, border: '2px solid rgba(255,255,255,0.35)', color: '#fff', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' } }}>{ctaT.secondaryButton || 'Contact Sales'}</Box>
          </Box>
        </Box>
      )}

      {show['footer'] && <FooterSection config={config} t={st['footer'] || {}} />}
    </Box>
  );
};

/* ═══════════════════════════════════════════════════════════
   Variant 9:9 Magazine / Editorial
   ═══════════════════════════════════════════════════════════ */
const MagazineEditorial: React.FC<any> = ({ config, st, show, contextFeatures }) => {
  const theme = useAppTheme();
  const m = (typeof window !== 'undefined' && window.innerWidth < 760);
  // the premium page, in this landing's own look (see PREMIUM_LANDING)
  if (PREMIUM_LANDING || m) return <CompactLanding config={config} st={st} show={show} contextFeatures={contextFeatures} look={9} />;
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const hiwT = st['how-it-works'] || {};
  const ctaT = st['cta'] || {};
  const features = buildFeatures(theme, featT, contextFeatures);
  const testimonials = buildTestimonials(hiwT);

  return (
    <Box sx={{ height: '100%', overflow: 'auto', backgroundColor: theme.background }}>
      {show['navbar'] && <Navbar config={config} t={st['navbar'] || {}} />}

      {/* Full-bleed color block hero with large serif-like heading */}
      {show['hero'] && (
        <Box sx={{ position: 'relative', overflow: 'hidden' }}>
          <Box sx={{ background: theme.headerGradient, py: m ? 5 : 8, px: m ? 2 : 6, color: '#fff' }}>
            <Box sx={{ maxWidth: 750, mx: 'auto' }}>
              <Box sx={{ display: 'flex', gap: 0.8, mb: 2.5, flexWrap: 'wrap' }}>
                {compliance.map(c => (
                  <Box key={c} sx={{ px: 1.5, py: 0.3, borderRadius: '4px', backgroundColor: 'rgba(255,255,255,0.15)', fontSize: '0.62rem', fontWeight: 700, fontFamily: theme.fontFamily, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{c}</Box>
                ))}
              </Box>
              <Typography sx={{ fontSize: m ? '1.8rem' : '3rem', fontWeight: 900, fontFamily: theme.fontFamily, mb: 2, lineHeight: 1.05, letterSpacing: '-0.02em' }}>
                {heroT.headline || "DentalEase"}
              </Typography>
              <Box sx={{ width: 60, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.4)', mb: 2.5 }} />
              <Typography sx={{ fontSize: m ? '0.85rem' : '1.05rem', opacity: 0.88, fontFamily: theme.fontFamily, mb: 4, lineHeight: 1.7, maxWidth: 550 }}>
                {cfgMissing || heroT.subtitle || ''}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 4, py: 1.3, background: '#fff', color: theme.primary, fontWeight: 700, fontSize: '0.92rem', '&:hover': { opacity: 0.95 } }}>{heroT.primaryButton || 'Get Started Free'}</Box>
                <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: 4, py: 1.3, border: '2px solid rgba(255,255,255,0.35)', color: '#fff', fontSize: '0.92rem', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' } }}>{heroT.secondaryButton || 'Request Demo'}</Box>
              </Box>
            </Box>
          </Box>
        </Box>
      )}



      {/* Masonry-style feature grid (uneven) */}
      {show['features'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4 }}>
          <Typography sx={{ fontSize: m ? '1.1rem' : '1.4rem', fontWeight: 800, color: theme.text, fontFamily: theme.fontFamily, mb: 0.5, maxWidth: 750, mx: 'auto' }}>{featT.heading || 'Everything You Need'}</Typography>
          <Typography sx={{ fontSize: m ? '0.72rem' : '0.82rem', color: theme.textSecondary, fontFamily: theme.fontFamily, mb: m ? 2.5 : 4, maxWidth: 750, mx: 'auto' }}>{featT.subtitle || ''}</Typography>
          <Box sx={{ maxWidth: 750, mx: 'auto', display: 'grid', gridTemplateColumns: m ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: m ? 2 : 2.5, gridAutoRows: 'auto' }}>
            {features.map((f, i) => {
              // First and fourth cards span 2 columns for masonry effect
              const isWide = !m && (i === 0 || i === 3);
              return (
                <Box key={i} sx={{
                  ...cardSx(theme),
                  p: m ? 2 : 2.5,
                  gridColumn: isWide ? 'span 2' : 'span 1',
                  display: 'flex',
                  gap: 2,
                  alignItems: 'flex-start',
                }}>
                  <Box sx={{ width: 44, height: 44, borderRadius: `${theme.borderRadius}px`, background: `${f.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill={f.color}><path d={f.icon} /></svg>
                  </Box>
                  <Box>
                    <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily, mb: 0.5 }}>{f.title}</Typography>
                    <Typography sx={{ fontSize: '0.73rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.6 }}>{f.description}</Typography>
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}

      {/* Pull-quote testimonial */}
      {show['how-it-works'] && testimonials[0]?.quote && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, backgroundColor: theme.surface, borderTop: `1px solid ${theme.border}`, borderBottom: `1px solid ${theme.border}` }}>
          <Box sx={{ maxWidth: 600, mx: 'auto', textAlign: 'center' }}>
            <Typography sx={{ fontSize: m ? '1.1rem' : '1.4rem', fontWeight: 300, fontStyle: 'italic', color: theme.text, fontFamily: theme.fontFamily, lineHeight: 1.6, mb: 2 }}>
              &ldquo;{testimonials[0].quote}&rdquo;
            </Typography>
            <Box sx={{ width: 40, height: 3, borderRadius: 2, background: theme.headerGradient, mx: 'auto', mb: 1.5 }} />
            <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily }}>{testimonials[0].name}</Typography>
            <Typography sx={{ fontSize: '0.7rem', color: theme.textSecondary, fontFamily: theme.fontFamily }}>{testimonials[0].role}</Typography>
          </Box>
        </Box>
      )}

      {/* CTA */}
      {show['cta'] && (
        <Box sx={{ py: m ? 3 : 5, px: m ? 2 : 4, background: theme.headerGradient, textAlign: 'center', color: '#fff' }}>
          <Typography sx={{ fontSize: m ? '1rem' : '1.3rem', fontWeight: 800, fontFamily: theme.fontFamily, mb: 1 }}>{ctaT.heading || 'Ready to get started?'}</Typography>
          <Typography sx={{ fontSize: m ? '0.72rem' : '0.82rem', opacity: 0.9, fontFamily: theme.fontFamily, mb: m ? 2 : 3, maxWidth: 440, mx: 'auto' }}>{ctaT.subtitle || ''}</Typography>
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ ...primaryButtonSx(theme), px: 4, py: 1.2, background: '#fff', color: theme.primary, fontWeight: 700 }}>{ctaT.primaryButton || 'Start Free Trial'}</Box>
            <Box onClick={() => (window.location.href = '/login')} sx={{ ...secondaryButtonSx(theme), px: 4, py: 1.2, border: '2px solid rgba(255,255,255,0.35)', color: '#fff', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' } }}>{ctaT.secondaryButton || 'Contact Sales'}</Box>
          </Box>
        </Box>
      )}

      {show['footer'] && <FooterSection config={config} t={st['footer'] || {}} />}
    </Box>
  );
};

/* ═══════════════════════════════════════════════════════════
   Variant 10:10 Premium White
   A white, product-led page: a centred headline with an accent phrase, a
   browser + phone mock of the app built from the idea's own features, a
   bento grid where each feature card carries a small picture of itself, a
   numbered how-it-works row, a trust row and a dark call-to-action band.
   Every word comes from the section texts and the selected features; it
   names no integration and shows no usage numbers, because a new app has
   neither.
   ═══════════════════════════════════════════════════════════ */
const PremiumWhite: React.FC<any> = ({ config, st, show, contextFeatures }) => {
  const theme = useAppTheme();
  const pw = pwPalette(theme);
  // Compact when the page itself is narrow (the side preview panel), not
  // only on a phone: the panel is ~470px wide inside a desktop window.
  const pwRootRef = React.useRef<HTMLDivElement | null>(null);
  const [pwNarrow, setPwNarrow] = React.useState(false);
  // a tablet-wide page: the window drops its sidebar and stacks its two panels
  const [pwMid, setPwMid] = React.useState(false);
  React.useEffect(() => {
    const el = pwRootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      setPwNarrow(entry.contentRect.width < 760);
      setPwMid(entry.contentRect.width < 1040);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const m = (typeof window !== 'undefined' && window.innerWidth < 760) || pwNarrow;
  const navT = st['navbar'] || {};
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const hiwT = st['how-it-works'] || {};
  const ctaT = st['cta'] || {};
  const allFeatures = buildFeatures(theme, featT, contextFeatures).slice(0, featureCap(featT));
  const rawFeatures = allFeatures.slice(0, PICTURE_CARDS);
  const moreFeatures = allFeatures.slice(PICTURE_CARDS);
  const steps = buildSteps(hiwT);
  // The design's own typeface; the accent is the app's colour, so the landing
  // and the pages behind sign-in read as one product.
  const font = pw.font;
  const accent = theme.primary || PW_BLUE;
  // the idea's second colour: the hero glow, the headline's underline and the
  // call-to-action glow, so each subject's pair shows on the white page
  const accent2 = theme.secondary || accent;
  const headline = heroT.headline || "DentalEase";
  const { first, lead, accent: accentText } = pwSplitHeadline(headline);
  const host = `app.${String("DentalEase" || 'app').toLowerCase().replace(/[^a-z0-9]+/g, '')}.app`;
  const menu = rawFeatures.map(f => f.title).slice(0, 5);
  const badges = compliance.map(c => complianceBadgeLabel(c));
  const f0 = rawFeatures[0]?.title || 'New entry';
  const f1 = rawFeatures[1]?.title || 'Update';
  const card = { borderRadius: '18px', border: `1px solid ${pw.line}`, backgroundColor: pw.soft };
  const eyebrow = { fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.08em', color: accent, fontFamily: font, textTransform: 'uppercase' as const, textAlign: 'center' as const, mb: 1 };
  const h2 = { fontSize: m ? '1.5rem' : '2.4rem', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1, color: pw.ink, fontFamily: font, textAlign: 'center' as const };
  const darkBtn = { px: 2.2, py: 1, borderRadius: '10px', backgroundColor: pw.solid, color: '#fff', fontSize: '0.8rem', fontWeight: 600, fontFamily: font, cursor: 'pointer' };

  /** Which small picture suits a feature, read from its name; position breaks ties. */
  const kinds = ['list', 'gauge', 'toast', 'bars', 'chat', 'log'];
  const kindRules: [RegExp, string][] = [
    [/risk|score|predict|triage/i, 'gauge'],
    [/remind|notif|alert|message/i, 'toast'],
    [/dashboard|analytic|report|track|trend|chart/i, 'bars'],
    [/summary|side.?effect|symptom|chat|note|journal|feedback/i, 'chat'],
    [/audit|log|history|review|consent/i, 'log'],
    [/interaction|check|screen|list|schedule|record/i, 'list'],
  ];
  const usedKinds = new Set<string>();
  const rawKinds = rawFeatures.map((f, i) => {
    const hit = kindRules.find(([re, k]) => re.test(f.title) && !usedKinds.has(k));
    const k = hit ? hit[1] : (kinds.find(x => !usedKinds.has(x)) || kinds[i % kinds.length]);
    usedKinds.add(k);
    return k;
  });
  // Cards in the design's order: list, gauge / toast, dark chart / chat, log.
  const order = rawFeatures.map((_, i) => i).sort((a, b) => kinds.indexOf(rawKinds[a]) - kinds.indexOf(rawKinds[b]));
  const features = order.map(i => rawFeatures[i]);
  const kindOf = order.map(i => rawKinds[i]);

  /** The small picture each feature card carries. */
  const miniVisual = (i: number, f: { title: string; description: string; color: string }) => {
    const rows = features.filter((_, j) => j !== i).slice(0, 3).map(x => x.title);
    const levels = [{ l: 'High', c: '#DC2626' }, { l: 'Moderate', c: '#D97706' }, { l: 'Low', c: '#16A34A' }];
    switch (kinds.indexOf(kindOf[i])) {
      case 0:
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {rows.map((r, k) => (
              <Box key={r} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, px: 1.5, py: 1, borderRadius: '10px', backgroundColor: pw.card, boxShadow: '0 1px 3px rgba(11,18,32,0.06)' }}>
                <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, color: pw.ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r}</Typography>
                <Box sx={{ px: 1, py: 0.2, borderRadius: '6px', fontSize: '0.62rem', fontWeight: 700, color: levels[k].c, backgroundColor: `${levels[k].c}14`, fontFamily: font, flexShrink: 0 }}>{levels[k].l}</Box>
              </Box>
            ))}
          </Box>
        );
      case 1:
        return (
          <Box sx={{ position: 'relative', width: 160, height: 86, mx: 'auto', mt: 1 }}>
            <svg width="160" height="86" viewBox="0 0 160 86">
              <path d="M12 80 A68 68 0 0 1 56 17" fill="none" stroke="#16A34A" strokeWidth="14" strokeLinecap="round" />
              <path d="M62 15 A68 68 0 0 1 104 17" fill="none" stroke="#F59E0B" strokeWidth="14" strokeLinecap="round" />
              <path d="M110 19 A68 68 0 0 1 148 80" fill="none" stroke="#DC2626" strokeWidth="14" strokeLinecap="round" />
            </svg>
            <Typography sx={{ position: 'absolute', bottom: 0, left: 0, right: 0, textAlign: 'center', fontSize: '1.6rem', fontWeight: 800, color: pw.ink, fontFamily: font }}>72</Typography>
          </Box>
        );
      case 2:
        return (
          <Box sx={{ position: 'relative', pt: 1.2 }}>
            <Box sx={{ position: 'absolute', top: 0, left: 16, right: 16, height: 30, borderRadius: '12px', backgroundColor: pw.card, boxShadow: '0 2px 8px rgba(11,18,32,0.05)' }} />
            <Box sx={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 1.2, px: 1.5, py: 1.2, borderRadius: '12px', backgroundColor: pw.card, boxShadow: '0 8px 24px rgba(11,18,32,0.10)' }}>
              <Box sx={{ width: 30, height: 30, borderRadius: '8px', backgroundColor: accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff"><path d={NAV_ICONS['notifications'] || PW_CHECK} /></svg>
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: pw.ink, fontFamily: font }}>{f.title}</Typography>
                <Typography sx={{ fontSize: '0.64rem', color: pw.muted, fontFamily: font }}>Tap to open</Typography>
              </Box>
            </Box>
          </Box>
        );
      case 3:
        return (
          <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.8, height: 90 }}>
            {[55, 80, 40, 85, 95, 30, 75].map((h, k) => (
              <Box key={k} sx={{ flex: 1, height: `${h}%`, borderRadius: '6px', backgroundColor: h < 45 ? '#F59E0B' : accent }} />
            ))}
          </Box>
        );
      case 4:
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ alignSelf: 'flex-start', px: 1.5, py: 0.8, borderRadius: '10px', backgroundColor: pw.card, boxShadow: '0 1px 3px rgba(11,18,32,0.06)', fontSize: '0.68rem', color: pw.ink, fontFamily: font }}>New entry received</Box>
            <Box sx={{ px: 1.5, py: 0.8, borderRadius: '10px', backgroundColor: `${accent}14`, fontSize: '0.68rem', color: pw.ink, fontFamily: font }}>
              <Box component="span" sx={{ color: accent, fontWeight: 700 }}>AI summary</Box> · ready for review
            </Box>
          </Box>
        );
      default:
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8 }}>
            {[['Record viewed', '10:42'], ['Review completed', '10:15'], ['New entry added', '09:58']].map(([a, t], k) => (
              <Box key={a} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: k < 2 ? accent : pw.line }} />
                <Typography sx={{ flex: 1, fontSize: '0.68rem', color: pw.ink, fontFamily: font }}>{a}</Typography>
                <Typography sx={{ fontSize: '0.64rem', color: pw.muted, fontFamily: font }}>{t}</Typography>
              </Box>
            ))}
          </Box>
        );
    }
  };

  // 12-column bento: wide+narrow, narrow+wide (dark), half+half.
  const spans = [7, 5, 5, 7, 6, 6];

  return (
    <Box ref={pwRootRef} sx={{ height: '100%', overflow: 'auto', backgroundColor: pw.page, fontFamily: font }}>
      {/* Navbar */}
      {show['navbar'] && (
        <Box sx={{ position: 'sticky', top: 0, zIndex: 10, px: m ? 1.5 : 4, pt: m ? 1 : 1.5 }}>
          <Box sx={{ maxWidth: 980, mx: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: m ? 1.5 : 2, py: 1, borderRadius: '14px', backgroundColor: `${pw.card}D9`, backdropFilter: 'blur(12px)', border: `1px solid ${pw.line}`, boxShadow: '0 4px 20px rgba(11,18,32,0.05)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PreviewBrandMark logoUrl={cfgMissing} logoMark={cfgMissing} alt={"DentalEase"} sx={{ width: 28, height: 28, borderRadius: '8px', backgroundColor: accent, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="#fff"><path d="M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM10 4h4v2h-4V4zm6 11h-3v3h-2v-3H8v-2h3v-3h2v3h3v2z" /></svg>
              </PreviewBrandMark>
              <Typography sx={{ fontSize: '0.9rem', fontWeight: 800, color: pw.ink, fontFamily: font }}>{"DentalEase"}</Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: m ? 1 : 2.5 }}>
              {!m && [navT.navLink1, navT.navLink2, navT.navLink3].filter(Boolean).map(l => (
                <Typography key={l} sx={{ fontSize: '0.78rem', color: pw.muted, fontFamily: font, cursor: 'pointer', '&:hover': { color: pw.ink } }}>{l}</Typography>
              ))}
              <Typography onClick={() => (window.location.href = '/login')} sx={{ fontSize: '0.78rem', fontWeight: 600, color: pw.ink, fontFamily: font, cursor: 'pointer' }}>{navT.signInLink || 'Sign in'}</Typography>
              <Box onClick={() => (window.location.href = '/signup')} sx={darkBtn}>{navT.signUpButton || 'Get started'}</Box>
            </Box>
          </Box>
        </Box>
      )}

      {/* Hero */}
      {show['hero'] && (
        <Box sx={{ position: 'relative', px: m ? 2 : 4, pt: m ? 4 : 7, pb: m ? 3 : 5, textAlign: 'center', overflow: 'hidden',
          backgroundImage: `radial-gradient(${pw.line} 1px, transparent 1px), radial-gradient(ellipse 45% 45% at 35% 85%, ${accent}22, transparent 70%), radial-gradient(ellipse 40% 40% at 70% 80%, ${accent2}1C, transparent 70%)`, backgroundSize: '22px 22px, 100% 100%, 100% 100%' }}>
          {features[0] && (
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1, py: 0.5, mb: 2.5, borderRadius: '999px', backgroundColor: pw.card, border: `1px solid ${pw.line}`, boxShadow: '0 2px 8px rgba(11,18,32,0.05)' }}>
              <Box sx={{ px: 1, py: 0.2, borderRadius: '999px', backgroundColor: `${accent}14`, color: accent, fontSize: '0.6rem', fontWeight: 800, fontFamily: font }}>NEW</Box>
              <Typography sx={{ fontSize: '0.72rem', color: pw.ink, fontFamily: font }}>{features[0].title}</Typography>
              <Typography sx={{ fontSize: '0.8rem', color: pw.muted, fontFamily: font, pr: 0.5 }}>›</Typography>
            </Box>
          )}
          <Typography sx={{ fontSize: m ? '2rem' : '3.6rem', fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1.02, color: pw.ink, fontFamily: font, maxWidth: 820, mx: 'auto' }}>
            {first && <>{first}<br /></>}
            {lead}
            <Box component="span" sx={{ color: accent, position: 'relative', whiteSpace: 'nowrap' }}>
              {accentText}
              <Box component="span" sx={{ position: 'absolute', left: 0, right: 0, bottom: '-0.08em', height: '0.08em', borderRadius: '999px', background: `linear-gradient(90deg, ${accent}66, ${accent2}88)` }} />
            </Box>
          </Typography>
          <Typography sx={{ mt: 2.5, fontSize: m ? '0.88rem' : '1.05rem', color: pw.muted, lineHeight: 1.6, fontFamily: font, maxWidth: 560, mx: 'auto' }}>
            {cfgMissing || heroT.subtitle || ''}
          </Typography>
          <Box sx={{ mt: 3.5, display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Box onClick={() => (window.location.href = '/signup')} sx={{ px: 3, py: 1.3, borderRadius: '12px', backgroundColor: accent, color: '#fff', fontWeight: 700, fontSize: '0.9rem', fontFamily: font, cursor: 'pointer', boxShadow: `0 8px 24px ${accent}40`, '&:hover': { transform: 'translateY(-1px)' }, transition: 'all 0.2s' }}>
              {heroT.primaryButton || 'Get started'} →
            </Box>
            <Box onClick={() => (window.location.href = '/login')} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 3, py: 1.3, borderRadius: '12px', backgroundColor: pw.card, color: pw.ink, fontWeight: 600, fontSize: '0.9rem', fontFamily: font, cursor: 'pointer', border: `1px solid ${pw.line}`, boxShadow: '0 2px 8px rgba(11,18,32,0.05)' }}>
              <Box sx={{ width: 20, height: 20, borderRadius: '50%', backgroundColor: pw.solid, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="9" height="9" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z" /></svg>
              </Box>
              {heroT.secondaryButton || 'See how it works'}
            </Box>
          </Box>
          <Box sx={{ mt: 2, display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
            {[...badges, 'Audit log on every access', 'Role-based access'].map(b => (
              <Typography key={b} sx={{ fontSize: '0.7rem', color: pw.muted, fontFamily: font }}>✓ {b}</Typography>
            ))}
          </Box>

          {/* Product mock: the app's window and its phone (the approved "dashboard + phone" look) */}
          {(() => {
            const Ico = ({ d, s = 16, c = 'currentColor' }: { d: string; s?: number; c?: string }) => (
              <svg width={s} height={s} viewBox="0 0 24 24" fill={c} aria-hidden><path d={d} /></svg>
            );
            const I = {
              home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
              shield: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z',
              cal: 'M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11z',
              doc: 'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
              chart: 'M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z',
              people: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
              calCheck: 'M16.53 11.06 15.47 10l-4.88 4.88-2.12-2.12-1.06 1.06L10.59 17l5.94-5.94zM19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11z',
              bell: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
              search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
              heart: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
              chat: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
              person: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
              clock: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
              arrow: 'M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z',
            };
            const menuIcons = [I.shield, I.cal, I.doc, I.chart, I.cal];
            const GREEN = '#067647';
            const today = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
            const people = (heroT.mockPeople ? heroT.mockPeople.split('|') : PW_SAMPLE_PEOPLE).slice(0, 3);
            const levels = (heroT.mockLevels || 'High|Medium|Low').split('|');
            const rows = people.map((p, k) => ({
              name: p, pct: [92, 78, 95][k],
              bar: k === 1 ? GREEN : accent,
              chip: levels[k] || ['High', 'Medium', 'Low'][k],
              chipFg: k === 0 ? accent : GREEN, chipBg: k === 0 ? `${accent}14` : '#ECFDF3', icon: k === 0 ? I.clock : PW_CHECK,
            }));
            const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
            const kpis = [
              { label: heroT.mockStat1 || 'Dental Patients', value: '128', delta: '+12%', icon: I.people, tint: accent, fg: accent },
              { label: heroT.mockStat2 || 'On track', value: '91%', delta: '+2%', icon: I.calCheck, tint: GREEN, fg: GREEN },
              { label: heroT.mockStat3 || 'High risk', value: '6', delta: '', icon: I.bell, tint: accent2, fg: accent },
            ];
            const name = "DentalEase" || 'App';
            const Logo = ({ s = 34 }: { s?: number }) => (
              <Box sx={{ width: s, height: s, borderRadius: '10px', background: `linear-gradient(135deg, ${accent}, ${accent2})`, color: '#fff',
                         display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: `0 6px 14px ${accent}40` }}>
                <Ico d={I.heart} s={Math.round(s * 0.55)} c="#fff" />
              </Box>
            );
            const Avatar = ({ n, k, s = 26 }: { n: string; k: number; s?: number }) => (
              <Box sx={{ width: s, height: s, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                         background: [`linear-gradient(135deg, ${accent}, ${accent2})`, `linear-gradient(135deg, ${GREEN}, #34D399)`, `linear-gradient(135deg, ${accent2}, ${accent})`][k % 3],
                         color: '#fff', fontSize: s > 24 ? '0.58rem' : '0.48rem', fontWeight: 800, fontFamily: font }}>{initials(n)}</Box>
            );
            const Chip = ({ r, small }: { r: typeof rows[number]; small?: boolean }) => (
              <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.4, px: small ? 0.7 : 1, py: small ? 0.15 : 0.35, borderRadius: '999px',
                                         fontSize: small ? '0.48rem' : '0.6rem', fontWeight: 700, color: r.chipFg, backgroundColor: r.chipBg, fontFamily: font, whiteSpace: 'nowrap' }}>
                <Ico d={r.icon} s={small ? 8 : 10} c={r.chipFg} />{r.chip}
              </Box>
            );
            const glass = { backgroundColor: pw.card, border: `1px solid ${pw.line}`, borderRadius: '16px', boxShadow: '0 4px 14px rgba(11,18,32,0.05)' };

            if (m) {
              // the narrow panel: the window's content, without the sidebar
              return (
                <Box sx={{ maxWidth: 520, mx: 'auto', mt: 4, textAlign: 'left', ...glass, borderRadius: '18px', p: 1.5,
                           background: `linear-gradient(160deg, ${accent}0A, ${pw.card} 45%)` }}>
                  <Typography sx={{ fontSize: '0.55rem', fontWeight: 700, letterSpacing: '0.16em', color: pw.muted, fontFamily: font }}>WELCOME BACK</Typography>
                  <Typography sx={{ fontSize: '1rem', fontWeight: 800, color: pw.ink, fontFamily: font, mb: 1.2 }}>{heroT.mockTitle || "Today's review queue"}</Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0.8, mb: 1.2 }}>
                    {kpis.map(k => (
                      <Box key={k.label} sx={{ ...glass, p: 1, borderRadius: '12px', background: `linear-gradient(135deg, ${k.tint}14, ${pw.card})` }}>
                        <Typography noWrap sx={{ fontSize: '0.52rem', color: pw.muted, fontFamily: font }}>{k.label}</Typography>
                        <Typography sx={{ fontSize: '1rem', fontWeight: 800, color: pw.ink, fontFamily: font }}>{k.value}</Typography>
                      </Box>
                    ))}
                  </Box>
                  {rows.map((r, k) => (
                    <Box key={r.name} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.8, borderTop: `1px solid ${pw.line}` }}>
                      <Avatar n={r.name} k={k} s={22} />
                      <Typography noWrap sx={{ flex: 1, fontSize: '0.62rem', fontWeight: 600, color: pw.ink, fontFamily: font }}>{r.name}</Typography>
                      <Chip r={r} small />
                    </Box>
                  ))}
                </Box>
              );
            }

            return (
              <Box sx={{ position: 'relative', maxWidth: 1000, mx: 'auto', mt: 6, textAlign: 'left' }}>
                {/* the window */}
                <Box sx={{ borderRadius: '24px', overflow: 'hidden', border: `1px solid ${pw.line}`, boxShadow: '0 40px 80px rgba(11,18,32,0.14)',
                           background: `linear-gradient(150deg, ${accent}0F 0%, ${pw.card} 38%, ${pw.card} 70%, ${accent2}0D 100%)` }}>
                  {/* top bar: brand, search, bell, user */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 2.5, py: 1.6, borderBottom: `1px solid ${pw.line}` }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, width: 190, flexShrink: 0 }}>
                      <Logo />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography noWrap sx={{ fontSize: '0.92rem', fontWeight: 800, color: pw.ink, fontFamily: font, lineHeight: 1.2 }}>{name}</Typography>
                        <Typography noWrap sx={{ fontSize: '0.56rem', color: pw.muted, fontFamily: font }}>{badges[0] ? `${badges[0]} · secure by design` : 'Secure by design'}</Typography>
                      </Box>
                    </Box>
                    <Box sx={{ flex: 1, maxWidth: 300, display: pwMid ? 'none' : 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.9, borderRadius: '999px',
                               backgroundColor: pw.soft, border: `1px solid ${pw.line}`, color: pw.muted }}>
                      <Ico d={I.search} s={14} c={pw.muted} />
                      <Typography sx={{ fontSize: '0.66rem', color: pw.muted, fontFamily: font }}>Search {(heroT.mockCol1 || 'Dental Patient').toLowerCase()}s…</Typography>
                    </Box>
                    <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ position: 'relative', color: pw.ink, display: 'flex' }}>
                        <Ico d={I.bell} s={18} c={pw.ink} />
                        <Box sx={{ position: 'absolute', top: -1, right: -1, width: 7, height: 7, borderRadius: '50%', backgroundColor: '#E11D48', border: `1.5px solid ${pw.card}` }} />
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                        <Box sx={{ width: 28, height: 28, borderRadius: '50%', backgroundColor: pw.solid, color: '#fff', fontSize: '0.55rem', fontWeight: 800,
                                   display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font }}>DR</Box>
                        <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: pw.ink, fontFamily: font }}>Dr. Mehta</Typography>
                      </Box>
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', minHeight: 360 }}>
                    {/* sidebar: the app's own screens */}
                    <Box sx={{ width: 190, flexShrink: 0, borderRight: `1px solid ${pw.line}`, p: 1.5, display: pwMid ? 'none' : 'flex', flexDirection: 'column', gap: 0.6 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.2, py: 0.9, borderRadius: '12px', color: '#fff', fontFamily: font,
                                 background: `linear-gradient(135deg, ${accent}, ${accent2})`, boxShadow: `0 8px 18px ${accent}38` }}>
                        <Ico d={I.home} s={15} c="#fff" />
                        <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, fontFamily: font }}>Dashboard</Typography>
                      </Box>
                      {menu.slice(0, 5).map((l, k) => (
                        <Box key={l} title={l} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.2, py: 0.75, borderRadius: '10px', color: pw.ink }}>
                          <Ico d={menuIcons[k % menuIcons.length]} s={14} c={pw.muted} />
                          <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: '0.68rem', fontWeight: 500, color: pw.ink, fontFamily: font }}>{l}</Typography>
                          {k === 0 && <Box sx={{ minWidth: 16, height: 16, px: 0.5, borderRadius: '999px', backgroundColor: '#E11D48', color: '#fff', fontSize: '0.5rem', fontWeight: 800,
                                                 display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font }}>3</Box>}
                        </Box>
                      ))}
                      <Box sx={{ mt: 'auto', display: 'flex', alignItems: 'center', gap: 1, p: 1.1, borderRadius: '12px', backgroundColor: pw.soft, border: `1px solid ${pw.line}` }}>
                        <Ico d={I.shield} s={20} c={GREEN} />
                        <Box sx={{ minWidth: 0 }}>
                          <Typography noWrap sx={{ fontSize: '0.6rem', fontWeight: 700, color: pw.ink, fontFamily: font }}>Secure &amp; Compliant</Typography>
                          <Typography noWrap sx={{ fontSize: '0.54rem', color: pw.muted, fontFamily: font }}>{badges.slice(0, 2).join(' · ') || 'Audit-logged'} ready</Typography>
                        </Box>
                      </Box>
                    </Box>

                    {/* the dashboard */}
                    <Box sx={{ flex: 1, minWidth: 0, p: 2.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 2 }}>
                        <Box>
                          <Typography sx={{ fontSize: '0.56rem', fontWeight: 700, letterSpacing: '0.2em', color: pw.muted, fontFamily: font }}>WELCOME BACK</Typography>
                          <Typography sx={{ fontSize: '1.35rem', fontWeight: 800, letterSpacing: '-0.02em', color: pw.ink, fontFamily: font, lineHeight: 1.2 }}>
                            {heroT.mockTitle || "Today's review queue"}
                          </Typography>
                          <Box sx={{ mt: 0.6, width: 34, height: 3, borderRadius: 2, backgroundColor: accent }} />
                        </Box>
                        <Box sx={{ ...glass, display: 'flex', alignItems: 'center', gap: 0.8, px: 1.4, py: 0.8, borderRadius: '12px', flexShrink: 0 }}>
                          <Ico d={I.cal} s={13} c={pw.ink} />
                          <Typography sx={{ fontSize: '0.64rem', fontWeight: 600, color: pw.ink, fontFamily: font }}>{today}</Typography>
                        </Box>
                      </Box>

                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.5, mb: 2 }}>
                        {kpis.map(k => (
                          <Box key={k.label} sx={{ ...glass, p: 1.6, position: 'relative', overflow: 'hidden', display: 'flex', gap: 1.2, alignItems: 'flex-start',
                                                   background: `linear-gradient(135deg, ${k.tint}16 0%, ${pw.card} 70%)` }}>
                            <Box sx={{ position: 'absolute', right: -24, bottom: -30, width: 110, height: 80, borderRadius: '50%', backgroundColor: `${k.tint}14` }} />
                            <Box sx={{ width: 40, height: 40, borderRadius: '50%', flexShrink: 0, backgroundColor: `${k.tint}1F`, color: k.fg,
                                       display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <Ico d={k.icon} s={20} c={k.fg} />
                            </Box>
                            <Box sx={{ minWidth: 0, flex: 1, position: 'relative' }}>
                              <Typography noWrap sx={{ fontSize: '0.68rem', fontWeight: 600, color: pw.ink, fontFamily: font }}>{k.label}</Typography>
                              <Typography sx={{ fontSize: '1.6rem', fontWeight: 800, color: pw.ink, fontFamily: font, lineHeight: 1.15 }}>{k.value}</Typography>
                              {k.delta
                                ? <Typography sx={{ fontSize: '0.58rem', fontWeight: 700, color: GREEN, fontFamily: font }}>↑ {k.delta}</Typography>
                                : <Typography sx={{ fontSize: '0.6rem', fontWeight: 700, color: accent, fontFamily: font, textAlign: 'right' }}>View all →</Typography>}
                            </Box>
                          </Box>
                        ))}
                      </Box>

                      <Box sx={{ display: 'grid', gridTemplateColumns: pwMid ? 'minmax(0, 1fr)' : 'minmax(0, 2.3fr) minmax(0, 1fr)', gap: 1.5 }}>
                        {/* progress table */}
                        <Box sx={{ ...glass, overflow: 'hidden' }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.8, py: 1.3 }}>
                            <Ico d={I.chart} s={16} c={accent} />
                            <Typography sx={{ flex: 1, fontSize: '0.8rem', fontWeight: 800, color: pw.ink, fontFamily: font }}>{heroT.mockCol1 || 'Dental Patient'} progress</Typography>
                            <Typography sx={{ fontSize: '0.6rem', fontWeight: 700, color: accent, fontFamily: font }}>View all →</Typography>
                          </Box>
                          <Box sx={{ display: 'flex', px: 1.8, py: 0.7, backgroundColor: pw.soft, borderTop: `1px solid ${pw.line}`, borderBottom: `1px solid ${pw.line}` }}>
                            {[heroT.mockCol1 || 'Dental Patient', 'Progress', heroT.mockCol3 || 'Status'].map((h, k) => (
                              <Typography key={h + k} sx={{ width: k === 0 ? '36%' : k === 1 ? '40%' : '24%', fontSize: '0.58rem', fontWeight: 600, color: pw.muted, fontFamily: font }}>{h}</Typography>
                            ))}
                          </Box>
                          {rows.map((r, k) => (
                            <Box key={r.name} sx={{ display: 'flex', alignItems: 'center', px: 1.8, py: 1, borderTop: k ? `1px solid ${pw.line}` : 'none' }}>
                              <Box sx={{ width: '36%', display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                                <Avatar n={r.name} k={k} />
                                <Typography noWrap sx={{ fontSize: '0.7rem', fontWeight: 600, color: pw.ink, fontFamily: font }}>{r.name}</Typography>
                              </Box>
                              <Box sx={{ width: '40%', display: 'flex', alignItems: 'center', gap: 1, pr: 1.5 }}>
                                <Box sx={{ flex: 1, height: 6, borderRadius: '999px', backgroundColor: pw.line }}>
                                  <Box sx={{ width: `${r.pct}%`, height: '100%', borderRadius: '999px', backgroundColor: r.bar }} />
                                </Box>
                                <Typography sx={{ fontSize: '0.6rem', fontWeight: 600, color: pw.ink, fontFamily: font }}>{r.pct}%</Typography>
                              </Box>
                              <Box sx={{ width: '24%' }}><Chip r={r} /></Box>
                            </Box>
                          ))}
                        </Box>
                        {/* care card */}
                        <Box sx={{ ...glass, p: 1.8, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
                                   background: `linear-gradient(180deg, ${accent}10, ${pw.card} 60%)` }}>
                          <Box sx={{ width: 64, height: 64, borderRadius: '50%', mb: 1.2, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                     background: `radial-gradient(circle at 35% 30%, ${pw.card}, ${accent}1F)`, boxShadow: `0 10px 24px ${accent}26` }}>
                            <Ico d={I.heart} s={30} c={accent} />
                          </Box>
                          <Typography sx={{ fontSize: '0.86rem', fontWeight: 800, color: pw.ink, fontFamily: font, lineHeight: 1.2 }}>Your health,<br />our priority</Typography>
                          <Typography sx={{ fontSize: '0.58rem', color: pw.muted, fontFamily: font, mt: 0.6, mb: 1.4 }}>Complete care, better tomorrow.</Typography>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6, px: 1.6, py: 0.7, borderRadius: '999px', backgroundColor: accent, color: '#fff',
                                     fontSize: '0.62rem', fontWeight: 700, fontFamily: font }}>
                            {heroT.primaryButton || `Open ${f1}`} <Ico d={I.arrow} s={11} c="#fff" />
                          </Box>
                        </Box>
                      </Box>
                    </Box>
                  </Box>
                </Box>
              </Box>
            );
          })()}
        </Box>
      )}

      {/* Features: bento grid with a picture in each card */}
      {show['features'] && features.length > 0 && (
        <Box sx={{ px: m ? 2 : 4, py: m ? 4 : 7 }}>
          <Typography sx={eyebrow}>Features</Typography>
          <Typography sx={h2}>{featT.heading || 'Everything you need'}</Typography>
          {featT.subtitle && <Typography sx={{ mt: 1.5, fontSize: '0.9rem', color: pw.muted, textAlign: 'center', fontFamily: font }}>{featT.subtitle}</Typography>}
          <Box sx={{ mt: m ? 3 : 5, maxWidth: 980, mx: 'auto', display: 'grid', gridTemplateColumns: m ? '1fr' : 'repeat(12, 1fr)', gap: 2 }}>
            {features.map((f, i) => {
              const dark = kindOf[i] === 'bars';
              return (
                <Box key={i} sx={{ ...card, gridColumn: m ? 'auto' : `span ${spans[i] || 6}`, p: m ? 2 : 3, display: 'flex', flexDirection: (spans[i] || 6) >= 7 && !m ? 'row' : 'column', gap: 2.5, alignItems: (spans[i] || 6) >= 7 && !m ? 'center' : 'stretch',
                  ...(dark ? { backgroundColor: pw.solid, border: 'none' } : {}) }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: '1.05rem', fontWeight: 800, letterSpacing: '-0.01em', color: dark ? '#fff' : pw.ink, fontFamily: font, mb: 0.8 }}>{f.title}</Typography>
                    <Typography sx={{ fontSize: '0.76rem', color: dark ? 'rgba(255,255,255,0.65)' : pw.muted, lineHeight: 1.6, fontFamily: font }}>AI-powered platform for seamless dental clinic management and smarter patient care.</Typography>
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>{miniVisual(i, f)}</Box>
                </Box>
              );
            })}
            {/* the rest of the idea's features: two to a row, an odd last one full width */}
            {moreFeatures.map((f, i) => (
              <Box key={`more-${i}`} sx={{ ...card, gridColumn: m ? 'auto' : `span ${i === moreFeatures.length - 1 && moreFeatures.length % 2 === 1 ? 12 : 6}`, p: m ? 2 : 3 }}>
                <Typography sx={{ fontSize: '1.05rem', fontWeight: 800, letterSpacing: '-0.01em', color: pw.ink, fontFamily: font, mb: 0.8 }}>{f.title}</Typography>
                <Typography sx={{ fontSize: '0.76rem', color: pw.muted, lineHeight: 1.6, fontFamily: font }}>{f.description}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* How it works */}
      {show['how-it-works'] && steps.length > 0 && (
        <Box sx={{ px: m ? 2 : 4, py: m ? 4 : 6 }}>
          <Typography sx={eyebrow}>How it works</Typography>
          <Typography sx={{ ...h2, fontSize: m ? '1.4rem' : '2rem' }}>{hiwT.heading || 'How it works'}</Typography>
          <Box sx={{ position: 'relative', mt: m ? 3 : 5, maxWidth: 900, mx: 'auto', display: 'grid', gridTemplateColumns: m ? '1fr' : `repeat(${steps.length}, 1fr)`, gap: m ? 3 : 2 }}>
            {!m && <Box sx={{ position: 'absolute', top: 20, left: '17%', right: '17%', borderTop: `1.5px dashed ${pw.line}` }} />}
            {steps.map((s, i) => (
              <Box key={i} sx={{ textAlign: 'center', position: 'relative' }}>
                <Box sx={{ width: 40, height: 40, borderRadius: '11px', backgroundColor: accent, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 1.5, fontWeight: 800, fontFamily: font, boxShadow: `0 6px 16px ${accent}40` }}>{i + 1}</Box>
                <Typography sx={{ fontSize: '0.95rem', fontWeight: 700, color: pw.ink, fontFamily: font, mb: 0.6 }}>{s.title}</Typography>
                <Typography sx={{ fontSize: '0.74rem', color: pw.muted, lineHeight: 1.6, fontFamily: font, maxWidth: 240, mx: 'auto' }}>{s.description}</Typography>
              </Box>
            ))}
          </Box>
          {/* Trust row: only what the generated code scaffolds */}
          <Box sx={{ mt: m ? 4 : 6, maxWidth: 980, mx: 'auto', display: 'grid', gridTemplateColumns: m ? '1fr' : 'repeat(3, 1fr)', gap: 2 }}>
            {[
              [badges[0] ? `${badges[0]}` : 'Privacy first', 'Built for protected health data', SECURITY_ICON],
              ['Full audit log', 'Every access is recorded', NAV_ICONS['assignment'] || SECURITY_ICON],
              ['Role-based access', 'Each person sees only what their role allows', NAV_ICONS['people'] || SECURITY_ICON],
            ].map(([t, d, icon]) => (
              <Box key={t} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2, borderRadius: '14px', border: `1px solid ${pw.line}` }}>
                <Box sx={{ width: 34, height: 34, borderRadius: '10px', backgroundColor: `${accent}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill={accent}><path d={icon} /></svg>
                </Box>
                <Box>
                  <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: pw.ink, fontFamily: font }}>{t}</Typography>
                  <Typography sx={{ fontSize: '0.68rem', color: pw.muted, fontFamily: font }}>{d}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* CTA band */}
      {show['cta'] && (
        <Box sx={{ px: m ? 2 : 4, pb: m ? 4 : 6 }}>
          <Box sx={{ maxWidth: 980, mx: 'auto', borderRadius: '22px', px: m ? 2.5 : 6, py: m ? 4 : 7, textAlign: 'center', color: '#fff',
            backgroundColor: pw.solid, backgroundImage: `radial-gradient(ellipse 45% 70% at 35% 0%, ${accent}55, transparent 70%), radial-gradient(ellipse 40% 60% at 70% 0%, ${accent2}44, transparent 70%), radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)`, backgroundSize: '100% 100%, 100% 100%, 18px 18px' }}>
            <Typography sx={{ fontSize: m ? '1.5rem' : '2.4rem', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1, fontFamily: font, maxWidth: 620, mx: 'auto' }}>{ctaT.heading || 'Ready to get started?'}</Typography>
            {ctaT.subtitle && <Typography sx={{ mt: 1.5, fontSize: '0.9rem', opacity: 0.75, fontFamily: font }}>{ctaT.subtitle}</Typography>}
            <Box sx={{ mt: 3, display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Box onClick={() => (window.location.href = '/signup')} sx={{ px: 3, py: 1.2, borderRadius: '12px', backgroundColor: pw.card, color: pw.ink, fontWeight: 700, fontSize: '0.88rem', fontFamily: font, cursor: 'pointer' }}>{ctaT.primaryButton || 'Get started'}</Box>
              <Box onClick={() => (window.location.href = '/login')} sx={{ px: 3, py: 1.2, borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.18)', color: '#fff', fontWeight: 600, fontSize: '0.88rem', fontFamily: font, cursor: 'pointer' }}>{ctaT.secondaryButton || 'Talk to us'}</Box>
            </Box>
          </Box>
        </Box>
      )}

      {/* Footer */}
      {show['footer'] && (
        <Box sx={{ borderTop: `1px solid ${pw.line}`, px: m ? 2 : 4, py: 2.5 }}>
          <Box sx={{ maxWidth: 980, mx: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
            <Typography sx={{ fontSize: '0.72rem', color: pw.muted, fontFamily: font }}>{(st['footer'] || {}).copyright || `© 2026 ${"DentalEase"}. All rights reserved.`}</Typography>
            <Box sx={{ display: 'flex', gap: 2.5, flexWrap: 'wrap' }}>
              {['Privacy', 'Terms', ...badges, 'Contact'].map(l => (
                <Typography key={l} sx={{ fontSize: '0.72rem', color: pw.muted, fontFamily: font }}>{l}</Typography>
              ))}
            </Box>
          </Box>
        </Box>
      )}
    </Box>
  );
};

/* ═══════════════════════════════════════════════════════════
   Variant 11:11 Glass Bento
   A glassmorphism SaaS page in the app's own colours: soft colour blobs
   behind frosted cards, a glass mock of the signed-in app, a bento grid in
   which every feature card carries a small picture of what it does, the
   roles the idea names, and a frosted call to action. Everything is read
   from the section texts and features (the idea's own words), and it lays
   itself out by the width it is given (container queries), so the narrow
   preview panel and a full window both get a finished page.
   ═══════════════════════════════════════════════════════════ */
const GlassBento: React.FC<any> = ({ config, st, show, contextFeatures }) => {
  const theme = useAppTheme();
  const pw = pwPalette(theme);
  const navT = st['navbar'] || {};
  const heroT = st['hero'] || {};
  const featT = st['features'] || {};
  const hiwT = st['how-it-works'] || {};
  const ctaT = st['cta'] || {};
  const allFeatures = buildFeatures(theme, featT, contextFeatures).slice(0, featureCap(featT));
  const features = allFeatures.slice(0, PICTURE_CARDS);
  const moreFeatures = allFeatures.slice(PICTURE_CARDS);
  const steps = buildSteps(hiwT);
  const font = pw.font;
  const a = theme.primary || PW_BLUE;
  const b = theme.secondary || theme.info || a;
  const badges = compliance.map(c => complianceBadgeLabel(c));
  const { first, lead, accent: accentText } = pwSplitHeadline(heroT.headline || "DentalEase");
  const narrow = '@container (max-width: 760px)';
  const glass = {
    background: `${pw.card}94`,
    backdropFilter: 'blur(18px) saturate(160%)',
    WebkitBackdropFilter: 'blur(18px) saturate(160%)',
    border: `1px solid ${pw.card}BF`,
    boxShadow: '0 10px 40px rgba(15,23,42,0.08)',
    borderRadius: '22px',
  };
  const kicker = { display: 'inline-block', px: 1.5, py: 0.5, borderRadius: '999px', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' as const, color: a, backgroundColor: `${a}14`, fontFamily: font };
  const h2 = { fontSize: 'clamp(24px, 4.2cqi, 44px)', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1, color: pw.ink, fontFamily: font };

  // Which picture suits each feature, read from its name; position breaks ties.
  const kinds = ['gauge', 'bars', 'list', 'toast', 'chat', 'log'];
  const rules: [RegExp, string][] = [
    [/risk|score|predict|triage/i, 'gauge'],
    [/dashboard|analytic|report|track|trend|chart/i, 'bars'],
    [/interaction|check|screen|list|schedule|record|plan/i, 'list'],
    [/remind|notif|alert|message/i, 'toast'],
    [/summary|side.?effect|symptom|chat|note|journal|feedback/i, 'chat'],
    [/audit|log|history|review|consent/i, 'log'],
  ];
  const used = new Set<string>();
  const kindOf = features.map((f, i) => {
    const hit = rules.find(([re, k]) => re.test(f.title) && !used.has(k));
    const k = hit ? hit[1] : (kinds.find(x => !used.has(x)) || kinds[i % kinds.length]);
    used.add(k);
    return k;
  });
  // 4-column bento: a tall card, a wide card, two small, two wide.
  const cells = [
    { c: 2, r: 2 }, { c: 2, r: 1 }, { c: 1, r: 1 }, { c: 1, r: 1 }, { c: 2, r: 1 }, { c: 2, r: 1 },
  ];

  const visual = (kind: string, i: number) => {
    const others = features.filter((_, j) => j !== i).slice(0, 3).map(f => f.title);
    switch (kind) {
      case 'gauge':
        return (
          <Box sx={{ position: 'relative', width: 170, height: 96, mx: 'auto' }}>
            <svg width="170" height="96" viewBox="0 0 170 96">
              <defs>
                <linearGradient id="gbGauge" x1="0" x2="1"><stop offset="0" stopColor={b} /><stop offset="1" stopColor={a} /></linearGradient>
              </defs>
              <path d="M15 88 A70 70 0 0 1 155 88" fill="none" stroke={`${pw.ink}14`} strokeWidth="14" strokeLinecap="round" />
              <path d="M15 88 A70 70 0 0 1 128 34" fill="none" stroke="url(#gbGauge)" strokeWidth="14" strokeLinecap="round" />
            </svg>
            <Typography sx={{ position: 'absolute', bottom: 0, left: 0, right: 0, textAlign: 'center', fontSize: '1.8rem', fontWeight: 800, color: pw.ink, fontFamily: font }}>72</Typography>
          </Box>
        );
      case 'bars':
        return (
          <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.8, height: 96 }}>
            {[45, 70, 52, 88, 64, 95, 78].map((h, k) => (
              <Box key={k} sx={{ flex: 1, height: `${h}%`, borderRadius: '8px', background: `linear-gradient(180deg, ${a}, ${b})`, opacity: 0.55 + k * 0.06 }} />
            ))}
          </Box>
        );
      case 'list':
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8 }}>
            {(others.length ? others : ['Item one', 'Item two', 'Item three']).map((t, k) => (
              <Box key={t} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.2, py: 0.8, borderRadius: '12px', backgroundColor: `${pw.card}CC` }}>
                <Box sx={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: ['#EF4444', '#F59E0B', '#10B981'][k] }} />
                <Typography sx={{ flex: 1, fontSize: '0.7rem', fontWeight: 600, color: pw.ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t}</Typography>
              </Box>
            ))}
          </Box>
        );
      case 'toast':
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.2, borderRadius: '14px', backgroundColor: `${pw.card}E6`, boxShadow: '0 8px 24px rgba(15,23,42,0.10)' }}>
            <Box sx={{ width: 28, height: 28, borderRadius: '9px', background: `linear-gradient(135deg, ${a}, ${b})`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="#fff"><path d={NAV_ICONS['notifications'] || PW_CHECK} /></svg>
            </Box>
            <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: pw.ink, fontFamily: font }}>Due now · tap to open</Typography>
          </Box>
        );
      case 'chat':
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8 }}>
            <Box sx={{ alignSelf: 'flex-start', px: 1.4, py: 0.8, borderRadius: '14px 14px 14px 4px', backgroundColor: `${pw.card}E6`, fontSize: '0.7rem', color: pw.ink, fontFamily: font }}>New entry received</Box>
            <Box sx={{ alignSelf: 'flex-end', px: 1.4, py: 0.8, borderRadius: '14px 14px 4px 14px', background: `linear-gradient(135deg, ${a}, ${b})`, color: '#fff', fontSize: '0.7rem', fontWeight: 600, fontFamily: font }}>AI summary ready</Box>
          </Box>
        );
      default:
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.7 }}>
            {[['Record viewed', '10:42'], ['Review completed', '10:15'], ['New entry added', '09:58']].map(([t, time], k) => (
              <Box key={t} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: k < 2 ? a : `${pw.ink}33` }} />
                <Typography sx={{ flex: 1, fontSize: '0.68rem', color: pw.ink, fontFamily: font }}>{t}</Typography>
                <Typography sx={{ fontSize: '0.64rem', color: pw.muted, fontFamily: font }}>{time}</Typography>
              </Box>
            ))}
          </Box>
        );
    }
  };

  return (
    <Box sx={{
      height: '100%', overflow: 'auto', containerType: 'inline-size', fontFamily: font, position: 'relative',
      backgroundColor: pw.page,
      backgroundImage: `radial-gradient(40% 35% at 12% 8%, ${a}33, transparent 70%), radial-gradient(35% 30% at 92% 12%, ${b}2E, transparent 70%), radial-gradient(45% 40% at 70% 65%, ${a}1F, transparent 70%), radial-gradient(35% 35% at 8% 90%, ${b}24, transparent 70%)`,
    }}>
      {/* Navbar */}
      {show['navbar'] && (
        <Box sx={{ position: 'sticky', top: 0, zIndex: 10, px: 2, pt: 1.5 }}>
          <Box sx={{ ...glass, borderRadius: '16px', maxWidth: 1080, mx: 'auto', px: 2, py: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
              <PreviewBrandMark logoUrl={cfgMissing} logoMark={cfgMissing} alt={"DentalEase"} sx={{ width: 30, height: 30, borderRadius: '10px', background: `linear-gradient(135deg, ${a}, ${b})`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="#fff"><path d="M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM10 4h4v2h-4V4zm6 11h-3v3h-2v-3H8v-2h3v-3h2v3h3v2z" /></svg>
              </PreviewBrandMark>
              <Typography sx={{ fontSize: '0.92rem', fontWeight: 800, color: pw.ink, fontFamily: font, whiteSpace: 'nowrap' }}>{"DentalEase"}</Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box sx={{ display: 'flex', gap: 2, [narrow]: { display: 'none' } }}>
                {[navT.navLink1, navT.navLink2, navT.navLink3].filter(Boolean).map(l => (
                  <Typography key={l} sx={{ fontSize: '0.78rem', color: pw.muted, fontFamily: font, cursor: 'pointer', '&:hover': { color: pw.ink } }}>{l}</Typography>
                ))}
              </Box>
              <Typography onClick={() => (window.location.href = '/login')} sx={{ fontSize: '0.78rem', fontWeight: 600, color: pw.ink, fontFamily: font, cursor: 'pointer', whiteSpace: 'nowrap' }}>{navT.signInLink || 'Sign in'}</Typography>
              <Box onClick={() => (window.location.href = '/signup')} sx={{ px: 1.8, py: 0.8, borderRadius: '10px', background: `linear-gradient(135deg, ${a}, ${b})`, color: '#fff', fontSize: '0.78rem', fontWeight: 700, fontFamily: font, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: `0 6px 18px ${a}40` }}>{navT.signUpButton || 'Get started'}</Box>
            </Box>
          </Box>
        </Box>
      )}

      {/* Hero: words on the left, a glass mock of the app on the right */}
      {show['hero'] && (
        <Box sx={{ maxWidth: 1080, mx: 'auto', px: 2.5, pt: 6, pb: 5, display: 'grid', gridTemplateColumns: '1.05fr 1fr', gap: 4, alignItems: 'center', [narrow]: { gridTemplateColumns: '1fr', pt: 4, gap: 3 } }}>
          <Box>
            {features[0] && (
              <Box sx={{ ...glass, borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: 1, px: 0.8, py: 0.5, mb: 2.5 }}>
                <Box sx={{ px: 1, py: 0.2, borderRadius: '999px', background: `linear-gradient(135deg, ${a}, ${b})`, color: '#fff', fontSize: '0.6rem', fontWeight: 800, fontFamily: font }}>NEW</Box>
                <Typography sx={{ fontSize: '0.72rem', color: pw.ink, fontFamily: font, pr: 0.8 }}>{features[0].title}</Typography>
              </Box>
            )}
            <Typography sx={{ fontSize: 'clamp(30px, 6.2cqi, 62px)', fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1.04, color: pw.ink, fontFamily: font }}>
              {first && <>{first}<br /></>}
              {lead}
              <Box component="span" sx={{ background: `linear-gradient(120deg, ${a}, ${b})`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{accentText}</Box>
            </Typography>
            <Typography sx={{ mt: 2.5, fontSize: 'clamp(14px, 1.9cqi, 18px)', color: pw.muted, lineHeight: 1.65, fontFamily: font, maxWidth: 520 }}>
              {cfgMissing || heroT.subtitle || ''}
            </Typography>
            <Box sx={{ mt: 3.5, display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
              <Box onClick={() => (window.location.href = '/signup')} sx={{ px: 3, py: 1.4, borderRadius: '14px', background: `linear-gradient(135deg, ${a}, ${b})`, color: '#fff', fontWeight: 700, fontSize: '0.92rem', fontFamily: font, cursor: 'pointer', boxShadow: `0 12px 30px ${a}45`, '&:hover': { transform: 'translateY(-2px)' }, transition: 'transform 0.2s' }}>
                {heroT.primaryButton || 'Get started'} →
              </Box>
              <Box onClick={() => (window.location.href = '/login')} sx={{ ...glass, borderRadius: '14px', px: 3, py: 1.4, color: pw.ink, fontWeight: 600, fontSize: '0.92rem', fontFamily: font, cursor: 'pointer' }}>
                {heroT.secondaryButton || 'See how it works'}
              </Box>
            </Box>
            <Box sx={{ mt: 2.5, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              {[...badges, 'Audit log on every access', 'Role-based access'].map(t => (
                <Typography key={t} sx={{ fontSize: '0.72rem', color: pw.muted, fontFamily: font }}>✓ {t}</Typography>
              ))}
            </Box>
          </Box>

          {/* Glass app mock */}
          <Box sx={{ position: 'relative', px: 1 }}>
            <Box sx={{ ...glass, p: 1.5, transform: 'rotate(-1.5deg)', [narrow]: { transform: 'none' } }}>
              <Box sx={{ display: 'flex', gap: 0.6, mb: 1.2, px: 0.5 }}>
                {['#FF5F57', '#FEBC2E', '#28C840'].map(c => <Box key={c} sx={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: c }} />)}
              </Box>
              <Box sx={{ borderRadius: '16px', backgroundColor: `${pw.card}D9`, p: 1.5 }}>
                <Typography sx={{ fontSize: '0.62rem', color: pw.muted, fontFamily: font }}>Today</Typography>
                <Typography sx={{ fontSize: '0.95rem', fontWeight: 800, color: pw.ink, fontFamily: font, mb: 1.2 }}>{"DentalEase"}</Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, mb: 1.2 }}>
                  {[[heroT.mockStat1 || 'Active', '128'], [heroT.mockStat2 || 'On track', '91%'], [heroT.mockStat3 || 'Needs review', '6']].map(([l, v], k) => (
                    <Box key={l} sx={{ p: 1, borderRadius: '12px', background: k === 2 ? `linear-gradient(135deg, ${a}, ${b})` : `${pw.ink}0A` }}>
                      <Typography sx={{ fontSize: '0.56rem', color: k === 2 ? 'rgba(255,255,255,0.85)' : pw.muted, fontFamily: font }}>{l}</Typography>
                      <Typography sx={{ fontSize: '1.05rem', fontWeight: 800, color: k === 2 ? '#fff' : pw.ink, fontFamily: font }}>{v}</Typography>
                    </Box>
                  ))}
                </Box>
                <svg width="100%" height="70" viewBox="0 0 300 70" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="gbArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} stopOpacity="0.35" /><stop offset="1" stopColor={a} stopOpacity="0" /></linearGradient>
                  </defs>
                  <path d="M0 50 C40 40 60 55 100 35 S170 20 210 30 S270 10 300 14 L300 70 L0 70 Z" fill="url(#gbArea)" />
                  <path d="M0 50 C40 40 60 55 100 35 S170 20 210 30 S270 10 300 14" fill="none" stroke={a} strokeWidth="2.5" />
                </svg>
                <Box sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 0.6 }}>
                  {features.slice(0, 3).map((f, k) => (
                    <Box key={f.title} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, py: 0.6, borderRadius: '10px', backgroundColor: `${pw.ink}08` }}>
                      <Box sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: ['#EF4444', '#F59E0B', '#10B981'][k] }} />
                      <Typography sx={{ flex: 1, fontSize: '0.64rem', fontWeight: 600, color: pw.ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.title}</Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            </Box>
            {badges[0] && (
              <Box sx={{ ...glass, position: 'absolute', top: -14, right: 0, borderRadius: '14px', px: 1.4, py: 0.8, display: 'flex', alignItems: 'center', gap: 0.8 }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill={a}><path d={SECURITY_ICON} /></svg>
                <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, color: pw.ink, fontFamily: font }}>{badges[0]}</Typography>
              </Box>
            )}
            {features[1] && (
              <Box sx={{ ...glass, position: 'absolute', bottom: -16, left: -6, borderRadius: '14px', px: 1.4, py: 0.8, display: 'flex', alignItems: 'center', gap: 0.8, maxWidth: 230 }}>
                <Box sx={{ width: 18, height: 18, borderRadius: '50%', backgroundColor: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="#16A34A"><path d={PW_CHECK} /></svg>
                </Box>
                <Typography sx={{ fontSize: '0.68rem', fontWeight: 600, color: pw.ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{features[1].title}</Typography>
              </Box>
            )}
          </Box>
        </Box>
      )}

      {/* Who it is for: the roles the idea names */}
      {show['how-it-works'] && steps.length > 0 && (
        <Box sx={{ maxWidth: 1080, mx: 'auto', px: 2.5, pb: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography sx={{ fontSize: '0.72rem', color: pw.muted, fontFamily: font, mr: 0.5 }}>Built for</Typography>
          {steps.map(s => (
            <Box key={s.title} sx={{ ...glass, borderRadius: '999px', px: 1.6, py: 0.6, fontSize: '0.74rem', fontWeight: 600, color: pw.ink, fontFamily: font }}>{s.title}</Box>
          ))}
        </Box>
      )}

      {/* Bento features */}
      {show['features'] && features.length > 0 && (
        <Box sx={{ maxWidth: 1080, mx: 'auto', px: 2.5, py: 6 }}>
          <Box sx={{ textAlign: 'center', mb: 4 }}>
            <Box sx={kicker}>Features</Box>
            <Typography sx={{ ...h2, mt: 1.5 }}>{featT.heading || 'Everything you need, in one place.'}</Typography>
            {featT.subtitle && <Typography sx={{ mt: 1.2, fontSize: '0.92rem', color: pw.muted, fontFamily: font }}>{featT.subtitle}</Typography>}
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gridAutoRows: 'minmax(170px, auto)', gap: 2, [narrow]: { gridTemplateColumns: '1fr' } }}>
            {features.map((f, i) => {
              const cell = cells[i] || { c: 1, r: 1 };
              const hero = i === 0;
              return (
                <Box key={f.title + i} sx={{
                  ...glass, p: 2.5, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 2,
                  gridColumn: `span ${cell.c}`, gridRow: `span ${cell.r}`,
                  [narrow]: { gridColumn: 'span 1', gridRow: 'span 1' },
                  ...(hero ? { background: `linear-gradient(150deg, ${a}E6, ${b}D9)`, border: '1px solid rgba(255,255,255,0.4)' } : {}),
                  transition: 'transform 0.25s, box-shadow 0.25s',
                  '&:hover': { transform: 'translateY(-4px)', boxShadow: `0 18px 50px ${a}26` },
                }}>
                  <Box>
                    <Box sx={{ width: 38, height: 38, borderRadius: '12px', mb: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: hero ? 'rgba(255,255,255,0.22)' : `${a}14` }}>
                      <svg width="19" height="19" viewBox="0 0 24 24" fill={hero ? '#fff' : a}><path d={f.icon} /></svg>
                    </Box>
                    <Typography sx={{ fontSize: hero ? '1.3rem' : '1rem', fontWeight: 800, letterSpacing: '-0.01em', color: hero ? '#fff' : pw.ink, fontFamily: font, mb: 0.8 }}>{f.title}</Typography>
                    <Typography sx={{ fontSize: '0.78rem', lineHeight: 1.6, color: hero ? 'rgba(255,255,255,0.85)' : pw.muted, fontFamily: font }}>{f.description}</Typography>
                  </Box>
                  <Box sx={hero ? { p: 1.5, borderRadius: '16px', backgroundColor: `${pw.card}E0` } : {}}>{visual(kindOf[i], i)}</Box>
                </Box>
              );
            })}
            {/* the rest of the idea's features: one row of four, the last one filling the row */}
            {moreFeatures.map((f, i) => {
              const last = i === moreFeatures.length - 1;
              const span = last ? 4 - (i % 4) : 1;
              return (
                <Box key={`more-${i}`} sx={{ ...glass, p: 2.5, gridColumn: `span ${span}`, [narrow]: { gridColumn: 'span 1' } }}>
                  <Typography sx={{ fontSize: '1rem', fontWeight: 800, letterSpacing: '-0.01em', color: pw.ink, fontFamily: font, mb: 0.8 }}>{f.title}</Typography>
                  <Typography sx={{ fontSize: '0.78rem', lineHeight: 1.6, color: pw.muted, fontFamily: font }}>{f.description}</Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}

      {/* How it works: one glass card per role */}
      {show['how-it-works'] && steps.length > 0 && (
        <Box sx={{ maxWidth: 1080, mx: 'auto', px: 2.5, pb: 6 }}>
          <Box sx={{ textAlign: 'center', mb: 4 }}>
            <Box sx={kicker}>How it works</Box>
            <Typography sx={{ ...h2, mt: 1.5 }}>{hiwT.heading || 'How it works'}</Typography>
            {hiwT.subtitle && <Typography sx={{ mt: 1.2, fontSize: '0.92rem', color: pw.muted, fontFamily: font }}>{hiwT.subtitle}</Typography>}
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${steps.length}, 1fr)`, gap: 2, [narrow]: { gridTemplateColumns: '1fr' } }}>
            {steps.map((s, i) => (
              <Box key={i} sx={{ ...glass, p: 2.5 }}>
                <Box sx={{ width: 40, height: 40, borderRadius: '12px', background: `linear-gradient(135deg, ${a}, ${b})`, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontFamily: font, mb: 1.5, boxShadow: `0 8px 20px ${a}40` }}>{i + 1}</Box>
                <Typography sx={{ fontSize: '1rem', fontWeight: 800, color: pw.ink, fontFamily: font, mb: 0.6 }}>{s.title}</Typography>
                <Typography sx={{ fontSize: '0.78rem', lineHeight: 1.6, color: pw.muted, fontFamily: font }}>{s.description}</Typography>
              </Box>
            ))}
          </Box>
          {/* Trust: only what the generated code scaffolds */}
          <Box sx={{ mt: 2, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2, [narrow]: { gridTemplateColumns: '1fr' } }}>
            {[
              [badges[0] || 'Privacy first', 'Built for protected health data'],
              ['Full audit log', 'Every access is recorded'],
              ['Role-based access', 'Each person sees only what their role allows'],
            ].map(([t, d]) => (
              <Box key={t} sx={{ ...glass, borderRadius: '16px', p: 1.8, display: 'flex', alignItems: 'center', gap: 1.4 }}>
                <Box sx={{ width: 32, height: 32, borderRadius: '10px', backgroundColor: `${a}14`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill={a}><path d={SECURITY_ICON} /></svg>
                </Box>
                <Box>
                  <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: pw.ink, fontFamily: font }}>{t}</Typography>
                  <Typography sx={{ fontSize: '0.7rem', color: pw.muted, fontFamily: font }}>{d}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* CTA */}
      {show['cta'] && (
        <Box sx={{ maxWidth: 1080, mx: 'auto', px: 2.5, pb: 6 }}>
          <Box sx={{
            position: 'relative', overflow: 'hidden', borderRadius: '28px', px: 4, py: 6, textAlign: 'center', color: '#fff',
            background: `linear-gradient(135deg, ${a}, ${b})`, boxShadow: `0 24px 60px ${a}40`,
          }}>
            <Box sx={{ position: 'absolute', width: 260, height: 260, borderRadius: '50%', top: -90, right: -60, backgroundColor: 'rgba(255,255,255,0.14)' }} />
            <Box sx={{ position: 'absolute', width: 200, height: 200, borderRadius: '50%', bottom: -90, left: -40, backgroundColor: 'rgba(255,255,255,0.10)' }} />
            <Typography sx={{ position: 'relative', fontSize: 'clamp(24px, 4cqi, 42px)', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1, fontFamily: font }}>{ctaT.heading || 'Ready to get started?'}</Typography>
            {ctaT.subtitle && <Typography sx={{ position: 'relative', mt: 1.5, fontSize: '0.95rem', opacity: 0.9, fontFamily: font }}>{ctaT.subtitle}</Typography>}
            <Box sx={{ position: 'relative', mt: 3, display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Box onClick={() => (window.location.href = '/signup')} sx={{ px: 3, py: 1.3, borderRadius: '14px', backgroundColor: pw.card, color: a, fontWeight: 800, fontSize: '0.9rem', fontFamily: font, cursor: 'pointer' }}>{ctaT.primaryButton || 'Get started'}</Box>
              <Box onClick={() => (window.location.href = '/login')} sx={{ px: 3, py: 1.3, borderRadius: '14px', backgroundColor: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.4)', backdropFilter: 'blur(10px)', color: '#fff', fontWeight: 600, fontSize: '0.9rem', fontFamily: font, cursor: 'pointer' }}>{ctaT.secondaryButton || 'Talk to us'}</Box>
            </Box>
          </Box>
        </Box>
      )}

      {/* Footer */}
      {show['footer'] && (
        <Box sx={{ maxWidth: 1080, mx: 'auto', px: 2.5, pb: 3 }}>
          <Box sx={{ ...glass, borderRadius: '16px', px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
            <Typography sx={{ fontSize: '0.72rem', color: pw.muted, fontFamily: font }}>{(st['footer'] || {}).copyright || `© 2026 ${"DentalEase"}. All rights reserved.`}</Typography>
            <Box sx={{ display: 'flex', gap: 2.5, flexWrap: 'wrap' }}>
              {['Privacy', 'Terms', ...badges, 'Contact'].map(l => (
                <Typography key={l} sx={{ fontSize: '0.72rem', color: pw.muted, fontFamily: font }}>{l}</Typography>
              ))}
            </Box>
          </Box>
        </Box>
      )}
    </Box>
  );
};

/* ── Dispatch ──────────────────────────────────────────── */

const Welcome: React.FC = () => {
  const featureKeys: string[] = ["patient_management", "ehr", "appointment_scheduling", "billing", "prescription_management", "user_management", "session_notes", "treatment_plans", "health_monitoring", "medical_imaging", "discharge_planning", "staff_scheduling", "dental_charting", "dental_imaging", "health_goals", "subscription_billing", "patient_portal", "telemedicine"];

  const { st, show } = useMemo(() => {
    const sections = resolveSections(SECTION_REGISTRY['welcome'] || [], IDEA_WELCOME_TEXTS);
    const vars = { appName: "DentalEase", compliance: compliance.join(', ') };
    const sectionTexts: ST = {};
    const visible: Record<string, boolean> = {};
    sections.forEach(sec => {
      const t: Record<string, string> = {};
      for (const [k, v] of Object.entries(sec.effectiveTexts)) {
        t[k] = resolveTextVars(v, vars);
      }
      sectionTexts[sec.id] = t;
      visible[sec.id] = true;
    });
    return { st: sectionTexts, show: visible };
  }, ["DentalEase", compliance]);

  // Context-aware feature display: only activate when features are provided
  const contextFeatures = useMemo(() => {
    if (featureKeys && featureKeys.length > 0) {
      return getFeatureDisplayForWelcome(featureKeys, 6);
    }
    return undefined;
  }, [featureKeys]);
return <VideoHero st={st} show={show} contextFeatures={contextFeatures} />;
};

export default Welcome;
