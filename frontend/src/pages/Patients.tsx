import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Button, TextField, Dialog, DialogTitle, DialogContent, DialogActions,
  DialogContentText, IconButton, Paper, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, InputAdornment, CircularProgress,
  FormControl, InputLabel, Select, MenuItem, FormHelperText, Autocomplete, useMediaQuery,
  FormControlLabel, Switch, Chip, Avatar,
} from '@mui/material';
import { Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon, Search as SearchIcon,
         Inbox as InboxIcon } from '@mui/icons-material';
import { Visibility as ViewIcon, Description as DocIcon, Science as ScienceIcon, Image as ImageIcon,
         Medication as MedicationIcon, Assignment as AssignmentIcon, ReceiptLong as ReceiptIcon,
         Vaccines as VaccinesIcon, StickyNote2 as NoteIcon, Event as EventIcon,
         PersonOutline as PersonOutlineIcon } from '@mui/icons-material';
import { useAppTheme } from '../hooks/useAppTheme';
import { useToast } from '../components/ToastProvider';
import StatusChip from '../components/StatusChip';
import api from '../api';
import { loadSession, canWrite, isStaff } from '../auth/session';
import { canWriteResource } from '../auth/resourceAccess';
// The look of the preview's feature pages, shared by every list page.
import RecordSummary from '../design/RecordSummary';
import { recordCardSx, recordHeadingSx, recordToolbarSx, recordAddSx, recordTableSx, recordTableWrapSx } from '../design/recordStyles';
import { recordHeaderSx, recordSubtitleSx } from '../design/recordStyles';
import { iconFor } from '../design/recordInsights';

// the list's own icon, from its name (design/recordInsights)
const PageIcon = iconFor("Dental Patients");
import { TitleCell } from '../design/RecordCells';
import type { Patient } from '../types/blueprint';

// The name of the thing a foreign key points at, under whichever shape the
// backend returns it — a flat `client_name`, a nested object, or first and
// last name apart. Falls back to the id, which at least matches another
// screen; a blank column says nothing at all.
const refLabel = (row: any, stem: string, opts?: RefOption[]): string => {
  const o = row?.[stem];
  const parts = [o?.first_name, o?.last_name].filter(Boolean).join(' ');
  const name = row?.[stem + '_name'] ?? row?.[stem + '_title'] ?? o?.name ?? o?.full_name ?? o?.title
    ?? (parts || undefined);
  if (name) return String(name);
  const id = row?.[stem + '_id'];
  if (id === null || id === undefined || id === '') return '—';
  // The record the key points at, from the list this page already loaded
  // for its dropdown, before falling back to the bare id.
  // A key may also hold the record's own code (`patient_id` on a patient)
  // or its account (`user_id`): the owner keys point at the account.
  const hit = (opts || []).find(x => x.value === String(id))
    ?? (opts || []).find(x => (x.keys || []).includes(String(id)));
  return hit ? hit.label : String(id);
};

type RefOption = { value: string; label: string; keys?: string[] };

// How a record introduces itself in a dropdown.
const optionLabel = (o: any): string => {
  const parts = [o?.first_name, o?.last_name].filter(Boolean).join(' ');
  return String(o?.full_name ?? (parts || undefined) ?? o?.name ?? o?.title
    ?? o?.email ?? o?.id ?? '');
};

// "2026-10-12T10:00:00" is for a machine. A date-only value is read in UTC
// so it does not slip to the previous day west of Greenwich.
const fmtDate = (v: any): string => {
  if (v === null || v === undefined || v === '') return '—';
  const d = new Date(v);
  if (isNaN(d.getTime())) return String(v);
  const hasTime = /T\d|\d:\d/.test(String(v));
  return hasTime
    ? d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
};

// field -> the list endpoint of the records it points at
const REF_SOURCES: Record<string, string> = {};

type Row = Patient & { id?: number | string; [k: string]: any };

const REQUIRED_FIELDS: string[] = ["first_name", "last_name", "date_of_birth", "gender", "phone"];

// the field holding a record's state, for the figures above the list
const STATUS_FIELD: string | undefined = "status";

// the record's main date, for the figures' week-on-week line when it has no created_at
const DATE_FIELD: string | undefined = undefined;

// the states a record can be in, so the figures show them at 0 before any record exists
const STATES: string[] = ["Active", "New", "Inactive", "Archived"];

// How this list is drawn on a wider screen, from what it holds (_crud_layout):
// 'table', 'cards' (plans, programmes, services), 'timeline' (logs, notes,
// sessions), 'board' (requests, orders, referrals, registrations by their
// state), 'split' (a people list beside the chosen person), 'profiles' (a hub
// of profile cards) or 'gallery' (records, documents, reports).
const LAYOUT: string = 'split';

// a document's own kind field, when the record keeps one (gallery)
const TYPE_FIELD: string | undefined = undefined;
// the kind a document reads as from its own title, when it keeps no kind field
const DOC_KINDS: [RegExp, string][] = [
  [/x.?ray|mri|\bct\b|scan|imaging|ultrasound|radiolog|mammo/i, 'Imaging'],
  [/\blab\b|blood|test|panel|culture|urine|biops|patholog/i, 'Lab result'],
  [/prescri|\brx\b|medicat/i, 'Prescription'],
  [/vaccin|immuni/i, 'Immunisation'],
  [/invoice|bill|receipt|insurance|claim/i, 'Billing'],
  [/consent|waiver|\bform\b/i, 'Form'],
  [/discharge|summary|report|letter|referral|certificat/i, 'Report'],
  [/note|visit|consult|progress|assessment/i, 'Clinical note'],
];
const kindIcon = (kind: string) => {
  const k = kind.toLowerCase();
  return /imag|scan|x.?ray|mri|radiolog|photo/.test(k) ? ImageIcon
    : /lab|test|blood|patholog/.test(k) ? ScienceIcon
    : /prescri|medic|\brx\b/.test(k) ? MedicationIcon
    : /vaccin|immuni/.test(k) ? VaccinesIcon
    : /bill|invoice|receipt|insur|claim/.test(k) ? ReceiptIcon
    : /form|consent|report|summary|letter|certific/.test(k) ? AssignmentIcon
    : /note|visit|consult|progress/.test(k) ? NoteIcon
    : DocIcon;
};

const Patients: React.FC = () => {
  const theme = useAppTheme();
  const showToast = useToast();
  const isPhone = useMediaQuery('(max-width:600px)');
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [form, setForm] = useState<Row>(({ first_name: "", last_name: "", date_of_birth: "", gender: "", phone: "", email: "", address: "", insurance_provider: "", insurance_number: "", status: "Active" } as Row));
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState(false);
  // The split, profile and gallery layouts: a view-only filter of the rows
  // already loaded, the record shown beside the list, the record opened to read.
  const [chipPick, setChipPick] = useState('');
  const [selKey, setSelKey] = useState<any>(null);
  const [viewing, setViewing] = useState<any>(null);

  // Options for every field that points at another record. Loaded once:
  // they fill the dropdowns and name the record in the table.
  const [refOptions, setRefOptions] = useState<Record<string, RefOption[]>>({});
  // One literal call per linked field, so the endpoint reader — and the
  // enrichment check that relies on it — can see every URL this page calls.
  // A loop over REF_SOURCES hid each URL behind a variable: 9 "unresolved" calls and
  // two enriched pages reverted (healthcare_marketplace99978858).
  const takeOptions = (field: string) => (r: any) => {
    const d = r?.data;
    const arr = Array.isArray(d) ? d
      : Array.isArray(d?.items) ? d.items
      : Array.isArray(d?.results) ? d.results
      : Array.isArray(d?.data) ? d.data : [];
    setRefOptions(prev => ({ ...prev, [field]: arr
      .filter((o: any) => o && o.id !== undefined && o.id !== null)
      .map((o: any) => ({ value: String(o.id), label: optionLabel(o),
        keys: [o[field], o.user_id].filter((k: any) => k !== undefined && k !== null && k !== '').map(String) })) }));
  };
  useEffect(() => {
    // no linked fields
  }, []);

  // Tolerant to the four common response shapes:
  //   [...]                    → use as-is
  //   { items: [...] }         → Pydantic/FastAPI paginated
  //   { results: [...] }       → DRF-style
  //   { data: [...] }          → wrapper-style
  // On error (404/500/network): logs the failure to console and shows
  // an empty state — no silent "0 rows" masking a missing endpoint.
  const [loadError, setLoadError] = useState<string | null>(null);
  // Server-side query, not a client-side filter.
  //
  // This page used to fetch every row and filter in the browser. Measured
  // across a real build, 0 of 27 pages sent a single query param and 10 pulled
  // the whole table — which does not scale, and sends the entire dataset to the
  // client so the client can throw most of it away. For PHI that is the
  // opposite of minimum-necessary access.
  //
  // `total` comes back only from a paginated response; when the backend answers
  // with a plain array the page still works, it simply has one page of results.
  const [total, setTotal] = useState<number | null>(null);
  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params: Record<string, any> = { page, limit };
      if (search) params.search = search;
      if (dateFrom) params.from = dateFrom;
      if (dateTo) params.to = dateTo;
      if (statusFilter) params.status = statusFilter;
      if (sortBy) { params.sort = sortBy; params.order = sortOrder; }
      const r = await api.get('/api/patients', { params });
      const d = r?.data;
      setTotal(typeof d?.total === 'number' ? d.total : null);
      const arr = Array.isArray(d) ? d
        : Array.isArray(d?.items) ? d.items
        : Array.isArray(d?.results) ? d.results
        : Array.isArray(d?.data) ? d.data
        : [];
      setRows(arr);
    } catch (err: any) {
      console.error('[Dental Patients] load failed:', err?.response?.status, err?.message);
      setRows([]);
      setLoadError(
        err?.response?.status === 404
          ? 'Endpoint not available'
          : err?.response?.data?.detail || err?.message || 'Failed to load'
      );
    } finally {
      setLoading(false);
    }
  };

  // Refetch when any query input changes. Mount-only meant the filters were
  // decoration: typing in the search box changed state and nothing asked the
  // server again.
  //
  // Debounced so a search does not fire a request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => { load(); }, search ? 300 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, page, dateFrom, dateTo, statusFilter, sortBy, sortOrder]);

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    for (const field of REQUIRED_FIELDS) {
      const value = form[field];
      if (value === undefined || value === null || value === '' ||
          (typeof value === 'string' && value.trim() === '')) {
        errors[field] = 'This field is required';
      }
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // A read-only role (an auditor) sees the records and nothing to change
  // them with. The backend refuses the write as well; this stops offering it.
  const [canEdit, setCanEdit] = useState(true);
  useEffect(() => { loadSession().then(s => setCanEdit(canWrite(s.role))); }, []);
  useEffect(() => { loadSession().then(s => { if (!canWriteResource(s.role, "Dental Patients")) setCanEdit(false); }); }, []);

  const handleAdd = () => {
    setEditingId(null);
    setForm(({ first_name: "", last_name: "", date_of_birth: "", gender: "", phone: "", email: "", address: "", insurance_provider: "", insurance_number: "", status: "Active" } as Row));
    setFormErrors({});
    setDialogOpen(true);
  };

  const handleEdit = (row: Row) => {
    setEditingId(row.id ?? null);
    setForm({ ...({ first_name: "", last_name: "", date_of_birth: "", gender: "", phone: "", email: "", address: "", insurance_provider: "", insurance_number: "", status: "Active" } as Row), ...row });
    setFormErrors({});
    setDialogOpen(true);
  };

  const handleDeleteRequest = (row: Row) => {
    if (!row.id) return;
    setConfirmDelete(row);
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmDelete?.id) return;
    setDeleting(true);
    try {
      await api.delete('/api/patients/' + confirmDelete.id);
      showToast('Dental Patient deleted', 'success');
      load();
    } catch {
      showToast('Delete failed. Please try again.', 'error');
    } finally {
      setDeleting(false);
      setConfirmDelete(null);
    }
  };

  // The record's AI fields (§16 3.3): the assistant drafts them into this
  // form from the record's other facts; nothing is kept until Save. Only when
  // the app has the assistant (the idea asked for AI) and for staff.
  const AI_DRAFT_FIELDS: string[] = [];
  const [aiOn, setAiOn] = useState(false);
  const [drafting, setDrafting] = useState(false);
  useEffect(() => {
    if (!AI_DRAFT_FIELDS.length) return;
    // staff only, as the assistant's API (a customer's draft would be refused)
    loadSession().then(s => {
      if (!isStaff(s.role)) return;
      api.get('/api/assist/status').then(() => setAiOn(true)).catch(() => setAiOn(false));
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const draftWithAi = async () => {
    if (editingId == null) return;
    setDrafting(true);
    try {
      const r = await api.post('/api/assist/draft-fields', { resource: 'Dental Patients', record_id: String(editingId) });
      const got = (r.data && r.data.fields) || {};
      if (Object.keys(got).length) setForm((prev: any) => ({ ...prev, ...got }));
      showToast((r.data && r.data.note) || 'Nothing was drafted.', Object.keys(got).length ? 'success' : 'info');
    } catch {
      showToast('The AI draft is not available right now.', 'error');
    } finally {
      setDrafting(false);
    }
  };

  const handleSave = async () => {
    if (!validateForm()) {
      showToast('Please fix the errors in the form', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingId != null) {
        await api.put('/api/patients/' + editingId, form);
        showToast('Dental Patient updated', 'success');
      } else {
        await api.post('/api/patients', form);
        showToast('Dental Patient created', 'success');
      }
      setDialogOpen(false);
      load();
    } catch {
      showToast('Save failed. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // The server has already applied search, filters, sort and paging, so there
  // is nothing left to filter here. Kept as a named value because the table
  // below reads it, and because re-filtering server-filtered rows would hide
  // a backend that ignored the params.
  const filteredRows = rows;

  // One record as a card, for the cards, timeline and board layouts (LAYOUT).
  const recordCard = (row: any, idx: number) => (
    <Paper key={row.id ?? idx} elevation={0}
           sx={{ p: 2, borderRadius: theme.borderRadius + 'px', border: `1px solid ${theme.border}`,
                 bgcolor: theme.surface, minWidth: 0, transition: 'box-shadow .2s',
                 '&:hover': { boxShadow: '0 8px 24px rgba(15,23,42,0.08)' } }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, color: theme.text }}>{row.last_name ?? "—"}</Typography>
                  <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>First Name: {row.first_name ?? "—"}</Typography>
                  <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>Date of Birth: {fmtDate(row.date_of_birth)}</Typography>
                  <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>Phone: {row.phone ?? "—"}</Typography>
                  <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>Insurance Provider: {row.insurance_provider ?? "—"}</Typography>
                  <Box sx={{ mt: 0.75 }}><StatusChip status={String(row.status ?? "")} /></Box>
        </Box>
        {canEdit && <Box sx={{ display: 'flex', flexShrink: 0 }}>
          <IconButton aria-label="edit" size="small" onClick={() => handleEdit(row)} title="Edit">
            <EditIcon fontSize="small" />
          </IconButton>
          <IconButton aria-label="delete" size="small" onClick={() => handleDeleteRequest(row)} title="Delete" color="error">
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Box>}
      </Box>
    </Paper>
  );
  // The field a record's state is kept in: the blueprint's, else one the rows carry.
  const firstRow: any = rows.length && rows[0] && typeof rows[0] === 'object' ? rows[0] : null;
  const stateKey: string | undefined = STATUS_FIELD
    ?? (firstRow ? Object.keys(firstRow).find(k => /(^|_)(status|state|stage)$/i.test(k)) : undefined);
  const stateOf = (row: any): string => (stateKey ? String(row?.[stateKey] ?? '') : '');
  // How a record names itself, as text (initials, list rows, headings).
  const titleOf = (row: any): string => {
    const v: any = [row.first_name, row.last_name].filter(Boolean).join(' ');
    return v === null || v === undefined || v === '—' ? '' : String(v);
  };
  const subOf = (row: any): string => {
    const v: any = fmtDate(row.date_of_birth);
    return v === null || v === undefined || v === '—' || typeof v === 'object' ? '' : String(v);
  };
  const authorOf = (row: any): string => {
    const v: any = row.insurance_provider;
    return v === null || v === undefined || v === '—' || typeof v === 'object' ? '' : String(v);
  };
  const initialsOf = (row: any): string => {
    const parts = titleOf(row).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '#';
    return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] || '' : '')).toUpperCase();
  };
  // The theme's own colours, one per name, so a person keeps theirs on every visit.
  const tones: string[] = [theme.primary, theme.secondary, theme.info, theme.success, theme.warning]
    .filter((c: any) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c));
  if (!tones.length) tones.push(theme.primary);
  const toneOf = (s: string): string => {
    let h = 0;
    s.split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) | 0; });
    return tones[Math.abs(h) % tones.length];
  };
  const kindOf = (row: any): string => {
    const own = TYPE_FIELD ? String(row?.[TYPE_FIELD] ?? '').trim() : '';
    if (own) return own.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
    const text = titleOf(row);
    const hit = DOC_KINDS.find(([re]) => re.test(text));
    return hit ? hit[1] : 'Document';
  };
  // the chips above a split list (states) or a gallery (kinds), each with its count
  const chipOf = (row: any): string => (LAYOUT === 'gallery' ? kindOf(row) : stateOf(row));
  const chipValues: string[] = LAYOUT === 'gallery' || (LAYOUT === 'split' && stateKey)
    ? Array.from(new Set(filteredRows.map(chipOf).filter(Boolean)))
    : [];
  const chipOn = chipValues.includes(chipPick) ? chipPick : '';
  const shownRows: any[] = chipOn ? filteredRows.filter(r => chipOf(r) === chipOn) : filteredRows;
  const rowKey = (row: any, idx: number) => row?.id ?? '#' + idx;
  const selected: any = shownRows.find((r, i) => rowKey(r, i) === selKey) ?? shownRows[0];
  const chipSx = (on: boolean) => ({
    fontWeight: 600, fontFamily: theme.fontFamily, borderRadius: '999px', textTransform: 'capitalize',
    border: `1px solid ${on ? theme.primary : theme.border}`,
    bgcolor: on ? theme.primary + '14' : theme.surface, color: on ? theme.primary : theme.textSecondary,
    '&:hover': { bgcolor: theme.primary + '1F' },
  } as const);
  const chipRow = chipValues.length > 0 && (
    <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
      {['', ...chipValues].map(v => (
        <Chip key={v || 'all'} size="small" onClick={() => setChipPick(v)} sx={chipSx(chipOn === v)}
              label={(v ? v.replace(/_/g, ' ') : 'All') + ' · '
                     + (v ? filteredRows.filter(r => chipOf(r) === v).length : filteredRows.length)} />
      ))}
    </Box>
  );
  const avatarSx = (tone: string, size: number) => ({
    width: size, height: size, fontSize: size > 48 ? '1.15rem' : '0.85rem', fontWeight: 700, color: tone,
    background: `linear-gradient(135deg, ${tone}2E, ${tone}0F), ${theme.surface}`, border: `1px solid ${tone}33`,
  } as const);
  const detailCellSx = { minWidth: 0, py: 1.25, borderBottom: `1px solid ${theme.border}` } as const;
  const detailLabelSx = { fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase',
                          color: theme.textSecondary, fontFamily: theme.fontFamily, mb: 0.4 } as const;
  const detailValueSx = { fontSize: '0.92rem', color: theme.text, fontFamily: theme.fontFamily, wordBreak: 'break-word' } as const;
  const keyRowSx = { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1.5, minWidth: 0 } as const;
  const keyLabelSx = { fontSize: '0.78rem', color: theme.textSecondary, flexShrink: 0 } as const;
  const keyValueSx = { fontSize: '0.82rem', fontWeight: 600, color: theme.text, minWidth: 0, textAlign: 'right',
                       overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;
  // A record's fields as label / value rows (the split view's detail, Open).
  const detailRows = (row: any) => (
    <Box sx={{ display: 'grid', columnGap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
          <Box sx={detailCellSx}><Typography sx={detailLabelSx}>Date of Birth</Typography><Box sx={detailValueSx}>{fmtDate(row.date_of_birth)}</Box></Box>
          <Box sx={detailCellSx}><Typography sx={detailLabelSx}>Phone</Typography><Box sx={detailValueSx}>{row.phone ?? "—"}</Box></Box>
          <Box sx={detailCellSx}><Typography sx={detailLabelSx}>Insurance Provider</Typography><Box sx={detailValueSx}>{row.insurance_provider ?? "—"}</Box></Box>
          <Box sx={detailCellSx}><Typography sx={detailLabelSx}>Status</Typography><Box sx={detailValueSx}><StatusChip status={String(row.status ?? "")} /></Box></Box>
          <Box sx={detailCellSx}><Typography sx={detailLabelSx}>Gender</Typography><Box sx={detailValueSx}>{row.gender ?? "—"}</Box></Box>
          <Box sx={detailCellSx}><Typography sx={detailLabelSx}>Email</Typography><Box sx={detailValueSx}>{row.email ?? "—"}</Box></Box>
          <Box sx={detailCellSx}><Typography sx={detailLabelSx}>Address</Typography><Box sx={detailValueSx}>{row.address ?? "—"}</Box></Box>
          <Box sx={detailCellSx}><Typography sx={detailLabelSx}>Insurance Number</Typography><Box sx={detailValueSx}>{row.insurance_number ?? "—"}</Box></Box>
    </Box>
  );
  // The board's columns: grouped by the record's state (the app's own states
  // first, then any other the rows hold), else by the month of its date.
  const monthOf = (v: any): string => {
    if (v === null || v === undefined || v === '') return '';
    const d = new Date(v);
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  };
  const boardGroupOf = (row: any): string => (stateKey ? stateOf(row) : DATE_FIELD ? monthOf(row?.[DATE_FIELD]) : '');
  const boardSeen: string[] = Array.from(new Set(filteredRows.map(boardGroupOf)));
  const boardColumns: string[] = stateKey && stateKey === STATUS_FIELD && STATES.length
    ? [...STATES, ...boardSeen.filter(s => !STATES.includes(s))]
    : boardSeen;
  const boardEmptyName = stateKey ? 'No status' : DATE_FIELD ? 'No date' : 'All Dental Patients';
  const noMatch = !loading && filteredRows.length === 0 && rows.length > 0 && (
    <Typography sx={{ py: 4, textAlign: 'center', color: theme.textSecondary, gridColumn: '1 / -1' }}>
      No results match your search.
    </Typography>
  );
  const spinner = loading && (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 4, gridColumn: '1 / -1' }}><CircularProgress size={24} /></Box>
  );

  return (
    <Box sx={{ p: 3, bgcolor: theme.background, minHeight: '100vh', fontFamily: theme.fontFamily }}>
      {/* Laid out as the dashboard is: the heading and one muted line on the
          left, "+ Add" on the right, the figures counted from the records,
          then one white card holding the search and the list. */}
      <Box sx={recordHeaderSx}>
        <Box sx={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: 1.75 }}>
          {/* the list's own icon on a tint of the theme's colour, as the designed pages draw it */}
          <Box aria-hidden sx={{ width: 48, height: 48, borderRadius: '14px', flexShrink: 0, display: 'flex',
                                 alignItems: 'center', justifyContent: 'center', color: theme.primary,
                                 background: `linear-gradient(135deg, ${theme.primary}24, ${theme.primary}0A)`,
                                 border: `1px solid ${theme.primary}22` }}>
            <PageIcon sx={{ fontSize: 26 }} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography component="h1" variant="h5" sx={recordHeadingSx(theme)}>
              Dental Patients
            </Typography>
            <Typography sx={recordSubtitleSx(theme)}>
              {canEdit ? 'Find, add and update Dental Patients in one place.' : 'Find and review Dental Patients in one place.'}
            </Typography>
          </Box>
        </Box>
        {canEdit && <Button variant="contained" startIcon={<AddIcon />} onClick={handleAdd}
                sx={{ ...recordAddSx(theme), flexShrink: 0 }}>
          Add Dental Patient
        </Button>}
      </Box>

      {/* figures and chart on every list, a new empty one too (owner 2026-12-07: no bare tables) */}
      {!loading && !loadError && (
        <RecordSummary theme={theme} rows={rows} total={total} statusField={STATUS_FIELD}
                       resource="Dental Patients" dateField={DATE_FIELD} states={STATES}
                       narrowed={!!(search || statusFilter || dateFrom || dateTo)} />
      )}

      <Box sx={recordCardSx(theme)}>
      <Box sx={recordToolbarSx(theme)}>
        {/* the split view keeps its search above its own list */}
        {LAYOUT !== 'split' && <TextField size="small" sx={{ flex: 1, maxWidth: 300 }}
          placeholder="Search Dental Patients..."
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} />}
        {!loading && !loadError && (
          <Typography sx={{ fontSize: '0.75rem', color: theme.textSecondary, fontFamily: theme.fontFamily, ml: 'auto', mr: 1 }}>
            {total ?? rows.length} {(total ?? rows.length) === 1 ? <>result</> : <>results</>}
          </Typography>
        )}
      </Box>

      {/* A failed load is not an empty list. Rendering "no records yet" for a
          request that never succeeded tells the user the opposite of what
          happened, and hides the outage: a generated page did exactly that
          and only a reviewer reading the source noticed. */}
      {!loading && loadError ? (
        <Paper elevation={0} sx={{ p: 6, textAlign: 'center', bgcolor: theme.surface }}>
          <Typography component="h2" variant="h6" sx={{ fontWeight: 600, color: theme.text, mb: 1 }}>
            The request failed
          </Typography>
          <Typography sx={{ color: theme.textSecondary, mb: 3 }}>{loadError}</Typography>
          <Button variant="outlined" onClick={() => { setLoadError(null); load(); }}
                  sx={{ textTransform: 'none', fontWeight: 600, borderColor: theme.border,
                        color: theme.text }}>
            Try again
          </Button>
        </Paper>
      ) : null}

      {/* Empty state when no rows at all (pre-search) */}
      {!loading && !loadError && rows.length === 0 ? (
        <Paper elevation={0} sx={{ p: { xs: 4, md: 6 }, textAlign: 'center', bgcolor: theme.surface }}>
          <Box aria-hidden sx={{ width: 72, height: 72, mx: 'auto', mb: 2, borderRadius: '50%', display: 'flex',
                                 alignItems: 'center', justifyContent: 'center', color: theme.primary,
                                 background: `radial-gradient(circle at 30% 30%, ${theme.primary}2E, ${theme.primary}0D)` }}>
            <PageIcon sx={{ fontSize: 34 }} />
          </Box>
          <Typography component="h2" variant="h6" sx={{ fontWeight: 600, color: theme.text, mb: 1 }}>
            No Dental Patients yet
          </Typography>
          <Typography sx={{ color: theme.textSecondary, mb: 3 }}>
            Get started by adding your first Dental Patient.
          </Typography>
          {canEdit && <Button variant="contained" startIcon={<AddIcon />} onClick={handleAdd}
                  sx={{ bgcolor: theme.primary, textTransform: 'none', fontWeight: 600,
                        '&:hover': { bgcolor: theme.primary, opacity: 0.9 } }}>
            Add Dental Patient
          </Button>}
        </Paper>
      ) : loadError ? null : isPhone && !['split', 'profiles', 'gallery'].includes(LAYOUT) ? (
        /* the phone's card list; the split, profile and gallery layouts stack on a phone themselves */
        <Box sx={{ p: 1.5 }}>
          {loading && <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>}
          {!loading && filteredRows.map((row, idx) => (
            <Paper key={row.id ?? idx} sx={{ p: 2, mb: 1.5, borderRadius: theme.borderRadius + 'px',
                                              border: `1px solid ${theme.border}`, bgcolor: theme.surface }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600, color: theme.text }}>{row.last_name ?? "—"}</Typography>
                  <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>First Name: {row.first_name ?? "—"}</Typography>
                  <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>Date of Birth: {fmtDate(row.date_of_birth)}</Typography>
                  <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>Phone: {row.phone ?? "—"}</Typography>
                  <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>Insurance Provider: {row.insurance_provider ?? "—"}</Typography>
                  <Box sx={{ mt: 0.75 }}><StatusChip status={String(row.status ?? "")} /></Box>
                </Box>
                {canEdit && <>
                <IconButton aria-label="edit" size="small" onClick={() => handleEdit(row)} title="Edit">
                  <EditIcon fontSize="small" />
                </IconButton>
                <IconButton aria-label="delete" size="small" onClick={() => handleDeleteRequest(row)}
                            title="Delete" color="error">
                  <DeleteIcon fontSize="small" />
                </IconButton>
                </>}
              </Box>
            </Paper>
          ))}
        </Box>
      ) : LAYOUT === 'split' ? (
        /* People: the list on the left, the chosen person on the right; a phone stacks them. */
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(260px, 340px) minmax(0, 1fr)' } }}>
          <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column',
                     borderRight: { md: `1px solid ${theme.border}` },
                     borderBottom: { xs: `1px solid ${theme.border}`, md: 'none' } }}>
            <Box sx={{ p: 2, pb: 1.25, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              <TextField size="small" fullWidth placeholder="Search Dental Patients..." value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} />
              {chipRow}
            </Box>
            <Box sx={{ overflowY: 'auto', maxHeight: { xs: 320, md: 620 }, px: 1, pb: 1.25 }}>
              {spinner}
              {noMatch}
              {!loading && shownRows.map((row: any, idx: number) => {
                const on = selected === row;
                const tone = toneOf(titleOf(row));
                return (
                  <Box key={rowKey(row, idx)} role="button" tabIndex={0} aria-pressed={on}
                       onClick={() => setSelKey(rowKey(row, idx))}
                       onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelKey(rowKey(row, idx)); } }}
                       sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.25, mb: 0.5, borderRadius: '12px',
                             cursor: 'pointer', outline: 'none', transition: 'background-color .15s',
                             bgcolor: on ? theme.primary + '10' : 'transparent',
                             border: `1px solid ${on ? theme.primary + '33' : 'transparent'}`,
                             '&:hover, &:focus-visible': { bgcolor: on ? theme.primary + '14' : (theme.surfaceAlt || theme.background) } }}>
                    <Avatar sx={avatarSx(tone, 40)}>{initialsOf(row)}</Avatar>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.9rem', color: theme.text }}>{titleOf(row) || '—'}</Typography>
                      {subOf(row) && <Typography noWrap sx={{ fontSize: '0.78rem', color: theme.textSecondary }}>{subOf(row)}</Typography>}
                    </Box>
                    {stateOf(row) && <Box aria-hidden title={stateOf(row)}
                      sx={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, bgcolor: toneOf(stateOf(row)) }} />}
                  </Box>
                );
              })}
            </Box>
          </Box>
          <Box sx={{ p: { xs: 2, md: 3 }, minWidth: 0 }}>
            {!loading && selected ? (
              <>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', pb: 2.25, mb: 0.5,
                           borderBottom: `1px solid ${theme.border}` }}>
                  <Avatar sx={avatarSx(toneOf(titleOf(selected)), 64)}>{initialsOf(selected)}</Avatar>
                  <Box sx={{ minWidth: 0, flex: '1 1 200px' }}>
                    <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.25rem', color: theme.text,
                                                      lineHeight: 1.25, wordBreak: 'break-word' }}>
                      {titleOf(selected) || '—'}
                    </Typography>
                    {subOf(selected) && <Typography sx={{ fontSize: '0.88rem', color: theme.textSecondary, mt: 0.25 }}>{subOf(selected)}</Typography>}
                    {stateOf(selected) && <Box sx={{ mt: 0.75 }}><StatusChip status={stateOf(selected)} /></Box>}
                  </Box>
                  {canEdit && <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    <Button size="small" variant="outlined" startIcon={<EditIcon fontSize="small" />} onClick={() => handleEdit(selected)}
                            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '10px', borderColor: theme.border, color: theme.text }}>
                      Edit
                    </Button>
                    <Button size="small" color="error" startIcon={<DeleteIcon fontSize="small" />} onClick={() => handleDeleteRequest(selected)}
                            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '10px' }}>
                      Delete
                    </Button>
                  </Box>}
                </Box>
                {detailRows(selected)}
              </>
            ) : !loading && (
              <Typography sx={{ py: 6, textAlign: 'center', color: theme.textSecondary }}>
                Choose a Dental Patient to see their details.
              </Typography>
            )}
          </Box>
        </Box>
      ) : LAYOUT === 'profiles' ? (
        /* A hub of people: one profile card each. */
        <Box sx={{ p: { xs: 1.5, sm: 2 }, display: 'grid', gap: 2,
                   gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' } }}>
          {spinner}
          {noMatch}
          {!loading && filteredRows.map((row: any, idx: number) => {
            const tone = toneOf(titleOf(row));
            return (
              <Paper key={rowKey(row, idx)} elevation={0}
                     sx={{ borderRadius: theme.borderRadius + 'px', border: `1px solid ${theme.border}`, bgcolor: theme.surface,
                           overflow: 'hidden', display: 'flex', flexDirection: 'column', minWidth: 0,
                           transition: 'box-shadow .2s, transform .2s',
                           '&:hover': { boxShadow: '0 10px 28px rgba(15,23,42,0.08)', transform: 'translateY(-2px)' } }}>
                <Box aria-hidden sx={{ height: 56, background: `linear-gradient(135deg, ${tone}29, ${tone}0A)` }} />
                <Box sx={{ px: 2.25, pb: 2, mt: -3.5, display: 'flex', flexDirection: 'column', gap: 1.25, flex: 1, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1 }}>
                    <Avatar sx={{ ...avatarSx(tone, 60), border: `3px solid ${theme.surface}`, boxShadow: `0 0 0 1px ${tone}33` }}>
                      {initialsOf(row)}
                    </Avatar>
                    {stateOf(row) && <StatusChip status={stateOf(row)} />}
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 700, fontSize: '1rem', color: theme.text }}>{titleOf(row) || '—'}</Typography>
                    {subOf(row) && <Typography noWrap sx={{ fontSize: '0.82rem', color: theme.textSecondary }}>{subOf(row)}</Typography>}
                  </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, pt: 1.25, borderTop: `1px dashed ${theme.border}` }}>
                  <Box sx={keyRowSx}><Typography component="span" sx={keyLabelSx}>Phone</Typography><Box component="span" sx={keyValueSx}>{row.phone ?? "—"}</Box></Box>
                  <Box sx={keyRowSx}><Typography component="span" sx={keyLabelSx}>Insurance Provider</Typography><Box component="span" sx={keyValueSx}>{row.insurance_provider ?? "—"}</Box></Box>
                  <Box sx={keyRowSx}><Typography component="span" sx={keyLabelSx}>Gender</Typography><Box component="span" sx={keyValueSx}>{row.gender ?? "—"}</Box></Box>
                </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 'auto', pt: 0.5, flexWrap: 'wrap' }}>
                    <Button size="small" variant="outlined" startIcon={<ViewIcon fontSize="small" />} onClick={() => setViewing(row)}
                            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '10px', borderColor: theme.border, color: theme.text }}>
                      Open
                    </Button>
                    {canEdit && <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flex: 1, minWidth: 0 }}>
                      <Button size="small" startIcon={<EditIcon fontSize="small" />} onClick={() => handleEdit(row)}
                              sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '10px', color: theme.primary }}>
                        Edit
                      </Button>
                      <IconButton aria-label="delete" size="small" color="error" title="Delete"
                                  onClick={() => handleDeleteRequest(row)} sx={{ ml: 'auto' }}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>}
                  </Box>
                </Box>
              </Paper>
            );
          })}
        </Box>
      ) : LAYOUT === 'gallery' ? (
        /* Documents: a tile per record with its kind, date and author; chips filter by kind. */
        <Box sx={{ p: { xs: 1.5, sm: 2 } }}>
          {!loading && chipRow && <Box sx={{ mb: 2 }}>{chipRow}</Box>}
          <Box sx={{ display: 'grid', gap: 2,
                     gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' } }}>
            {spinner}
            {noMatch}
            {!loading && shownRows.map((row: any, idx: number) => {
              const kind = kindOf(row);
              const KindIcon = kindIcon(kind);
              const tone = toneOf(kind);
              const when = DATE_FIELD ? fmtDate(row?.[DATE_FIELD]) : '—';
              const who = authorOf(row);
              return (
                <Paper key={rowKey(row, idx)} elevation={0}
                       sx={{ p: 2, borderRadius: theme.borderRadius + 'px', border: `1px solid ${theme.border}`, bgcolor: theme.surface,
                             display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0, transition: 'box-shadow .2s, border-color .2s',
                             '&:hover': { boxShadow: '0 10px 28px rgba(15,23,42,0.08)', borderColor: tone + '55' } }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, minWidth: 0 }}>
                    <Box aria-hidden sx={{ width: 46, height: 54, borderRadius: '10px', flexShrink: 0, display: 'flex',
                                           alignItems: 'center', justifyContent: 'center', color: tone, position: 'relative',
                                           background: `linear-gradient(160deg, ${tone}26, ${tone}0A)`, border: `1px solid ${tone}2E`,
                                           '&::after': { content: '""', position: 'absolute', top: -1, right: -1, width: 12, height: 12,
                                                         borderBottomLeftRadius: '6px', bgcolor: theme.surface,
                                                         borderLeft: `1px solid ${tone}2E`, borderBottom: `1px solid ${tone}2E` } }}>
                      <KindIcon fontSize="small" />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: tone }}>
                        {kind}
                      </Typography>
                      <Typography sx={{ fontWeight: 600, color: theme.text, lineHeight: 1.3, wordBreak: 'break-word',
                                        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {titleOf(row) || 'Untitled'}
                      </Typography>
                    </Box>
                    {stateOf(row) && <Box sx={{ flexShrink: 0 }}><StatusChip status={stateOf(row)} /></Box>}
                  </Box>
                  {(when !== '—' || who) && (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, color: theme.textSecondary, fontSize: '0.78rem' }}>
                      {when !== '—' && <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
                        <EventIcon sx={{ fontSize: 15 }} />{when}</Box>}
                      {who && <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
                        <PersonOutlineIcon sx={{ fontSize: 15 }} />{who}</Box>}
                    </Box>
                  )}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 'auto', pt: 1.25, borderTop: `1px solid ${theme.border}` }}>
                    <Button size="small" startIcon={<ViewIcon fontSize="small" />} onClick={() => setViewing(row)}
                            sx={{ textTransform: 'none', fontWeight: 600, color: theme.primary, borderRadius: '10px' }}>
                      Open
                    </Button>
                    {canEdit && <Box sx={{ ml: 'auto', display: 'flex' }}>
                      <IconButton aria-label="edit" size="small" onClick={() => handleEdit(row)} title="Edit">
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton aria-label="delete" size="small" onClick={() => handleDeleteRequest(row)} title="Delete" color="error">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>}
                  </Box>
                </Paper>
              );
            })}
          </Box>
        </Box>
      ) : LAYOUT === 'cards' ? (
        <Box sx={{ p: 2, display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
          {spinner}
          {noMatch}
          {!loading && filteredRows.map((row, idx) => recordCard(row, idx))}
        </Box>
      ) : LAYOUT === 'timeline' ? (
        <Box sx={{ p: 2 }}>
          {spinner}
          {noMatch}
          {!loading && filteredRows.map((row, idx) => (
            <Box key={(row as any).id ?? idx} sx={{ display: 'flex', gap: 2, alignItems: 'stretch' }}>
              <Typography sx={{ width: 104, flexShrink: 0, pt: 2.2, textAlign: 'right', fontSize: '0.78rem',
                                fontWeight: 600, color: theme.textSecondary }}>
                {DATE_FIELD ? fmtDate((row as any)[DATE_FIELD]) : ''}
              </Typography>
              <Box sx={{ position: 'relative', width: 14, flexShrink: 0 }}>
                <Box sx={{ position: 'absolute', left: 6, top: 0, bottom: 0, width: 2, bgcolor: theme.border }} />
                <Box sx={{ position: 'absolute', left: 1, top: 22, width: 12, height: 12, borderRadius: '50%',
                           bgcolor: theme.primary, boxShadow: `0 0 0 4px ${theme.surface}` }} />
              </Box>
              <Box sx={{ flex: 1, minWidth: 0, pb: 1.5 }}>{recordCard(row, idx)}</Box>
            </Box>
          ))}
        </Box>
      ) : LAYOUT === 'board' ? (
        /* A status board: one column per state (or month), its count in the header. */
        <Box sx={{ p: 2, display: 'grid', gap: 2, gridAutoFlow: 'column', gridAutoColumns: 'minmax(260px, 1fr)',
                   overflowX: 'auto', alignItems: 'start' }}>
          {spinner}
          {noMatch}
          {!loading && boardColumns.map(col => {
            const inCol = filteredRows.filter(r => boardGroupOf(r) === col);
            const tone = toneOf(col || 'none');
            return (
              <Box key={col || 'none'} sx={{ bgcolor: theme.surfaceAlt || theme.background, border: `1px solid ${theme.border}`,
                                             borderRadius: theme.borderRadius + 'px', minWidth: 0, overflow: 'hidden',
                                             display: 'flex', flexDirection: 'column' }}>
                <Box aria-hidden sx={{ height: 3, bgcolor: tone }} />
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.75, py: 1.25 }}>
                  <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: tone, flexShrink: 0 }} />
                  <Typography noWrap sx={{ fontWeight: 700, fontSize: '0.85rem', color: theme.text, textTransform: 'capitalize',
                                           flex: 1, minWidth: 0 }}>
                    {col ? col.replace(/_/g, ' ') : boardEmptyName}
                  </Typography>
                  <Box component="span" sx={{ minWidth: 26, height: 22, px: 0.75, borderRadius: '11px', display: 'inline-flex',
                                              alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem',
                                              fontWeight: 700, color: tone, bgcolor: tone + '1A' }}>
                    {inCol.length}
                  </Box>
                </Box>
                <Box sx={{ px: 1.25, pb: 1.25, display: 'flex', flexDirection: 'column', gap: 1.2 }}>
                  {inCol.length === 0 ? (
                    <Typography sx={{ fontSize: '0.8rem', color: theme.textSecondary, textAlign: 'center', py: 2.5,
                                      border: `1px dashed ${theme.border}`, borderRadius: '10px' }}>
                      None yet
                    </Typography>
                  ) : inCol.map((row, idx) => recordCard(row, idx))}
                </Box>
              </Box>
            );
          })}
        </Box>
      ) : (
        <TableContainer component={Paper} elevation={0}
          sx={recordTableWrapSx(theme)}>
          <Table sx={recordTableSx(theme)}>
            <TableHead>
              <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Last Name</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>First Name</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Date of Birth</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Phone</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Insurance Provider</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                {canEdit && <TableCell align="right" sx={{ fontWeight: 600 }}>Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading && (
                <TableRow><TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                  <CircularProgress size={24} />
                </TableCell></TableRow>
              )}
              {!loading && filteredRows.length === 0 && rows.length > 0 && (
                <TableRow><TableCell colSpan={7} align="center" sx={{ py: 4, color: theme.textSecondary }}>
                  No results match your search.
                </TableCell></TableRow>
              )}
              {!loading && filteredRows.map((row, idx) => (
                <TableRow key={row.id ?? idx} hover>
                <TableCell><TitleCell theme={theme} title={row.last_name} /></TableCell>
                <TableCell>{row.first_name ?? "—"}</TableCell>
                <TableCell>{fmtDate(row.date_of_birth)}</TableCell>
                <TableCell>{row.phone ?? "—"}</TableCell>
                <TableCell>{row.insurance_provider ?? "—"}</TableCell>
                <TableCell><StatusChip status={String(row.status ?? "")} /></TableCell>
                  {canEdit && <TableCell align="right">
                    <IconButton aria-label="edit" size="small" onClick={() => handleEdit(row)}
                                title="Edit">
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton aria-label="delete" size="small" onClick={() => handleDeleteRequest(row)}
                                title="Delete" color="error">
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </TableCell>}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      </Box>

      {/* Paging. The request has always sent `page` and `limit` and read
          `total` back; what was missing was any way to use them. `setPage`
          existed only to reset to 1 on a new search, so the list asked for
          page 1 for ever, `total` was fetched and thrown away, and a customer
          with more records than one page could not reach the rest or even be
          told they existed. Measured: 0 of 95 tables across the stored
          projects offered a way to turn the page.

          Shown only when the server reports a `total` larger than one page. A
          backend that ignores the params returns no total, and then there is
          nothing honest to say — so nothing is rendered. */}
      {!loading && total !== null && total > limit && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                   gap: 2, mt: 2, flexWrap: 'wrap' }}>
          <Typography component="p" sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>
            Showing {(page - 1) * limit + 1}&ndash;{Math.min(page * limit, total)} of {total}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button size="small" variant="outlined" disabled={page <= 1}
                    onClick={() => setPage(p => Math.max(1, p - 1))}>
              Previous
            </Button>
            <Button size="small" variant="outlined" disabled={page * limit >= total}
                    onClick={() => setPage(p => p + 1)}>
              Next
            </Button>
          </Box>
        </Box>
      )}

      {/* A record opened to read (the profile and gallery cards' Open). */}
      <Dialog open={!!viewing} onClose={() => setViewing(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pr: 3 }}>
          {viewing && (LAYOUT === 'gallery'
            ? React.createElement(kindIcon(kindOf(viewing)), { sx: { color: toneOf(kindOf(viewing)) } })
            : <Avatar sx={avatarSx(toneOf(titleOf(viewing)), 40)}>{initialsOf(viewing)}</Avatar>)}
          <Box component="span" sx={{ minWidth: 0, wordBreak: 'break-word' }}>{(viewing && titleOf(viewing)) || 'Dental Patient'}</Box>
        </DialogTitle>
        <DialogContent>
          {viewing && stateOf(viewing) && <Box sx={{ mb: 1 }}><StatusChip status={stateOf(viewing)} /></Box>}
          {viewing && detailRows(viewing)}
        </DialogContent>
        <DialogActions>
          {canEdit && viewing && <Button onClick={() => { const r = viewing; setViewing(null); handleEdit(r); }}>Edit</Button>}
          <Button onClick={() => setViewing(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Add/Edit dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>{editingId != null ? 'Edit' : 'Add'} Patient</DialogTitle>
        <DialogContent>
          <TextField fullWidth margin="dense" label="First Name" name="first_name" type="text" required value={form.first_name ?? ""} onChange={e => setForm({ ...form, first_name: e.target.value })} error={!!formErrors.first_name} helperText={formErrors.first_name || ""} sx={{ mb: 2 }} />
          <TextField fullWidth margin="dense" label="Last Name" name="last_name" type="text" required value={form.last_name ?? ""} onChange={e => setForm({ ...form, last_name: e.target.value })} error={!!formErrors.last_name} helperText={formErrors.last_name || ""} sx={{ mb: 2 }} />
          <TextField fullWidth margin="dense" label="Date of Birth" name="date_of_birth" type="date" required value={form.date_of_birth ?? ""} InputLabelProps={{ shrink: true }} onChange={e => setForm({ ...form, date_of_birth: e.target.value })} error={!!formErrors.date_of_birth} helperText={formErrors.date_of_birth || ""} sx={{ mb: 2 }} />
          <TextField fullWidth margin="dense" label="Gender" name="gender" type="text" required value={form.gender ?? ""} onChange={e => setForm({ ...form, gender: e.target.value })} error={!!formErrors.gender} helperText={formErrors.gender || ""} sx={{ mb: 2 }} />
          <TextField fullWidth margin="dense" label="Phone" name="phone" type="tel" required value={form.phone ?? ""} onChange={e => setForm({ ...form, phone: e.target.value })} error={!!formErrors.phone} helperText={formErrors.phone || ""} sx={{ mb: 2 }} />
          <TextField fullWidth margin="dense" label="Email" name="email" type="email" value={form.email ?? ""} onChange={e => setForm({ ...form, email: e.target.value })} error={!!formErrors.email} helperText={formErrors.email || ""} sx={{ mb: 2 }} />
          <TextField fullWidth margin="dense" label="Address" name="address" type="text" value={form.address ?? ""} onChange={e => setForm({ ...form, address: e.target.value })} error={!!formErrors.address} helperText={formErrors.address || ""} sx={{ mb: 2 }} />
          <TextField fullWidth margin="dense" label="Insurance Provider" name="insurance_provider" type="text" value={form.insurance_provider ?? ""} onChange={e => setForm({ ...form, insurance_provider: e.target.value })} error={!!formErrors.insurance_provider} helperText={formErrors.insurance_provider || ""} sx={{ mb: 2 }} />
          <TextField fullWidth margin="dense" label="Insurance Number" name="insurance_number" type="text" value={form.insurance_number ?? ""} onChange={e => setForm({ ...form, insurance_number: e.target.value })} error={!!formErrors.insurance_number} helperText={formErrors.insurance_number || ""} sx={{ mb: 2 }} />
          {editingId != null && (<TextField fullWidth margin="dense" label="Status" name="status" type="text" required value={form.status ?? ""} onChange={e => setForm({ ...form, status: e.target.value })} error={!!formErrors.status} helperText={formErrors.status || ""} sx={{ mb: 2 }} />)}
        </DialogContent>
        <DialogActions>
          {aiOn && editingId != null && canEdit && (
            <Button onClick={draftWithAi} disabled={drafting || saving} sx={{ mr: 'auto' }}>
              {drafting ? 'Drafting...' : 'Draft AI fields'}
            </Button>
          )}
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button type="submit" variant="contained" onClick={handleSave} disabled={saving}
                  sx={{ bgcolor: theme.primary, '&:hover': { bgcolor: theme.primary, opacity: 0.9 } }}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Branded delete-confirmation dialog */}
      <Dialog open={!!confirmDelete} onClose={() => !deleting && setConfirmDelete(null)}
               fullWidth maxWidth="xs">
        <DialogTitle>Delete Dental Patient?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This action cannot be undone. Are you sure you want to delete this Dental Patient?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(null)} disabled={deleting}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleDeleteConfirmed} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Patients;
