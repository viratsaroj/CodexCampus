import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  Search, Filter, X, Download, ExternalLink,
  BarChart3, BookOpen, CheckCircle2, Wrench, GraduationCap,
  ChevronDown, ChevronUp, RefreshCw, Star, Copy, Check,
  PlusCircle, Pencil, AlertCircle, Users, History, Clock,
  type LucideIcon,
} from 'lucide-react';
import { api } from '../utils/api';
import { normalizeTech } from '../utils/techNormalizer';
import BASE_URL from '../utils/api';
import RubricEditor from '../components/RubricEditor';
import RubricMarkEditor from '../components/RubricMarkEditor';
import {
  RubricTemplate,
  RubricCriterion,
  CriterionScore,
  DEFAULT_RUBRIC_CRITERIA,
  getAllTemplates,
  saveTemplate,
  setGroupRubric,
  getTemplateForGroup,
  getProjectScores,
  saveProjectScores,
} from '../utils/rubricStorage';

const STATUS_OPTIONS = ['Handover Ready', 'Need Maintainers', 'Active FYP'];
const THIS_YEAR = new Date().getFullYear();
// next year + 4 future years = 5 options (current-year batch has already graduated)
const GRAD_YEARS = Array.from({ length: 5 }, (_, i) => THIS_YEAR + 1 + i);

interface StatusColor {
  bar: string;
  badge: string;
}

const statusColors: Record<string, StatusColor> = {
  'Handover Ready':   { bar: 'bg-emerald-500', badge: 'bg-emerald-500/20 text-emerald-300' },
  'Need Maintainers': { bar: 'bg-yellow-500',  badge: 'bg-yellow-500/20  text-yellow-300'  },
  'Active FYP':       { bar: 'bg-blue-500',    badge: 'bg-blue-500/20    text-blue-300'    },
  'Unknown':          { bar: 'bg-slate-500',   badge: 'bg-slate-600/30   text-gray-300'   },
};

interface EvaluationGroup {
  id: number;
  name: string;
  code: string;
  branch: string;
  grad_year: number;
  project_count: number;
  marked_count: number;
}

interface ArchivedMark {
  project_id: number;
  title: string;
  is_group_project: boolean;
  author_name: string;
  author_email: string;
  author_branch: string;
  author_grad_year: number;
  marks: number;
  max_marks: number;
  remarks: string | null;
  updated_at: string;
  tech_stacks: string[] | null;
}

interface ArchivedGroup {
  id: number;
  name: string;
  code: string;
  branch: string;
  grad_year: number;
  created_at: string;
  deleted_at: string;
  marked_count: number;
  marks: ArchivedMark[];
}

interface GroupMember {
  user_id: number | null;
  full_name: string | null;
  email: string;
  is_lead: boolean;
}

interface DeptProject {
  id: number;
  title: string;
  description?: string;
  author_name: string;
  author_email?: string;
  author_branch?: string;
  author_grad_year?: number;
  status?: string;
  tech_stacks?: string[];
  live_link?: string;
  doc_url?: string;
  created_at?: string;
  evaluation_group_id?: number | null;
  faculty_marks?: number | null;
  faculty_max_marks?: number | null;
  faculty_remarks?: string | null;
  is_group_project?: boolean;
  group_members?: GroupMember[];
}

interface DeptStats {
  total: number;
  byStatus?: Record<string, number>;
  topTechs?: { name: string; count: number }[];
  byYear?: Record<string, number>;
  studentCount?: number;
}

// ── Body scroll lock helper ───────────────────────────────────────────────────
function lockScroll()   { document.body.style.overflow = 'hidden'; }
function unlockScroll() { document.body.style.overflow = '';       }

// ── Excel export ─────────────────────────────────────────────────────────────
// Exports with per-criterion columns when a rubric is available.
const exportExcel = (
  projects: DeptProject[],
  college: string,
  department: string,
  groupId: number | null,
) => {
  const rubric = groupId ? getTemplateForGroup(groupId) : null;
  const criteriaHeaders = rubric ? rubric.criteria.map(c => `${c.label} (/${c.maxMarks})`) : [];

  const headers = [
    'Title', 'Type', 'Author / Team Lead', 'Member Name', 'Member Email',
    'Branch', 'Grad Year', 'Status', 'Tech Stacks', 'Live Link',
    ...criteriaHeaders,
    'Total Marks', 'Max Marks', '% Score', 'Remarks', 'Submitted On',
  ];

  const rows: (string | number)[][] = [];

  for (const p of projects) {
    const criteriaScores = rubric
      ? (() => {
          const saved = getProjectScores(p.id);
          return rubric.criteria.map(c => {
            const s = saved.find(x => x.criterionId === c.id);
            return s ? s.score : '';
          });
        })()
      : [];

    const totalMarks = p.faculty_marks ?? '';
    const maxMarks   = p.faculty_max_marks ?? (rubric ? rubric.criteria.reduce((s, c) => s + c.maxMarks, 0) : 100);
    const pct = (typeof totalMarks === 'number' && maxMarks)
      ? `${Math.round((totalMarks / maxMarks) * 100)}%`
      : '';

    const baseCols: (string | number)[] = [
      p.title || '',
      p.is_group_project ? 'Group' : 'Individual',
      p.author_name || '',
    ];
    const tail: (string | number)[] = [
      p.author_branch || '',
      p.author_grad_year ?? '',
      p.status || '',
      (p.tech_stacks || []).filter(Boolean).join(', '),
      p.live_link || '',
      ...criteriaScores,
      totalMarks,
      maxMarks,
      pct,
      p.faculty_remarks || '',
      p.created_at ? new Date(p.created_at).toLocaleDateString() : '',
    ];

    if (p.is_group_project && p.group_members && p.group_members.length > 0) {
      for (const m of p.group_members) {
        rows.push([
          ...baseCols,
          m.full_name || m.email.split('@')[0],
          m.email,
          ...tail,
        ]);
      }
    } else {
      rows.push([
        ...baseCols,
        p.author_name || '',
        p.author_email || '',
        ...tail,
      ]);
    }
  }

  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);

  // Column width hints
  const colWidths = headers.map(h => ({ wch: Math.max(h.length + 4, 16) }));
  ws['!cols'] = colWidths;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Marks');
  XLSX.writeFile(wb, `${college}-${department}-marks-${new Date().toISOString().slice(0, 10)}.xlsx`);
};

// ── Legacy CSV export (kept unchanged for backward compatibility) ──────────────
const exportCSV = (projects: DeptProject[], college: string, department: string) => {
  const headers = [
    'Title', 'Type', 'Author / Team Lead', 'Member Name', 'Member Email',
    'Branch', 'Grad Year', 'Status', 'Tech Stacks', 'Live Link',
    'Marks', 'Max Marks', 'Remarks', 'Submitted On',
  ];
  const rows: string[][] = [];
  for (const p of projects) {
    const baseRow = [
      `"${(p.title || '').replace(/"/g, '""')}"`,
      p.is_group_project ? '"Group"' : '"Individual"',
      `"${(p.author_name || '').replace(/"/g, '""')}"`,
    ];
    const tail = [
      `"${(p.author_branch || '').replace(/"/g, '""')}"`,
      String(p.author_grad_year ?? ''),
      `"${(p.status || '').replace(/"/g, '""')}"`,
      `"${(p.tech_stacks || []).filter(Boolean).join(', ').replace(/"/g, '""')}"`,
      `"${(p.live_link || '').replace(/"/g, '""')}"`,
      p.faculty_marks != null ? String(p.faculty_marks) : '',
      p.faculty_max_marks != null ? String(p.faculty_max_marks) : '100',
      `"${(p.faculty_remarks || '').replace(/"/g, '""')}"`,
      `"${p.created_at ? new Date(p.created_at).toLocaleDateString() : ''}"`,
    ];
    if (p.is_group_project && p.group_members && p.group_members.length > 0) {
      for (const m of p.group_members) {
        const displayName = m.full_name || m.email.split('@')[0];
        rows.push([...baseRow, `"${displayName.replace(/"/g, '""')}"`, `"${m.email.replace(/"/g, '""')}"`, ...tail]);
      }
    } else {
      rows.push([...baseRow, `"${(p.author_name || '').replace(/"/g, '""')}"`, `"${(p.author_email || '').replace(/"/g, '""')}"`, ...tail]);
    }
  }
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${college}-${department}-projects-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

// ── Export archived group marks to Excel ──────────────────────────────────────
const exportArchivedExcel = (group: ArchivedGroup, college: string) => {
  const headers = [
    'Title', 'Type', 'Author / Team Lead', 'Author Email',
    'Branch', 'Grad Year', 'Tech Stacks',
    'Marks', 'Max Marks', '% Score', 'Remarks', 'Marked On',
  ];

  const rows = group.marks.map(m => {
    const pct = m.max_marks ? `${Math.round((m.marks / m.max_marks) * 100)}%` : '';
    return [
      m.title || '',
      m.is_group_project ? 'Group' : 'Individual',
      m.author_name || '',
      m.author_email || '',
      m.author_branch || '',
      m.author_grad_year ?? '',
      (m.tech_stacks || []).filter(Boolean).join(', '),
      m.marks,
      m.max_marks,
      pct,
      m.remarks || '',
      m.updated_at ? new Date(m.updated_at).toLocaleDateString() : '',
    ];
  });

  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = headers.map(h => ({ wch: Math.max(h.length + 4, 16) }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Marks');
  XLSX.writeFile(
    wb,
    `${college}-${group.branch}-Batch${group.grad_year}-${group.name}-marks.xlsx`
  );
};

interface Profile {
  college_name?: string;
  branch?: string;
}

type ViewMode = 'myGroup' | 'unassigned' | 'full';

// Wizard step for group creation
type CreateStep = 'details' | 'rubricChoice' | 'rubricEditor';

// ─────────────────────────────────────────────────────────────────────────────
const FacultyDashboard = ({ profile }: { profile: Profile | null }) => {
  const navigate = useNavigate();

  // ── Evaluation groups ────────────────────────────────────────────────────
  const [groups, setGroups]               = useState<EvaluationGroup[]>([]);
  const [groupsLoading, setGroupsLoading] = useState(true);
  const [activeGroupId, setActiveGroupId] = useState<number | null>(null);
  const [showGroupSetup, setShowGroupSetup] = useState(false);
  const [showGroupsPanel, setShowGroupsPanel] = useState(false);
  const [copiedCode, setCopiedCode]           = useState('');
  const [deletingGroupId, setDeletingGroupId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  // Inline error shown inside the groups panel — NOT the global project-list error
  const [groupDeleteError, setGroupDeleteError] = useState('');
  // Batch year from a failed claim attempt (no group exists) — drives the suggestion banner
  const [claimNoGroupBatch, setClaimNoGroupBatch] = useState<number | null>(null);

  // ── Archived / deleted groups history ────────────────────────────────────
  const [archivedGroups, setArchivedGroups]       = useState<ArchivedGroup[]>([]);
  const [archivedLoading, setArchivedLoading]     = useState(false);
  const [showArchivedPanel, setShowArchivedPanel] = useState(false);
  const [expandedArchiveId, setExpandedArchiveId] = useState<number | null>(null);

  // Group creation wizard
  const [createStep, setCreateStep]       = useState<CreateStep>('details');
  const [newGroupName, setNewGroupName]   = useState('');
  const [newGroupYear, setNewGroupYear]   = useState<number>(() => new Date().getFullYear() + 4);
  const [groupCreating, setGroupCreating] = useState(false);
  const [groupError, setGroupError]       = useState('');
  // Rubric choice: 'inherit:<templateId>' | 'new' | null
  const [rubricChoice, setRubricChoice]   = useState<string>('new');
  // Criteria being edited in the wizard
  const [wizardCriteria, setWizardCriteria] = useState<RubricCriterion[]>(() =>
    JSON.parse(JSON.stringify(DEFAULT_RUBRIC_CRITERIA)) as RubricCriterion[]
  );

  // ── Projects ─────────────────────────────────────────────────────────────
  const [projects, setProjects]   = useState<DeptProject[]>([]);
  const [stats, setStats]         = useState<DeptStats | null>(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [viewMode, setViewMode]   = useState<ViewMode>('myGroup');
  const [showViewMenu, setShowViewMenu] = useState(false);

  // Filters
  const [search, setSearch]             = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterYear, setFilterYear]     = useState('');
  const [filterTech, setFilterTech]     = useState('');
  const [showFilters, setShowFilters]   = useState(false);

  // Inline marks editing
  const [editingMarkId, setEditingMarkId]   = useState<number | null>(null);
  const [markInput, setMarkInput]           = useState('');
  const [maxMarkInput, setMaxMarkInput]     = useState('100');
  const [remarkInput, setRemarkInput]       = useState('');
  const [savingMark, setSavingMark]         = useState(false);
  const [markError, setMarkError]           = useState('');

  const activeFilterCount = (filterStatus ? 1 : 0) + (filterYear ? 1 : 0) + (filterTech ? 1 : 0);
  const college    = profile?.college_name ?? 'Your College';
  const department = profile?.branch ?? 'Your Department';

  // ── Scroll lock: any modal/wizard open ───────────────────────────────────
  useEffect(() => {
    if (showGroupSetup) { lockScroll(); return unlockScroll; }
    unlockScroll();
  }, [showGroupSetup]);

  // ── Fetch evaluation groups ───────────────────────────────────────────────
  const fetchGroups = useCallback(async () => {
    setGroupsLoading(true);
    try {
      const data = await api.get<{ groups?: EvaluationGroup[] }>('/api/evaluations/groups/mine');
      const g = data.groups ?? [];
      setGroups(g);
      if (g.length > 0 && activeGroupId === null) {
        setActiveGroupId(g[0].id);
      }
    } catch {
      // silently — groups panel will show empty state
    } finally {
      setGroupsLoading(false);
    }
  }, [activeGroupId]);

  useEffect(() => { fetchGroups(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Fetch archived (deleted) groups ──────────────────────────────────────
  const fetchArchivedGroups = useCallback(async () => {
    setArchivedLoading(true);
    try {
      const data = await api.get<{ groups?: ArchivedGroup[] }>('/api/evaluations/groups/archived');
      setArchivedGroups(data.groups ?? []);
    } catch {
      // silently — panel shows empty state
    } finally {
      setArchivedLoading(false);
    }
  }, []);

  // ── Fetch projects ────────────────────────────────────────────────────────
  const fetchDept = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search)       params.set('search', search);
      if (filterStatus) params.set('status', filterStatus);
      if (filterYear)   params.set('gradYear', filterYear);
      if (filterTech)   params.set('tech', normalizeTech(filterTech));
      const data = await api.get<{ error?: string; projects?: DeptProject[]; stats?: DeptStats }>(
        `/api/projects/department?${params.toString()}`
      );
      if (data.error) throw new Error(data.error);
      setProjects(data.projects ?? []);
      setStats(data.stats ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load department projects');
    } finally {
      setLoading(false);
    }
  }, [search, filterStatus, filterYear, filterTech]);

  useEffect(() => { fetchDept(); }, [fetchDept]);

  const clearFilters = () => { setFilterStatus(''); setFilterYear(''); setFilterTech(''); };

  const activeGroup = groups.find(g => g.id === activeGroupId) ?? null;

  // ── Derived project lists ─────────────────────────────────────────────────
  const myGroupProjects = activeGroupId
    ? projects.filter(p => p.evaluation_group_id === activeGroupId)
    : [];
  const unassignedProjects = projects.filter(p => p.evaluation_group_id == null);
  const unassignedForActiveGroup = activeGroup
    ? unassignedProjects.filter(p => p.author_grad_year === activeGroup.grad_year)
    : unassignedProjects;
  const projectsToShow: DeptProject[] = viewMode === 'myGroup'
    ? myGroupProjects
    : viewMode === 'unassigned'
      ? unassignedForActiveGroup
      : projects;

  // ── Unique techs & grad years for filters ─────────────────────────────────
  const allTechs = (() => {
    const seen = new Map<string, string>();
    projects.flatMap(p => (p.tech_stacks ?? []).filter(Boolean)).forEach(raw => {
      const canonical = normalizeTech(raw);
      const key = canonical.toLowerCase();
      if (!seen.has(key)) seen.set(key, canonical);
    });
    return [...seen.values()].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  })();

  const projectGradYears = [...new Set(
    projects.map(p => p.author_grad_year).filter((y): y is number => y != null)
  )].sort((a, b) => a - b);

  // ── Open group creation wizard ────────────────────────────────────────────
  const openGroupWizard = () => {
    setNewGroupName('');
    setNewGroupYear(new Date().getFullYear() + 1);
    setGroupError('');
    setWizardCriteria(JSON.parse(JSON.stringify(DEFAULT_RUBRIC_CRITERIA)) as RubricCriterion[]);

    // Decide starting step
    if (groups.length > 0) {
      // Pre-select the most recently created group's rubric as default choice
      const allTemplates = getAllTemplates();
      if (allTemplates.length > 0) {
        setRubricChoice(`inherit:${allTemplates[0].id}`);
      } else {
        setRubricChoice('new');
      }
      setCreateStep('details'); // step 1 first, then rubricChoice
    } else {
      setRubricChoice('new');
      setCreateStep('details');
    }
    setShowGroupSetup(true);
  };

  // ── Advance wizard: details → rubricChoice (or rubricEditor) ─────────────
  const advanceFromDetails = () => {
    if (!newGroupName.trim()) { setGroupError('Group name is required'); return; }
    setGroupError('');
    if (groups.length > 0) {
      setCreateStep('rubricChoice');
    } else {
      // First ever group → go straight to editor
      setCreateStep('rubricEditor');
    }
  };

  // ── Advance wizard: rubricChoice → rubricEditor OR create ─────────────────
  const advanceFromChoice = () => {
    if (rubricChoice === 'new') {
      setWizardCriteria(JSON.parse(JSON.stringify(DEFAULT_RUBRIC_CRITERIA)) as RubricCriterion[]);
      setCreateStep('rubricEditor');
    } else {
      // Inherit — skip editor, go straight to create
      handleCreateGroup();
    }
  };

  // ── Final: create the group and persist rubric ────────────────────────────
  const handleCreateGroup = async (criteriaOverride?: RubricCriterion[]) => {
    if (!newGroupName.trim()) { setGroupError('Group name is required'); return; }
    if (groupCreating) return; // guard against double-click while request is in-flight
    setGroupCreating(true);
    setGroupError('');
    try {
      const data = await api.post<{ error?: string; group?: EvaluationGroup }>(
        '/api/evaluations/groups',
        { name: newGroupName.trim(), grad_year: newGroupYear }
      );
      if (data.error) throw new Error(data.error);
      if (data.group) {
        const newGroup = data.group;

        // ── Persist rubric ──────────────────────────────────────────────────
        let templateId: string;
        if (rubricChoice.startsWith('inherit:')) {
          templateId = rubricChoice.replace('inherit:', '');
        } else {
          // Save new template
          const criteria = criteriaOverride ?? wizardCriteria;
          const template: RubricTemplate = {
            id: `tpl_${Date.now()}`,
            name: newGroupName.trim(),
            criteria,
            createdAt: new Date().toISOString(),
          };
          saveTemplate(template);
          templateId = template.id;
        }
        setGroupRubric(newGroup.id, templateId);
        // ───────────────────────────────────────────────────────────────────

        setGroups(prev => [newGroup, ...prev]);
        setActiveGroupId(newGroup.id);
        setShowGroupSetup(false);
        setNewGroupName('');
        setCreateStep('details');
        setClaimNoGroupBatch(null);
      }
    } catch (err) {
      setGroupError(err instanceof Error ? err.message : 'Failed to create group');
    } finally {
      setGroupCreating(false);
    }
  };

  // ── Copy code to clipboard ────────────────────────────────────────────────
  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code).then(() => {
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(''), 2000);
    });
  };

  // ── Delete evaluation group ───────────────────────────────────────────────
  const deleteGroup = async (groupId: number) => {
    setDeletingGroupId(groupId);
    setGroupDeleteError('');
    try {
      const result = await api.delete<{ error?: string }>(`/api/evaluations/groups/${groupId}`);
      if (result.error) throw new Error(result.error);
      const remaining = groups.filter(g => g.id !== groupId);
      setGroups(remaining);
      if (activeGroupId === groupId) {
        setActiveGroupId(remaining.length > 0 ? remaining[0].id : null);
      }
      setConfirmDeleteId(null);
    } catch (err) {
      // Show error inline in the groups panel — not in the global project-list error
      setGroupDeleteError(err instanceof Error ? err.message : 'Failed to delete group');
    } finally {
      setDeletingGroupId(null);
    }
  };

  // ── Claim unassigned project ──────────────────────────────────────────────
  const claimProject = async (projectId: number, projectGradYear?: number) => {
    // No group at all, or active group's batch doesn't match — show inline suggestion
    const hasMatchingGroup = groups.some(g => g.grad_year === projectGradYear);
    if (groups.length === 0 || !hasMatchingGroup) {
      setClaimNoGroupBatch(projectGradYear ?? null);
      return;
    }
    if (!activeGroupId) return;
    setClaimNoGroupBatch(null);
    try {
      const result = await api.post<{ error?: string }>(`/api/projects/${projectId}/claim`, { group_id: activeGroupId });
      if (result.error) throw new Error(result.error);
      await fetchDept();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to claim project');
    }
  };

  // ── Open mark editor ──────────────────────────────────────────────────────
  const openMarkEditor = (p: DeptProject) => {
    setEditingMarkId(p.id);
    setMarkInput(p.faculty_marks != null ? String(p.faculty_marks) : '');
    setMaxMarkInput(p.faculty_max_marks != null ? String(p.faculty_max_marks) : '100');
    setRemarkInput(p.faculty_remarks ?? '');
    setMarkError('');
  };

  const cancelMarkEditor = () => {
    setEditingMarkId(null);
    setMarkError('');
  };

  // ── Save plain marks (no rubric) ──────────────────────────────────────────
  const saveMark = async (projectId: number) => {
    const marks    = parseFloat(markInput);
    const maxMarks = parseFloat(maxMarkInput);
    if (isNaN(marks) || marks < 0) { setMarkError('Enter a valid mark'); return; }
    if (isNaN(maxMarks) || maxMarks <= 0) { setMarkError('Enter a valid max marks'); return; }
    if (marks > maxMarks) { setMarkError('Marks cannot exceed max marks'); return; }

    setSavingMark(true);
    setMarkError('');
    try {
      const result = await api.post<{ error?: string }>(
        `/api/projects/${projectId}/marks`,
        { marks, max_marks: maxMarks, remarks: remarkInput }
      );
      if (result.error) throw new Error(result.error);
      setProjects(prev => prev.map(p =>
        p.id === projectId
          ? { ...p, faculty_marks: marks, faculty_max_marks: maxMarks, faculty_remarks: remarkInput }
          : p
      ));
      setEditingMarkId(null);
    } catch (err) {
      setMarkError(err instanceof Error ? err.message : 'Failed to save marks');
    } finally {
      setSavingMark(false);
    }
  };

  // ── Save rubric marks ─────────────────────────────────────────────────────
  const saveRubricMark = async (
    projectId: number,
    scores: CriterionScore[],
    total: number,
    maxTotal: number,
    remark: string,
  ) => {
    setSavingMark(true);
    setMarkError('');
    try {
      const result = await api.post<{ error?: string }>(
        `/api/projects/${projectId}/marks`,
        { marks: total, max_marks: maxTotal, remarks: remark }
      );
      if (result.error) throw new Error(result.error);
      // Persist per-criterion breakdown locally
      saveProjectScores(projectId, scores);
      setProjects(prev => prev.map(p =>
        p.id === projectId
          ? { ...p, faculty_marks: total, faculty_max_marks: maxTotal, faculty_remarks: remark }
          : p
      ));
      setEditingMarkId(null);
    } catch (err) {
      setMarkError(err instanceof Error ? err.message : 'Failed to save marks');
    } finally {
      setSavingMark(false);
    }
  };

  const viewLabel = viewMode === 'myGroup'
    ? activeGroup ? `${activeGroup.name} · ${activeGroup.code}` : 'My Group'
    : viewMode === 'unassigned'
      ? `Unassigned · Batch ${activeGroup?.grad_year ?? ''} (${unassignedForActiveGroup.length})`
      : `Full Department (${projects.length})`;

  // All unique templates available for inheritance suggestion
  const allTemplates = getAllTemplates();

  return (
    <div className="space-y-6">

      {/* ── Group creation modal overlay ─────────────────────────────────── */}
      {showGroupSetup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80"
          style={{ backdropFilter: 'blur(8px)' }}
        >
          {/* Modal card */}
          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl">
            {/* Sticky modal header */}
            <div className="sticky top-0 z-10 flex items-center justify-between px-5 pt-5 pb-3 bg-slate-900 border-b border-slate-800">
              <div>
                <h3 className="font-semibold text-white text-sm flex items-center gap-2">
                  <PlusCircle size={14} className="text-indigo-400" />
                  {createStep === 'details'
                    ? 'Create Evaluation Group'
                    : createStep === 'rubricChoice'
                      ? 'Marking Scheme'
                      : 'Configure Marking Scheme'}
                </h3>
                {/* Step indicator */}
                <div className="flex items-center gap-1.5 mt-1.5">
                  {(['details', groups.length > 0 ? 'rubricChoice' : null, 'rubricEditor'] as (CreateStep | null)[])
                    .filter(Boolean)
                    .map((step, i) => (
                      <span
                        key={step}
                        className={`h-1 rounded-full transition-all ${
                          createStep === step
                            ? 'w-6 bg-indigo-400'
                            : i < (['details', groups.length > 0 ? 'rubricChoice' : null, 'rubricEditor'].filter(Boolean)).indexOf(createStep)
                              ? 'w-3 bg-indigo-600'
                              : 'w-3 bg-slate-700'
                        }`}
                      />
                    ))}
                  <span className="text-[11px] text-gray-500 ml-1">
                    {createStep === 'details' ? 'Step 1 of ' + (groups.length > 0 ? 3 : 2)
                      : createStep === 'rubricChoice' ? 'Step 2 of 3'
                      : groups.length > 0 ? 'Step 3 of 3' : 'Step 2 of 2'}
                  </span>
                </div>
              </div>
              <button
                onClick={() => { setShowGroupSetup(false); setCreateStep('details'); setGroupError(''); }}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-slate-700 transition"
              >
                <X size={15} />
              </button>
            </div>

            {/* Modal body */}
            <div className="px-5 py-4">

              {/* ── STEP 1: Group details ─────────────────────────────────── */}
              {createStep === 'details' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Group Name</label>
                    <input
                      type="text"
                      placeholder="e.g. IT FYP 2029 — Section 1"
                      value={newGroupName}
                      onChange={e => setNewGroupName(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') advanceFromDetails(); }}
                      autoFocus
                      className="w-full bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Batch (Graduation Year)</label>
                    <select
                      value={newGroupYear}
                      onChange={e => setNewGroupYear(Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {GRAD_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </div>
                  {groupError && (
                    <p className="text-xs text-red-400 flex items-center gap-1">
                      <AlertCircle size={12} /> {groupError}
                    </p>
                  )}
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={advanceFromDetails}
                      className="flex-1 px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-medium transition"
                    >
                      Next: Marking Scheme →
                    </button>
                    <button
                      onClick={() => { setShowGroupSetup(false); setGroupError(''); }}
                      className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-gray-300 text-xs transition"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* ── STEP 2 (when groups exist): Rubric choice ─────────────── */}
              {createStep === 'rubricChoice' && (
                <div className="space-y-4">
                  <p className="text-sm text-gray-300">
                    Choose a marking scheme for <span className="font-semibold text-white">"{newGroupName}"</span>:
                  </p>

                  <div className="space-y-2">
                    {/* Inherit options */}
                    {allTemplates.map(t => {
                      const totalMax = t.criteria.reduce((s, c) => s + c.maxMarks, 0);
                      const val = `inherit:${t.id}`;
                      return (
                        <label
                          key={t.id}
                          className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                            rubricChoice === val
                              ? 'border-indigo-500/60 bg-indigo-500/10'
                              : 'border-slate-700/60 bg-slate-800/30 hover:border-slate-600'
                          }`}
                        >
                          <input
                            type="radio"
                            name="rubricChoice"
                            value={val}
                            checked={rubricChoice === val}
                            onChange={() => setRubricChoice(val)}
                            className="mt-0.5 accent-indigo-500"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">{t.name}</p>
                            <p className="text-xs text-gray-400 mt-0.5">
                              {t.criteria.length} criteria · Max {totalMax} marks ·
                              {t.criteria.map(c => ` ${c.label}`).join(',')}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                            Reuse
                          </span>
                        </label>
                      );
                    })}

                    {/* Create new option */}
                    <label
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                        rubricChoice === 'new'
                          ? 'border-violet-500/60 bg-violet-500/10'
                          : 'border-slate-700/60 bg-slate-800/30 hover:border-slate-600'
                      }`}
                    >
                      <input
                        type="radio"
                        name="rubricChoice"
                        value="new"
                        checked={rubricChoice === 'new'}
                        onChange={() => setRubricChoice('new')}
                        className="mt-0.5 accent-violet-500"
                      />
                      <div>
                        <p className="text-sm font-medium text-white">Create a new marking scheme</p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          Customise criteria, score bands and descriptions from scratch (or from the default rubric)
                        </p>
                      </div>
                      <span className="shrink-0 text-xs px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/25">
                        New
                      </span>
                    </label>
                  </div>

                  {groupError && (
                    <p className="text-xs text-red-400 flex items-center gap-1">
                      <AlertCircle size={12} /> {groupError}
                    </p>
                  )}

                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => { setGroupError(''); setCreateStep('details'); }}
                      className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-gray-300 text-xs transition"
                    >
                      ← Back
                    </button>
                    <button
                      onClick={advanceFromChoice}
                      disabled={groupCreating}
                      className="flex-1 px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-medium transition disabled:opacity-50"
                    >
                      {groupCreating
                        ? 'Creating…'
                        : rubricChoice === 'new'
                          ? 'Next: Customise Scheme →'
                          : 'Create Group with This Scheme →'}
                    </button>
                  </div>
                </div>
              )}

              {/* ── STEP 2/3: Rubric editor ───────────────────────────────── */}
              {createStep === 'rubricEditor' && (
                <RubricEditor
                  criteria={wizardCriteria}
                  onChange={setWizardCriteria}
                  onConfirm={() => handleCreateGroup(wizardCriteria)}
                  onBack={() => {
                    setGroupError('');
                    setCreateStep(groups.length > 0 ? 'rubricChoice' : 'details');
                  }}
                  creating={groupCreating}
                />
              )}

              {/* Creating spinner overlay inside modal */}
              {groupCreating && createStep !== 'rubricEditor' && (
                <div className="flex justify-center py-2">
                  <RefreshCw size={16} className="animate-spin text-indigo-400" />
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* ── Group setup CTA — shown when no groups exist ─────────────────── */}
      {!groupsLoading && groups.length === 0 && !showGroupSetup && (
        <div className="glass rounded-2xl p-6 border border-dashed border-indigo-500/40">
          <div className="flex items-start gap-4">
            <div className="bg-indigo-500/10 p-3 rounded-xl">
              <Star size={20} className="text-indigo-400" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-white text-sm">Set Up Your Evaluation Group</h3>
              <p className="text-xs text-gray-400 mt-1">
                Create a group to start assigning marks. Share the code with your students so their projects are linked to you.
              </p>
              <button
                onClick={openGroupWizard}
                className="mt-3 flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-medium transition"
              >
                <PlusCircle size={13} />
                Create Evaluation Group
              </button>
            </div>
          </div>
        </div>
      )}


      {/* ── All groups panel — collapsible dropdown ──────────────────────── */}
      {groups.length > 0 && (
        <div className="glass rounded-xl overflow-hidden">
          <button
            onClick={() => setShowGroupsPanel(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-800/40 transition"
          >
            <div className="flex items-center gap-2">
              <Star size={13} className="text-indigo-400" />
              <span className="text-xs font-semibold text-gray-300">My Evaluation Groups</span>
              <span className="text-xs text-gray-500">({groups.length})</span>
              {activeGroup && (
                <span className="hidden sm:inline-flex items-center gap-1.5 ml-1 px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/25 text-indigo-300 text-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                  {activeGroup.name}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {groups.length < 5 && (
                <button
                  onClick={e => { e.stopPropagation(); openGroupWizard(); }}
                  className="text-xs text-indigo-400 hover:text-indigo-300 transition flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-indigo-500/10"
                >
                  <PlusCircle size={12} /> New
                </button>
              )}
              {showGroupsPanel ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
            </div>
          </button>

          {showGroupsPanel && (
            <div className="border-t border-slate-700/50 px-2 pb-2 pt-1 space-y-1">
              {groups.map(g => {
                const rubric = getTemplateForGroup(g.id);
                return (
                  <div
                    key={g.id}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg transition ${
                      activeGroupId === g.id
                        ? 'bg-indigo-500/10 border border-indigo-500/30'
                        : 'hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <div
                      className="flex flex-1 items-center gap-3 min-w-0 cursor-pointer"
                      onClick={() => { setActiveGroupId(g.id); setViewMode('myGroup'); setShowGroupsPanel(false); }}
                    >
                      <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeGroupId === g.id ? 'bg-indigo-400' : 'bg-slate-600'}`} />
                      <div className="min-w-0">
                        <span className="text-sm font-medium text-white truncate block">{g.name}</span>
                        <span className="text-xs text-gray-500">
                          Batch {g.grad_year} · {g.project_count} project{g.project_count !== 1 ? 's' : ''} · {g.marked_count} marked
                          {rubric && (
                            <span className="ml-1.5 text-indigo-400/80">
                              · {rubric.criteria.length} criteria rubric
                            </span>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs text-gray-500 hidden sm:inline">Code:</span>
                      <span className="font-mono font-bold text-indigo-300 bg-indigo-500/10 px-3 py-1 rounded-lg text-sm tracking-widest">
                        {g.code}
                      </span>
                      <button
                        onClick={() => copyCode(g.code)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-slate-700 transition"
                        title={`Copy ${g.code}`}
                      >
                        {copiedCode === g.code
                          ? <Check size={13} className="text-emerald-400" />
                          : <Copy size={13} />}
                      </button>

                      {confirmDeleteId === g.id ? (
                        <div className="flex flex-col items-end gap-1 ml-1">
                          <p className="text-[11px] text-yellow-400/90 text-right max-w-[200px] leading-tight">
                            Projects return to unassigned. Marks are archived — not deleted.
                          </p>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-red-400">Delete group?</span>
                            <button
                              onClick={() => deleteGroup(g.id)}
                              disabled={deletingGroupId === g.id}
                              className="text-xs px-2 py-0.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 transition disabled:opacity-50"
                            >
                              {deletingGroupId === g.id ? '…' : 'Yes, delete'}
                            </button>
                            <button
                              onClick={() => { setConfirmDeleteId(null); setGroupDeleteError(''); }}
                              className="text-xs px-2 py-0.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-gray-400 transition"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setConfirmDeleteId(g.id); setGroupDeleteError(''); }}
                          className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition"
                          title="Delete group"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* ── Inline delete-error banner — visible right inside the panel ── */}
              {groupDeleteError && (
                <div className="mx-1 mb-1 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center gap-2">
                  <AlertCircle size={12} className="text-red-400 shrink-0" />
                  <span className="text-xs text-red-400 flex-1">{groupDeleteError}</span>
                  <button
                    onClick={() => setGroupDeleteError('')}
                    className="text-red-500 hover:text-red-300 transition"
                  >
                    <X size={11} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Archived Groups History panel ────────────────────────────────── */}
      <div className="glass rounded-xl overflow-hidden">
        <button
          onClick={() => {
            if (!showArchivedPanel && archivedGroups.length === 0 && !archivedLoading) {
              fetchArchivedGroups();
            }
            setShowArchivedPanel(v => !v);
          }}
          className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-800/40 transition"
        >
          <div className="flex items-center gap-2">
            <History size={13} className="text-amber-400" />
            <span className="text-xs font-semibold text-gray-300">Marks History</span>
            <span className="text-xs text-gray-500">(deleted groups)</span>
          </div>
          {showArchivedPanel ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
        </button>

        {showArchivedPanel && (
          <div className="border-t border-slate-700/50 px-3 pb-3 pt-2 space-y-2">

            {/* Loading state */}
            {archivedLoading && (
              <div className="flex items-center gap-2 py-3 justify-center">
                <RefreshCw size={13} className="animate-spin text-gray-500" />
                <span className="text-xs text-gray-500">Loading history…</span>
              </div>
            )}

            {/* Empty state */}
            {!archivedLoading && archivedGroups.length === 0 && (
              <p className="text-xs text-gray-500 text-center py-4">
                No deleted groups yet. When you delete an evaluation group its marks are archived here.
              </p>
            )}

            {/* Archived group rows */}
            {!archivedLoading && archivedGroups.map(ag => (
              <div
                key={ag.id}
                className="rounded-lg border border-slate-700/50 bg-slate-800/30 overflow-hidden"
              >
                {/* Group header row */}
                <div
                  className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-slate-700/30 transition"
                  onClick={() => setExpandedArchiveId(v => v === ag.id ? null : ag.id)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-white truncate">{ag.name}</span>
                      <span className="font-mono text-xs text-amber-300/70 bg-amber-500/10 px-2 py-0.5 rounded">
                        {ag.code}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="text-xs text-gray-500">
                        {ag.branch} · Batch {ag.grad_year}
                      </span>
                      <span className="text-xs text-gray-600">·</span>
                      <span className="text-xs text-gray-500">
                        {ag.marked_count} project{ag.marked_count !== 1 ? 's' : ''} marked
                      </span>
                      <span className="text-xs text-gray-600">·</span>
                      <span className="flex items-center gap-1 text-xs text-gray-500">
                        <Clock size={10} />
                        Deleted {new Date(ag.deleted_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Download Excel button */}
                    <button
                      onClick={e => { e.stopPropagation(); exportArchivedExcel(ag, college); }}
                      disabled={ag.marked_count === 0}
                      title="Download marks as Excel"
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-800/20 border border-emerald-700/40 text-emerald-300 hover:text-white hover:border-emerald-600 text-xs transition disabled:opacity-30"
                    >
                      <Download size={12} />
                      <span className="hidden sm:inline">Excel</span>
                    </button>
                    {expandedArchiveId === ag.id
                      ? <ChevronUp size={13} className="text-gray-400" />
                      : <ChevronDown size={13} className="text-gray-400" />}
                  </div>
                </div>

                {/* Expanded marks table */}
                {expandedArchiveId === ag.id && (
                  <div className="border-t border-slate-700/40 px-3 py-2">
                    {ag.marks.length === 0 ? (
                      <p className="text-xs text-gray-500 py-2 text-center">No marks recorded for this group.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-gray-500 border-b border-slate-700/40">
                              <th className="text-left py-1.5 pr-3 font-medium">Project</th>
                              <th className="text-left py-1.5 pr-3 font-medium">Author</th>
                              <th className="text-right py-1.5 pr-3 font-medium">Score</th>
                              <th className="text-right py-1.5 font-medium">Marked On</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-700/30">
                            {ag.marks.map(m => {
                              const pct = m.max_marks
                                ? Math.round((m.marks / m.max_marks) * 100)
                                : null;
                              return (
                                <tr key={m.project_id} className="hover:bg-slate-700/20">
                                  <td className="py-1.5 pr-3 text-gray-300 max-w-[180px] truncate">
                                    {m.title}
                                    {m.is_group_project && (
                                      <span className="ml-1 text-indigo-400/60 text-[10px]">(group)</span>
                                    )}
                                  </td>
                                  <td className="py-1.5 pr-3 text-gray-400 truncate max-w-[120px]">
                                    {m.author_name}
                                  </td>
                                  <td className="py-1.5 pr-3 text-right whitespace-nowrap">
                                    <span className="text-white font-medium">{m.marks}</span>
                                    <span className="text-gray-500">/{m.max_marks}</span>
                                    {pct !== null && (
                                      <span className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                        pct >= 75 ? 'bg-emerald-500/15 text-emerald-300'
                                          : pct >= 50 ? 'bg-yellow-500/15 text-yellow-300'
                                          : 'bg-red-500/15 text-red-300'
                                      }`}>
                                        {pct}%
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-1.5 text-right text-gray-500 whitespace-nowrap">
                                    {new Date(m.updated_at).toLocaleDateString()}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                        {/* Remarks summary if any */}
                        {ag.marks.some(m => m.remarks) && (
                          <div className="mt-2 space-y-1">
                            <p className="text-[10px] text-gray-600 uppercase tracking-wider">Remarks</p>
                            {ag.marks.filter(m => m.remarks).map(m => (
                              <div key={m.project_id} className="flex gap-2 text-xs text-gray-400">
                                <span className="text-gray-600 shrink-0">{m.title}:</span>
                                <span>{m.remarks}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {/* Refresh link */}
            {!archivedLoading && archivedGroups.length > 0 && (
              <button
                onClick={fetchArchivedGroups}
                className="text-xs text-gray-600 hover:text-gray-400 transition flex items-center gap-1 mx-auto pt-1"
              >
                <RefreshCw size={10} /> Refresh
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Stats cards ───────────────────────────────────────────────────── */}
      {stats && !loading && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <StatCard icon={Users}        color="text-cyan-400"    bg="bg-cyan-500/10"    label="Students Registered" value={stats.studentCount ?? 0} />
          <StatCard icon={BookOpen}     color="text-blue-400"    bg="bg-blue-500/10"    label="Total Projects"      value={stats.total} />
          <StatCard icon={CheckCircle2} color="text-emerald-400" bg="bg-emerald-500/10" label="Handover Ready"      value={stats.byStatus?.['Handover Ready'] ?? 0} />
          <StatCard icon={Wrench}       color="text-yellow-400"  bg="bg-yellow-500/10"  label="Need Maintainers"    value={stats.byStatus?.['Need Maintainers'] ?? 0} />
          <StatCard icon={GraduationCap} color="text-purple-400" bg="bg-purple-500/10"  label="Active FYPs"         value={stats.byStatus?.['Active FYP'] ?? 0} />
        </div>
      )}

      {/* ── Top tech stacks ───────────────────────────────────────────────── */}
      {stats?.topTechs && stats.topTechs.length > 0 && !loading && (
        <div className="glass rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 size={15} className="text-cyan-400" />
            <h3 className="text-sm font-semibold text-gray-200">Top Technologies Used</h3>
          </div>
          <div className="space-y-2">
            {stats.topTechs.map(({ name, count }) => {
              const pct = Math.round((count / stats.total) * 100);
              return (
                <div key={name} className="flex items-center gap-3">
                  <span className="text-xs text-gray-400 w-24 truncate shrink-0">{name}</span>
                  <div className="flex-1 bg-slate-700/50 rounded-full h-2">
                    <div className="bg-cyan-500 h-2 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs text-gray-400 w-8 text-right shrink-0">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── By graduation year ────────────────────────────────────────────── */}
      {stats?.byYear && Object.keys(stats.byYear).length > 1 && !loading && (
        <div className="glass rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <GraduationCap size={15} className="text-purple-400" />
            <h3 className="text-sm font-semibold text-gray-200">Projects by Graduation Year</h3>
          </div>
          <div className="flex flex-wrap gap-3">
            {Object.entries(stats.byYear).sort((a, b) => Number(b[0]) - Number(a[0])).map(([year, count]) => (
              <div key={year} className="flex items-center gap-2 bg-slate-800/60 px-3 py-2 rounded-lg">
                <span className="text-xs text-gray-400">Class of {year}</span>
                <span className="text-sm font-bold text-white">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Search + filter + view toggle + export bar ───────────────────── */}
      <div className="flex gap-3 items-center flex-wrap">

        {/* View mode dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowViewMenu(v => !v)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-slate-700 bg-slate-800/50 text-sm text-gray-300 hover:border-slate-500 transition shrink-0"
          >
            <BookOpen size={13} />
            <span className="max-w-[180px] truncate hidden sm:inline">{viewLabel}</span>
            <span className="sm:hidden">View</span>
            {showViewMenu ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          {showViewMenu && (
            <div className="absolute left-0 top-full mt-1 z-50 bg-slate-900 border border-slate-700 rounded-xl shadow-xl min-w-[220px] py-1">
              {groups.map(g => (
                <button
                  key={g.id}
                  onClick={() => { setActiveGroupId(g.id); setViewMode('myGroup'); setShowViewMenu(false); }}
                  className={`w-full text-left px-4 py-2.5 text-sm flex justify-between items-center hover:bg-slate-800 transition ${activeGroupId === g.id && viewMode === 'myGroup' ? 'text-indigo-300' : 'text-gray-300'}`}
                >
                  <span className="truncate">{g.name}</span>
                  <span className="text-xs text-gray-500 ml-2 shrink-0">{g.project_count} projects</span>
                </button>
              ))}
              {groups.length > 0 && <div className="border-t border-slate-700/50 my-1" />}
              <button
                onClick={() => { setViewMode('unassigned'); setShowViewMenu(false); }}
                className={`w-full text-left px-4 py-2.5 text-sm flex justify-between items-center hover:bg-slate-800 transition ${viewMode === 'unassigned' ? 'text-yellow-300' : 'text-gray-300'}`}
              >
                <span>Unassigned{activeGroup ? ` · Batch ${activeGroup.grad_year}` : ''}</span>
                <span className="text-xs text-gray-500 ml-2">{unassignedForActiveGroup.length} projects</span>
              </button>
              <button
                onClick={() => { setViewMode('full'); setShowViewMenu(false); }}
                className={`w-full text-left px-4 py-2.5 text-sm flex justify-between items-center hover:bg-slate-800 transition ${viewMode === 'full' ? 'text-cyan-300' : 'text-gray-300'}`}
              >
                <span>Full Department</span>
                <span className="text-xs text-gray-500 ml-2">{projects.length} projects</span>
              </button>
            </div>
          )}
        </div>

        <div className="relative flex-1 min-w-[180px]">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search projects..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-slate-800/50 border border-slate-700 rounded-full py-2.5 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white">
              <X size={13} />
            </button>
          )}
        </div>

        <button
          onClick={() => setShowFilters(v => !v)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-full border text-sm font-medium transition shrink-0 ${
            activeFilterCount > 0
              ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300'
              : 'bg-slate-800/50 border-slate-700 text-gray-300 hover:border-slate-600'
          }`}
        >
          <Filter size={14} />
          Filters
          {activeFilterCount > 0 && (
            <span className="bg-indigo-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold">
              {activeFilterCount}
            </span>
          )}
          {showFilters ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>

        {/* Export Excel (primary) */}
        <button
          onClick={() => exportExcel(projectsToShow, college, department, activeGroupId)}
          disabled={projectsToShow.length === 0}
          title="Export to Excel (.xlsx)"
          className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-emerald-700/50 bg-emerald-800/20 text-emerald-300 hover:text-white hover:border-emerald-600 text-sm transition disabled:opacity-40 shrink-0"
        >
          <Download size={14} />
          <span className="hidden sm:inline">Export Excel</span>
        </button>

        {/* Export CSV (secondary, legacy) */}
        <button
          onClick={() => exportCSV(projectsToShow, college, department)}
          disabled={projectsToShow.length === 0}
          title="Export to CSV"
          className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-slate-700 bg-slate-800/50 text-gray-300 hover:text-white hover:border-slate-500 text-sm transition disabled:opacity-40 shrink-0"
        >
          <Download size={14} />
          <span className="hidden sm:inline">CSV</span>
        </button>

        <button onClick={fetchDept} title="Refresh" className="p-2.5 rounded-full border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-white transition">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* ── Filter panel ─────────────────────────────────────────────────── */}
      {showFilters && (
        <div className="glass rounded-xl p-4 flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[140px]">
            <label className="text-xs text-gray-400 mb-1 block">Status</label>
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex-1 min-w-[130px]">
            <label className="text-xs text-gray-400 mb-1 block">Graduation Year</label>
            <select
              value={filterYear}
              onChange={e => setFilterYear(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Years</option>
              {projectGradYears.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div className="flex-1 min-w-[150px]">
            <label className="text-xs text-gray-400 mb-1 block">Tech Stack</label>
            <select
              value={filterTech}
              onChange={e => setFilterTech(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Technologies</option>
              {allTechs.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          {activeFilterCount > 0 && (
            <button
              onClick={clearFilters}
              className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm text-red-400 hover:text-red-300 transition"
            >
              Clear All
            </button>
          )}
        </div>
      )}

      {/* ── Active filter chips ───────────────────────────────────────────── */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap gap-2">
          {filterStatus && (
            <span onClick={() => setFilterStatus('')} className="flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs cursor-pointer hover:bg-indigo-500/25">
              {filterStatus} <X size={10} />
            </span>
          )}
          {filterYear && (
            <span onClick={() => setFilterYear('')} className="flex items-center gap-1 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs cursor-pointer hover:bg-purple-500/25">
              Class of {filterYear} <X size={10} />
            </span>
          )}
          {filterTech && (
            <span onClick={() => setFilterTech('')} className="flex items-center gap-1 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs cursor-pointer hover:bg-cyan-500/25">
              {filterTech} <X size={10} />
            </span>
          )}
        </div>
      )}

      {/* ── Unassigned notice banner ──────────────────────────────────────── */}
      {viewMode === 'myGroup' && unassignedForActiveGroup.length > 0 && !loading && activeGroup && (
        <div
          className="glass rounded-xl px-4 py-3 flex items-center justify-between gap-3 border border-yellow-500/20 cursor-pointer hover:border-yellow-500/40 transition"
          onClick={() => setViewMode('unassigned')}
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={14} className="text-yellow-400 shrink-0" />
            <p className="text-xs text-yellow-300">
              <span className="font-semibold">{unassignedForActiveGroup.length} project{unassignedForActiveGroup.length !== 1 ? 's' : ''}</span>
              {' '}from Batch {activeGroup.grad_year} have no evaluation group — click to review &amp; claim
            </p>
          </div>
          <ChevronDown size={13} className="text-gray-500 shrink-0" />
        </div>
      )}

      {/* ── Unassigned batch-scope info banner ───────────────────────────── */}
      {viewMode === 'unassigned' && !loading && activeGroup && (
        <div className="glass rounded-xl px-4 py-3 flex items-center gap-2 border border-indigo-500/20">
          <AlertCircle size={13} className="text-indigo-400 shrink-0" />
          <p className="text-xs text-indigo-300">
            Showing unassigned projects for <span className="font-semibold">Batch {activeGroup.grad_year}</span> only —
            matching your active group. Switch your active group to claim projects from a different batch.
          </p>
        </div>
      )}

      {/* ── Inline claim-needs-group banner (shown near the project list) ── */}
      {claimNoGroupBatch !== null && (
        <div className="glass rounded-xl px-4 py-3 flex items-start justify-between gap-3 border border-yellow-500/30 bg-yellow-500/5">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle size={14} className="text-yellow-400 shrink-0 mt-0.5" />
            <p className="text-xs text-yellow-200 leading-relaxed">
              To claim this project you need an evaluation group for{' '}
              <span className="font-semibold">
                {claimNoGroupBatch ? `Batch ${claimNoGroupBatch}` : 'this batch'}
              </span>
              . Create one using the button above and set the graduation year to{' '}
              <span className="font-semibold">{claimNoGroupBatch ?? 'match the project\'s batch'}</span>.
            </p>
          </div>
          <button
            onClick={() => setClaimNoGroupBatch(null)}
            className="shrink-0 p-1 rounded text-gray-500 hover:text-white transition"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* ── Project list ──────────────────────────────────────────────────── */}
      {loading && <DeptSkeleton />}

      {error && (
        <div className="glass rounded-xl p-8 text-center text-red-400">{error}</div>
      )}

      {!loading && !error && projectsToShow.length === 0 && (
        <div className="glass rounded-2xl p-12 text-center">
          <BookOpen size={48} className="text-indigo-400/30 mx-auto mb-4" strokeWidth={1} />
          <p className="text-white font-semibold">
            {viewMode === 'myGroup' && groups.length === 0
              ? 'Create an evaluation group to get started'
              : viewMode === 'myGroup' && groups.length > 0
                ? activeFilterCount > 0 || search
                  ? 'No projects match your filters'
                  : `No projects in "${activeGroup?.name}" yet`
                : viewMode === 'unassigned'
                  ? 'No unassigned projects'
                  : activeFilterCount > 0 || search
                    ? 'No projects match your filters'
                    : `No projects from the ${department} department yet`}
          </p>
          <p className="text-gray-500 text-sm mt-2 max-w-sm mx-auto">
            {viewMode === 'myGroup' && groups.length === 0
              ? 'Share your group code with students so their projects appear here.'
              : viewMode === 'myGroup' && groups.length > 0
                ? activeFilterCount > 0 || search
                  ? 'Try clearing your filters to see all projects in this group.'
                  : 'Students from your selected evaluation group will appear here once they add projects to the vault.'
                : viewMode === 'unassigned'
                  ? 'All projects in your department are assigned to evaluation groups.'
                  : 'Students from your department will appear here once they add projects to the vault.'}
          </p>
        </div>
      )}

      {!loading && !error && projectsToShow.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs text-gray-500 px-1">
            {projectsToShow.length} project{projectsToShow.length !== 1 ? 's' : ''}
            {viewMode === 'myGroup' && activeGroup ? ` in ${activeGroup.name}` : ''}
            {viewMode === 'unassigned' ? ' unassigned' : ''}
          </p>
          {projectsToShow.map(p => {
            const groupRubric = (viewMode === 'myGroup' && activeGroupId)
              ? getTemplateForGroup(activeGroupId)
              : (p.evaluation_group_id ? getTemplateForGroup(p.evaluation_group_id) : null);

            return (
              <DeptProjectRow
                key={p.id}
                project={p}
                viewMode={viewMode}
                isEditing={editingMarkId === p.id}
                markInput={markInput}
                maxMarkInput={maxMarkInput}
                remarkInput={remarkInput}
                savingMark={savingMark}
                markError={markError}
                rubricTemplate={groupRubric}
                onView={() => navigate(`/project/${p.id}`)}
                onEditMark={() => openMarkEditor(p)}
                onCancelMark={cancelMarkEditor}
                onSaveMark={() => saveMark(p.id)}
                onSaveRubricMark={(scores, total, max, remark) =>
                  saveRubricMark(p.id, scores, total, max, remark)
                }
                onMarkChange={setMarkInput}
                onMaxMarkChange={setMaxMarkInput}
                onRemarkChange={setRemarkInput}
                onClaim={() => claimProject(p.id, p.author_grad_year)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
interface StatCardProps {
  icon: LucideIcon;
  color: string;
  bg: string;
  label: string;
  value: number;
}

const StatCard = ({ icon: Icon, color, bg, label, value }: StatCardProps) => (
  <div className="glass rounded-2xl p-4 flex items-center gap-3">
    <div className={`${bg} p-2.5 rounded-xl shrink-0`}>
      <Icon size={18} className={color} />
    </div>
    <div>
      <p className="text-xs text-gray-400">{label}</p>
      <p className="text-lg font-bold text-white">{value}</p>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
interface DeptProjectRowProps {
  project: DeptProject;
  viewMode: ViewMode;
  isEditing: boolean;
  markInput: string;
  maxMarkInput: string;
  remarkInput: string;
  savingMark: boolean;
  markError: string;
  rubricTemplate: RubricTemplate | null;
  onView: () => void;
  onEditMark: () => void;
  onCancelMark: () => void;
  onSaveMark: () => void;
  onSaveRubricMark: (scores: CriterionScore[], total: number, max: number, remark: string) => void;
  onMarkChange: (v: string) => void;
  onMaxMarkChange: (v: string) => void;
  onRemarkChange: (v: string) => void;
  onClaim: () => void;
}

const DeptProjectRow = ({
  project: p, viewMode, isEditing,
  markInput, maxMarkInput, remarkInput,
  savingMark, markError,
  rubricTemplate,
  onView, onEditMark, onCancelMark, onSaveMark, onSaveRubricMark,
  onMarkChange, onMaxMarkChange, onRemarkChange,
  onClaim,
}: DeptProjectRowProps) => {
  const badge = statusColors[p.status ?? 'Unknown'] ?? statusColors['Unknown'];
  const hasMarks = p.faculty_marks != null;
  const members = p.group_members ?? [];

  const memberLabel = (m: GroupMember) =>
    m.full_name ? m.full_name : m.email.split('@')[0];

  // Pre-load existing rubric scores for this project (for edit mode)
  const savedScores = getProjectScores(p.id);

  return (
    <div className="glass rounded-xl p-4 flex flex-col gap-3 hover:border-indigo-500/30 transition group">
      {/* ── Main row ── */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 cursor-pointer" onClick={onView}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-semibold text-sm group-hover:text-indigo-300 transition truncate">{p.title}</h4>
            {p.is_group_project && (
              <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/25 shrink-0 font-medium">
                <Users size={10} /> Group Project
              </span>
            )}
            {p.status && (
              <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${badge.badge}`}>{p.status}</span>
            )}
            {/* Only show marks badge when the project is still inside an evaluation group.
                If the group was deleted (evaluation_group_id === null) the marks are stale
                and should not be visible to other faculty browsing the unassigned pool. */}
            {hasMarks && !isEditing && p.evaluation_group_id != null && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/20 shrink-0 font-mono">
                {p.faculty_marks}/{p.faculty_max_marks ?? 100}
              </span>
            )}
          </div>
          <p className="text-xs text-gray-400 mt-0.5">
            {p.author_name}
            {p.author_branch ? ` · ${p.author_branch}` : ''}
            {p.author_grad_year ? ` · Class of ${p.author_grad_year}` : ''}
          </p>
          {p.description && (
            <p className="text-xs text-gray-500 mt-1 line-clamp-1">{p.description}</p>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0" onClick={e => e.stopPropagation()}>
          <div className="hidden sm:flex flex-wrap gap-1">
            {(p.tech_stacks ?? []).filter(Boolean).slice(0, 3).map(t => (
              <span key={t} className="bg-slate-700 px-2 py-0.5 rounded text-xs">{t}</span>
            ))}
          </div>

          {p.live_link && (
            <a href={p.live_link} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:text-cyan-300 transition" title="View project">
              <ExternalLink size={14} />
            </a>
          )}

          {p.doc_url && (
            <button
              onClick={async () => {
                const token = localStorage.getItem('token');
                const res = await fetch(`${BASE_URL}/api/projects/${p.id}/doc`, {
                  headers: { Authorization: `Bearer ${token}` },
                });
                const { url } = await res.json() as { url?: string };
                if (url) window.open(url, '_blank');
              }}
              className="text-blue-400 hover:text-blue-300 transition text-xs"
              title="View report"
            >
              📄
            </button>
          )}

          {viewMode === 'unassigned' ? (
            <button
              onClick={onClaim}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 text-xs font-medium transition border border-indigo-500/30"
            >
              Claim
            </button>
          ) : viewMode === 'myGroup' && !isEditing ? (
            <button
              onClick={onEditMark}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition border ${
                hasMarks
                  ? 'bg-slate-700/60 hover:bg-slate-700 text-gray-300 border-slate-600'
                  : 'bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border-indigo-500/20'
              }`}
            >
              <Pencil size={11} />
              {hasMarks ? 'Edit Mark' : 'Add Mark'}
            </button>
          ) : null}
        </div>
      </div>

      {/* ── Group members panel ── */}
      {p.is_group_project && members.length > 0 && (
        <div className="border-t border-violet-500/15 pt-2.5 mt-0.5" onClick={e => e.stopPropagation()}>
          <p className="text-[11px] text-violet-400 font-semibold mb-1.5 flex items-center gap-1">
            <Users size={11} /> Team Members ({members.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {members.map(m => (
              <span
                key={m.user_id ?? m.email}
                title={m.email}
                className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border ${
                  m.is_lead
                    ? 'bg-indigo-500/10 border-indigo-500/25 text-indigo-300'
                    : 'bg-slate-700/60 border-slate-600/50 text-gray-300'
                }`}
              >
                {m.is_lead && (
                  <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-400 bg-indigo-500/20 px-1 py-0.5 rounded">
                    Lead
                  </span>
                )}
                <span className="font-medium">{memberLabel(m)}</span>
                {!m.full_name && (
                  <span className="text-gray-500 text-[10px]">({m.email})</span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Inline mark editor ── */}
      {isEditing && (
        <>
          {/* Rubric-based editor */}
          {rubricTemplate ? (
            <RubricMarkEditor
              template={rubricTemplate}
              initialScores={savedScores}
              remarkInput={remarkInput}
              savingMark={savingMark}
              markError={markError}
              onSave={onSaveRubricMark}
              onCancel={onCancelMark}
              onRemarkChange={onRemarkChange}
              isGroupProject={p.is_group_project}
              memberCount={members.length}
            />
          ) : (
            /* Plain editor (no rubric) — identical to the original */
            <div
              className="border-t border-slate-700/60 pt-3 space-y-2"
              onClick={e => e.stopPropagation()}
            >
              {p.is_group_project && members.length > 0 && (
                <p className="text-xs text-violet-300/80 flex items-center gap-1">
                  <Users size={11} />
                  This mark will apply to all {members.length} group member{members.length !== 1 ? 's' : ''}.
                </p>
              )}
              <div className="flex flex-wrap gap-2 items-end">
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Marks</label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={markInput}
                    onChange={e => onMarkChange(e.target.value)}
                    placeholder="85"
                    className="w-24 bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Out of</label>
                  <input
                    type="number"
                    min={1}
                    value={maxMarkInput}
                    onChange={e => onMaxMarkChange(e.target.value)}
                    className="w-20 bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="flex-1 min-w-[150px]">
                  <label className="text-xs text-gray-500 mb-1 block">Remarks (optional)</label>
                  <input
                    type="text"
                    value={remarkInput}
                    onChange={e => onRemarkChange(e.target.value)}
                    placeholder="e.g. Good frontend work"
                    maxLength={500}
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={onSaveMark}
                    disabled={savingMark}
                    className="px-4 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-medium transition disabled:opacity-50"
                  >
                    {savingMark ? 'Saving…' : 'Save'}
                  </button>
                  <button
                    onClick={onCancelMark}
                    className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-gray-300 text-xs transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
              {markError && (
                <p className="text-xs text-red-400 flex items-center gap-1">
                  <AlertCircle size={11} /> {markError}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

const DeptSkeleton = () => (
  <div className="space-y-3">
    {[...Array(3)].map((_, i) => (
      <div key={i} className="glass rounded-xl p-4 animate-pulse">
        <div className="flex items-center gap-3">
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-slate-700 rounded w-1/3" />
            <div className="h-3 bg-slate-800 rounded w-1/4" />
          </div>
          <div className="h-7 w-20 bg-slate-700 rounded-lg" />
        </div>
      </div>
    ))}
  </div>
);

export default FacultyDashboard;
