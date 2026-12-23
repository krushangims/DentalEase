/**
 * Two things a figure on a tile can say beyond its number, both from the
 * records themselves: which icon its list's own name calls for, and how many
 * of its records came in this week against the week before. Nothing is made
 * up: a list whose records carry no date gets no trend (null), not a guess.
 */
import type SvgIcon from '@mui/material/SvgIcon';
import VideoCallOutlined from '@mui/icons-material/VideoCallOutlined';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import MedicalServicesOutlined from '@mui/icons-material/MedicalServicesOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import MonitorHeartOutlined from '@mui/icons-material/MonitorHeartOutlined';
import TrendingUpOutlined from '@mui/icons-material/TrendingUpOutlined';
import FitnessCenterOutlined from '@mui/icons-material/FitnessCenterOutlined';
import HealingOutlined from '@mui/icons-material/HealingOutlined';
import MedicationOutlined from '@mui/icons-material/MedicationOutlined';
import ScienceOutlined from '@mui/icons-material/ScienceOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import NotificationsOutlined from '@mui/icons-material/NotificationsOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import FolderOpenOutlined from '@mui/icons-material/FolderOpenOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import BuildOutlined from '@mui/icons-material/BuildOutlined';
import SyncAltOutlined from '@mui/icons-material/SyncAltOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import CardMembershipOutlined from '@mui/icons-material/CardMembershipOutlined';
import ForumOutlined from '@mui/icons-material/ForumOutlined';
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';

/** An icon component of @mui/icons-material. */
export type SvgIconComponent = typeof SvgIcon;

// First match wins, so the narrower words come first ("Audit Logs" is about
// compliance before it is a log; "Teleconsultations" are calls).
const LIST_ICONS: [RegExp, SvgIconComponent][] = [
  // screens beyond the lists (PageTitle, 2026-12-07): each its own icon, not the folder
  [/fhir|hl7|interop|integrat|export|sync/, SyncAltOutlined],
  [/equipment|asset|device|maintenan|calibrat|machine/, BuildOutlined],
  [/subscri|membership|member.?plan/, CardMembershipOutlined],
  [/notice|notif|remind|alert/, NotificationsOutlined],
  [/message|chat|conversation|inbox/, ForumOutlined],
  [/assistant|\bbot\b|copilot/, SmartToyOutlined],
  [/working.?hours|hours|shift|roster|availab/, ScheduleOutlined],
  [/setting|preference/, SettingsOutlined],
  [/help|faq|support/, HelpOutlineOutlined],
  [/consent|privacy|audit|complian|security|access|permission/, VerifiedUserOutlined],
  [/video|tele/, VideoCallOutlined],
  [/appointment|consult|visit|session|booking|schedul|calendar/, EventAvailableOutlined],
  [/doctor|provider|practitioner|clinician|physician|specialist|nurse|staff|therapist|carer/, MedicalServicesOutlined],
  [/patient|client|member|resident|person|people|user|customer|donor|famil|student/, PeopleAltOutlined],
  [/x-?ray|scan|imag|upload|file|document|report|record/, DescriptionOutlined],
  [/assess|analys|\bai\b|insight|predict|diagnos/, InsightsOutlined],
  [/pain|mobility|vital|symptom|reading|monitor|heart|log/, MonitorHeartOutlined],
  [/recover|progress|goal|trend|milestone/, TrendingUpOutlined],
  [/exercise|physio|rehab|fitness|activit|workout/, FitnessCenterOutlined],
  [/recommend|care|plan|treatment|therap/, HealingOutlined],
  [/prescri|medic|drug|pharm|dose/, MedicationOutlined],
  [/lab|test|sample|specimen|result/, ScienceOutlined],
  [/invoice|bill|payment|claim|insur|price|order/, ReceiptLongOutlined],
  [/message|chat|notif|alert|remind/, NotificationsOutlined],
  [/inventor|stock|product|item|supply/, Inventory2Outlined],
];

const STATE_ICONS: [RegExp, SvgIconComponent][] = [
  [/inactive|archiv|supersed/, LabelOutlined],
  [/cancel|reject|declin|fail|denied|expired|overdue|no.?show|critical|urgent|setback|withdraw|suspend/, ErrorOutline],
  [/pending|wait|request|schedul|progress|draft|uploaded|hold|delay|(in|under|for) review/, HourglassEmptyOutlined],
  [/complet|done|approv|confirm|verif|resolv|achiev|paid|active|grant|success|on.?track|discharg|reviewed/, CheckCircleOutline],
];

const pick = (table: [RegExp, SvgIconComponent][], text: string, fallback: SvgIconComponent): SvgIconComponent => {
  const t = String(text || '').toLowerCase().replace(/[_-]+/g, ' ');
  return (table.find(([re]) => re.test(t)) || [null, fallback])[1];
};

/** The icon a list's own name (its key and label) calls for; a folder when none does. */
export const iconFor = (text: string): SvgIconComponent => pick(LIST_ICONS, text, FolderOpenOutlined);
/** The icon of a state: done, waiting or gone wrong; a tag when it is none of them. */
export const stateIconFor = (state: string): SvgIconComponent => pick(STATE_ICONS, state, LabelOutlined);

const dated = (v: any): boolean => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean'
  && !isNaN(new Date(v).getTime());

/** The field that says when a record came in: created_at, else the page's
 * own main date, else the first date-like field the records carry. */
export const dateKeyOf = (rows: any[], preferred?: string): string | undefined => {
  const has = (k: string) => rows.some(r => dated(r?.[k]));
  if (has('created_at')) return 'created_at';
  if (preferred && has(preferred)) return preferred;
  const sample = rows.find(r => r && typeof r === 'object') || {};
  return ['createdAt', 'submitted_at', 'uploaded_at', 'recorded_at', 'logged_at', 'date', 'timestamp',
          ...Object.keys(sample).filter(k => /(_at|_date|_on)$/.test(k) && !/updat|delet|modif|expir|end|birth/.test(k))]
    .find(has);
};

export interface Trend { now: number; before: number }

const DAY = 24 * 60 * 60 * 1000;

/** How many of these records came in during the last 7 days, and the 7 before.
 * null when none of them says when it came in. */
export const trendOf = (rows: any[] | undefined, preferred?: string): Trend | null => {
  if (!rows || rows.length === 0) return null;
  const key = dateKeyOf(rows, preferred);
  if (!key) return null;
  const t = Date.now();
  let now = 0;
  let before = 0;
  rows.forEach(r => {
    const d = new Date(r?.[key]).getTime();
    if (isNaN(d) || d > t) return;
    if (d > t - 7 * DAY) now += 1;
    else if (d > t - 14 * DAY) before += 1;
  });
  return { now, before };
};
