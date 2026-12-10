import type { InternalAxiosRequestConfig, AxiosResponse } from 'axios';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { tokenStorage } from './tokenStorage';

const LOCAL_MODE_KEY = 'career_os_local_mode';
const LOCAL_DATA_KEY = 'career_os_local_data_v1';
export const LOCAL_TOKEN = 'local-device-token';

interface LocalDbState {
  nextId: number;
  user: {
    id: number;
    email: string;
    displayName: string;
  };
  placements: any[];
  applications: any[];
  skills: any[];
  routines: any[];
  routineHistory: Record<string, number[]>;
  codingProblems: any[];
  codingProfile: any;
  savedJobs: any[];
  profile: any;
}

let memoryState: LocalDbState | null = null;
let localModeCached: boolean | null = null;
let localEngineInitialized = false;

function defaultState(): LocalDbState {
  return {
    nextId: 1,
    user: {
      id: 1,
      email: 'local@careeros.app',
      displayName: 'Local Workspace',
    },
    placements: [],
    applications: [],
    skills: [],
    routines: [],
    routineHistory: {},
    codingProblems: [],
    codingProfile: { leetcodeUsername: '', githubUsername: '', codeforcesHandle: '', dailyTarget: 2 },
    savedJobs: [],
    profile: {
      college: '',
      skills: '',
      githubUrl: '',
      linkedinUrl: '',
      portfolioUrl: '',
      location: '',
      emailAlerts: true,
      weeklyDigest: false,
    },
  };
}

function loadState(): LocalDbState {
  if (memoryState) return memoryState;
  try {
    const raw = localStorage.getItem(LOCAL_DATA_KEY);
    if (!raw) {
      const fresh = defaultState();
      memoryState = fresh;
      return fresh;
    }
    const parsed = JSON.parse(raw);
    const merged: LocalDbState = { ...defaultState(), ...parsed };
    memoryState = merged;
    return merged;
  } catch {
    const fresh = defaultState();
    memoryState = fresh;
    return fresh;
  }
}

function saveState(state: LocalDbState): void {
  memoryState = state;
  const serialized = JSON.stringify(state);
  try {
    localStorage.setItem(LOCAL_DATA_KEY, serialized);
  } catch {
    // Ignore storage quota errors
  }
  if (Capacitor.isNativePlatform()) {
    void Preferences.set({ key: LOCAL_DATA_KEY, value: serialized }).catch(() => {});
  }
}

function inDateRange(dateValue: unknown, startDate?: string, endDate?: string): boolean {
  if (!startDate && !endDate) return true;
  if (!dateValue) return false;
  const dateStr = String(dateValue).slice(0, 10);
  if (startDate && dateStr < startDate) return false;
  if (endDate && dateStr > endDate) return false;
  return true;
}

function paginate<T>(items: T[], params: Record<string, any> = {}) {
  const page = Number(params.page ?? 0);
  const size = Number(params.size ?? 20);
  const start = page * size;
  const content = items.slice(start, start + size);
  const totalElements = items.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  return {
    content,
    totalElements,
    totalPages,
    number: page,
    size,
  };
}

function extractLocalDetails(emailContent: string) {
  const text = emailContent || '';
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const subjectLine = lines.find((l) => /^subject:/i.test(l)) || '';
  const fromCompany =
    subjectLine.match(/(?:from|at|@)\s+([A-Z][A-Za-z0-9&._ -]{1,40})/i)?.[1]?.trim() ||
    text.match(/greetings from\s+([A-Z][A-Za-z0-9&._ -]{1,40})/i)?.[1]?.replace(/[!.,]+$/, '').trim() ||
    '';

  const roleMatch =
    text.match(/(?:role|position|for\s+(?:a|an)?)\s*[:\-]?\s*([A-Za-z0-9 /+-]{3,50}?(?:Intern|Engineer|Developer|Analyst|Designer|Associate|Manager))/i)?.[1]?.trim() ||
    '';

  const stipendMatch = text.match(/(?:stipend|salary)\s*[:\-]?\s*([^\n.;]{3,40})/i)?.[1]?.trim() || '';
  const ctcMatch = text.match(/(?:ctc|compensation|package)\s*[:\-]?\s*([^\n.;]{3,50})/i)?.[1]?.trim() || '';
  const urlMatch = text.match(/https?:\/\/[^\s)>]+/i)?.[0] || '';

  return {
    companyName: fromCompany,
    role: roleMatch,
    stipend: stipendMatch,
    ctc: ctcMatch,
    applicationLink: urlMatch,
    status: 'Applied',
    notes: text.slice(0, 500),
  };
}

function parseBody(data: unknown): any {
  if (!data) return {};
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return {};
    }
  }
  return data;
}

export const localEngine = {
  async init(): Promise<void> {
    if (localEngineInitialized) return;
    localEngineInitialized = true;

    if (Capacitor.isNativePlatform()) {
      try {
        const [{ value: modeVal }, { value: dataVal }] = await Promise.all([
          Preferences.get({ key: LOCAL_MODE_KEY }),
          Preferences.get({ key: LOCAL_DATA_KEY }),
        ]);

        if (modeVal !== null) {
          localModeCached = modeVal === 'true';
          try {
            if (localModeCached) localStorage.setItem(LOCAL_MODE_KEY, 'true');
            else localStorage.removeItem(LOCAL_MODE_KEY);
          } catch {
            // ignore
          }
        }

        if (dataVal) {
          const parsed = JSON.parse(dataVal);
          memoryState = { ...defaultState(), ...parsed };
          try {
            localStorage.setItem(LOCAL_DATA_KEY, dataVal);
          } catch {
            // ignore
          }
        } else {
          const fallback = loadState();
          void Preferences.set({ key: LOCAL_DATA_KEY, value: JSON.stringify(fallback) }).catch(() => {});
        }
      } catch {
        // Fallback cleanly to localStorage
      }
    }
  },

  isLocalMode(): boolean {
    try {
      if (localModeCached !== null) {
        return localModeCached || tokenStorage.getToken() === LOCAL_TOKEN;
      }
      return localStorage.getItem(LOCAL_MODE_KEY) === 'true' || tokenStorage.getToken() === LOCAL_TOKEN;
    } catch {
      return false;
    }
  },

  enableLocalMode(email?: string, displayName?: string) {
    const state = loadState();
    if (email) state.user.email = email;
    if (displayName) state.user.displayName = displayName;
    saveState(state);
    localModeCached = true;
    localStorage.setItem(LOCAL_MODE_KEY, 'true');
    if (Capacitor.isNativePlatform()) {
      void Preferences.set({ key: LOCAL_MODE_KEY, value: 'true' }).catch(() => {});
    }
    tokenStorage.setToken(LOCAL_TOKEN);
    return { token: LOCAL_TOKEN, user: state.user };
  },

  disableLocalMode() {
    localModeCached = false;
    localStorage.removeItem(LOCAL_MODE_KEY);
    if (Capacitor.isNativePlatform()) {
      void Preferences.remove({ key: LOCAL_MODE_KEY }).catch(() => {});
    }
    if (tokenStorage.getToken() === LOCAL_TOKEN) {
      tokenStorage.clearToken();
    }
  },

  getLocalUser() {
    return loadState().user;
  },

  async handleRequest(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
    const method = (config.method || 'GET').toUpperCase();
    const rawUrl = config.url || '';
    const path = rawUrl.split('?')[0];
    const params = config.params || {};
    const body = parseBody(config.data);
    const state = loadState();
    const nowIso = new Date().toISOString();

    const ok = (data: any, status = 200): AxiosResponse => ({
      data,
      status,
      statusText: 'OK (Local Device)',
      headers: {},
      config,
    });

    // --- Auth ---
    if (path === '/api/auth/me' && method === 'GET') {
      return ok(state.user);
    }
    if (path === '/api/auth/me/display-name' && method === 'PUT') {
      state.user.displayName = body.displayName || state.user.displayName;
      saveState(state);
      return ok(state.user);
    }
    if (path === '/api/profile' && method === 'GET') {
      return ok(state.profile || defaultState().profile);
    }
    if (path === '/api/profile' && method === 'PUT') {
      state.profile = { ...(state.profile || {}), ...body };
      saveState(state);
      return ok(state.profile);
    }
    if ((path === '/api/auth/login' || path === '/api/auth/register') && method === 'POST') {
      if (body.email) state.user.email = body.email;
      if (body.displayName) state.user.displayName = body.displayName;
      saveState(state);
      return ok({ token: LOCAL_TOKEN, user: state.user });
    }

    // --- Placements ---
    if (path === '/api/placements' && method === 'GET') {
      let items = [...state.placements];
      if (params.status) {
        items = items.filter((p) => p.status === params.status);
      }
      if (params.startDate || params.endDate) {
        items = items.filter(
          (p) =>
            inDateRange(p.assessmentDate, params.startDate, params.endDate) ||
            inDateRange(p.interviewDate, params.startDate, params.endDate)
        );
      }
      return ok(paginate(items.sort((a, b) => (b.id || 0) - (a.id || 0)), params));
    }
    if (path === '/api/placements' && method === 'POST') {
      const created = { ...body, id: state.nextId++, createdAt: nowIso, updatedAt: nowIso };
      state.placements.unshift(created);
      saveState(state);
      return ok(created, 201);
    }
    const placementMatch = path.match(/^\/api\/placements\/(\d+)$/);
    if (placementMatch) {
      const id = Number(placementMatch[1]);
      if (method === 'PUT') {
        const idx = state.placements.findIndex((p) => Number(p.id) === id);
        if (idx >= 0) {
          state.placements[idx] = { ...state.placements[idx], ...body, id, updatedAt: nowIso };
          saveState(state);
          return ok(state.placements[idx]);
        }
        return ok({ ...body, id });
      }
      if (method === 'DELETE') {
        state.placements = state.placements.filter((p) => Number(p.id) !== id);
        saveState(state);
        return ok({ deleted: true });
      }
    }
    if (path === '/api/analytics/dashboard' && method === 'GET') {
      const todayStr = new Date().toISOString().slice(0, 10);
      const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      const deadlinesToday = state.applications.filter((a) => String(a.deadline || '').slice(0, 10) === todayStr);
      const upcomingDeadlines = state.applications.filter((a) => {
        const d = String(a.deadline || '').slice(0, 10);
        return d > todayStr && d <= nextWeek;
      });
      const awaitingFeedback = state.applications.filter((a) => a.status === 'Applied' || a.status === 'Awaiting Feedback');
      const interviewsThisWeek = state.applications.filter((a) => a.status === 'Interview').length +
        state.placements.filter((p) => p.status === 'Interview' || p.status === 'Technical Round').length;
      const offersAwaitingDecision = state.placements.filter((p) => p.status === 'Offer').length;

      return ok({
        totalApplications: state.applications.length,
        deadlinesToday,
        deadlinesTodayCount: deadlinesToday.length,
        interviewsThisWeek,
        awaitingResponses: awaitingFeedback.length,
        offersAwaitingDecision,
        upcomingDeadlines,
        upcomingDeadlinesCount: upcomingDeadlines.length,
        awaitingFeedback,
        recentActivity: state.applications.slice(0, 5),
      });
    }
    if (path === '/api/analytics/applications' && method === 'GET') {
      const statusDistribution: Record<string, number> = {};
      const byType: Record<string, { total: number; accepted: number }> = {};
      for (const a of state.applications) {
        const s = a.status || 'Applied';
        statusDistribution[s] = (statusDistribution[s] || 0) + 1;
        const t = a.eventType || 'Other';
        byType[t] = byType[t] || { total: 0, accepted: 0 };
        byType[t].total++;
        if (s === 'Accepted') byType[t].accepted++;
      }
      const totalApplications = state.applications.length;
      const accepted = statusDistribution['Accepted'] || 0;
      const rejected = statusDistribution['Rejected'] || 0;
      const underReview = statusDistribution['UnderReview'] || 0;
      const overallAcceptanceRate = totalApplications > 0 ? Math.round((accepted / totalApplications) * 100) : 0;
      const conversionRates: Record<string, { rate: number; total: number; accepted: number }> = {};
      for (const [type, info] of Object.entries(byType)) {
        conversionRates[type] = {
          total: info.total,
          accepted: info.accepted,
          rate: info.total > 0 ? Math.round((info.accepted / info.total) * 100) : 0,
        };
      }
      return ok({
        summary: { totalApplications, accepted, rejected, underReview, overallAcceptanceRate },
        statusDistribution,
        conversionRates,
      });
    }
    if (path === '/api/analytics/placements' && method === 'GET') {
      const statusDistribution: Record<string, number> = {};
      for (const p of state.placements) {
        const s = p.status || 'APPLIED';
        statusDistribution[s] = (statusDistribution[s] || 0) + 1;
      }
      const total = state.placements.length;
      const count = (k: string) => statusDistribution[k] || 0;
      const assessments = count('ASSESSMENT_SCHEDULED') + count('ASSESSMENT_COMPLETED');
      const interviews = count('INTERVIEW_SCHEDULED') + count('INTERVIEW_COMPLETED');
      const offers = count('OFFER_RECEIVED');
      return ok({
        totalPlacements: total,
        saved: count('SAVED'),
        applied: count('APPLIED'),
        assessmentScheduled: count('ASSESSMENT_SCHEDULED'),
        assessmentCompleted: count('ASSESSMENT_COMPLETED'),
        interviewScheduled: count('INTERVIEW_SCHEDULED'),
        interviewCompleted: count('INTERVIEW_COMPLETED'),
        offerReceived: offers,
        rejected: count('REJECTED'),
        withdrawn: count('WITHDRAWN'),
        submitted: count('SUBMITTED'),
        assessmentConversion: total > 0 ? Math.round((assessments / total) * 100) : 0,
        interviewConversion: total > 0 ? Math.round((interviews / total) * 100) : 0,
        offerConversion: total > 0 ? Math.round((offers / total) * 100) : 0,
        statusDistribution,
      });
    }
    if (path === '/api/analytics/placements/trends' && method === 'GET') {
      const monthCounts = new Map<string, number>();
      for (const p of state.placements) {
        const dt = new Date(p.createdAt || Date.now());
        if (isNaN(dt.getTime())) continue;
        const label = dt.toLocaleString('en-US', { month: 'short', year: 'numeric' });
        monthCounts.set(label, (monthCounts.get(label) || 0) + 1);
      }
      return ok(Array.from(monthCounts.entries()).map(([month, count]) => ({ month, count })));
    }
    if ((path === '/api/placements/extract' || path === '/api/applications/extract') && method === 'POST') {
      return ok(extractLocalDetails(body.emailContent || ''));
    }
    if (path === '/api/placements/job-fit' && method === 'POST') {
      const jd = String(body.jobDescription || '').toLowerCase();
      const matchedSkills = state.skills
        .filter((s) => jd.includes(String(s.name || '').toLowerCase()))
        .map((s) => ({
          skill: s.name,
          candidateLevel: s.level || 'INTERMEDIATE',
          importance: 'HIGH',
        }));

      const commonKeywords = [
        'Java', 'Spring Boot', 'React', 'TypeScript', 'JavaScript', 'PostgreSQL',
        'Docker', 'Kubernetes', 'AWS', 'Python', 'Node.js', 'Redis', 'Kafka', 'Git',
      ];
      const matchedSet = new Set(matchedSkills.map((m) => String(m.skill).toLowerCase()));
      const missingSkills = commonKeywords
        .filter((kw) => jd.includes(kw.toLowerCase()) && !matchedSet.has(kw.toLowerCase()))
        .slice(0, 6)
        .map((kw) => ({
          skill: kw,
          importance: 'MEDIUM',
          recommendedCategory: 'BACKEND',
        }));

      const totalTargets = matchedSkills.length + missingSkills.length;
      const score = totalTargets > 0
        ? Math.min(95, Math.max(30, Math.round((matchedSkills.length / totalTargets) * 100)))
        : state.skills.length
        ? Math.min(90, Math.max(45, Math.round((matchedSkills.length / state.skills.length) * 100)))
        : 70;
      return ok({
        matchScore: score,
        summary: 'Analyzed locally on your device (connect to backend for Gemini AI deep analysis).',
        matchedSkills,
        missingSkills,
        weakSkills: [],
        recommendedActionItems: [
          'Highlight projects matching the core role requirements.',
          'Review DSA and system design fundamentals before the interview.',
        ],
        tailoredResumeBullets: [
          `Built and deployed production features aligned with ${body.role || 'Software Engineer'} responsibilities.`,
        ],
      });
    }
    if (path === '/api/placements/mock-interview' && method === 'POST') {
      const company = body.companyName || 'Target Company';
      const role = body.role || 'Software Engineer';
      return ok({
        companyName: company,
        role,
        overview: `Offline preparation guide for ${role} at ${company}.`,
        questions: [
          {
            id: 'q1',
            roundType: 'TECHNICAL',
            title: 'Core Project Deep Dive',
            question: `Walk me through a project that best prepares you for ${role} at ${company}.`,
            difficulty: 'MEDIUM',
            keyTalkingPoints: 'Architecture, trade-offs, performance metrics, and your direct ownership.',
            sampleAnswerSummary: 'Use STAR structure and quantify latency or reliability improvements.',
          },
          {
            id: 'q2',
            roundType: 'SYSTEM_DESIGN',
            title: 'API & Failure Handling',
            question: 'How do you design resilient APIs and handle downstream timeouts or offline states?',
            difficulty: 'MEDIUM',
            keyTalkingPoints: 'Retries with backoff, circuit breakers, idempotency, and caching.',
            sampleAnswerSummary: 'Explain stateless gateway validation, queueing writes, and graceful degradation.',
          },
          {
            id: 'q3',
            roundType: 'BEHAVIORAL',
            title: 'Debugging Under Pressure',
            question: 'Tell me about a tough production bug you diagnosed end-to-end.',
            difficulty: 'EASY',
            keyTalkingPoints: 'Root-cause isolation, logs/metrics, fix verification, and prevention.',
            sampleAnswerSummary: 'Describe how you reproduced the issue, fixed it cleanly, and added guardrails.',
          },
        ],
      });
    }
    if (path === '/api/placements/outreach' && method === 'POST') {
      const company = body.companyName || 'Target Company';
      const role = body.role || 'Software Engineer';
      const sender = state.user.displayName || 'Candidate';
      return ok({
        companyName: company,
        role,
        linkedinInmail: `Hi, I noticed the ${role} opening at ${company} and would love to connect and share my background.`,
        coldEmailSubject: `Application & Interest: ${role} at ${company}`,
        coldEmailBody: `Hi,\n\nI'm excited about the ${role} opportunity at ${company}. I've built full-stack and microservices projects and would appreciate a brief chat.\n\nBest regards,\n${sender}`,
        alumniReferralMessage: `Hi! I'm applying for the ${role} role at ${company} and noticed your experience there. Would you be open to sharing advice or referring me?`,
        personalizationTips: [
          `Mention a specific product or engineering blog post from ${company}.`,
          'Include a concise 1-line metric from your strongest project.',
        ],
      });
    }

    // --- Applications ---
    if (path === '/api/applications' && method === 'GET') {
      let items = [...state.applications];
      if (params.status) items = items.filter((a) => a.status === params.status);
      if (params.eventType) items = items.filter((a) => a.eventType === params.eventType);
      if (params.startDate || params.endDate) {
        items = items.filter((a) => inDateRange(a.deadline, params.startDate, params.endDate));
      }
      return ok(paginate(items, params));
    }
    if (path === '/api/applications' && method === 'POST') {
      const created = { ...body, id: state.nextId++, createdAt: nowIso, updatedAt: nowIso };
      state.applications.unshift(created);
      saveState(state);
      return ok(created, 201);
    }
    const appMatch = path.match(/^\/api\/applications\/(\d+)$/);
    if (appMatch) {
      const id = Number(appMatch[1]);
      if (method === 'PUT') {
        const idx = state.applications.findIndex((a) => Number(a.id) === id);
        if (idx >= 0) {
          state.applications[idx] = { ...state.applications[idx], ...body, id, updatedAt: nowIso };
          saveState(state);
          return ok(state.applications[idx]);
        }
        return ok({ ...body, id });
      }
      if (method === 'DELETE') {
        state.applications = state.applications.filter((a) => Number(a.id) !== id);
        saveState(state);
        return ok({ deleted: true });
      }
    }

    // --- Skills ---
    if (path === '/api/skills' && method === 'GET') {
      let items = [...state.skills];
      if (params.search) {
        const q = String(params.search).toLowerCase();
        items = items.filter((s) => String(s.name || '').toLowerCase().includes(q));
      }
      return ok(paginate(items, params));
    }
    if (path === '/api/skills' && method === 'POST') {
      const created = { ...body, id: state.nextId++ };
      state.skills.push(created);
      saveState(state);
      return ok(created, 201);
    }
    const skillMatch = path.match(/^\/api\/skills\/(\d+)$/);
    if (skillMatch) {
      const id = Number(skillMatch[1]);
      if (method === 'PUT') {
        const idx = state.skills.findIndex((s) => Number(s.id) === id);
        if (idx >= 0) {
          state.skills[idx] = { ...state.skills[idx], ...body, id };
          saveState(state);
          return ok(state.skills[idx]);
        }
        return ok({ ...body, id });
      }
      if (method === 'DELETE') {
        state.skills = state.skills.filter((s) => Number(s.id) !== id);
        saveState(state);
        return ok({ deleted: true });
      }
    }

    // --- Routines ---
    if (path === '/api/routines' && method === 'GET') {
      return ok(state.routines);
    }
    if (path === '/api/routines' && method === 'POST') {
      const created = {
        id: state.nextId++,
        userId: state.user.id,
        title: body.title || 'New Routine',
        displayOrder: body.displayOrder ?? state.routines.length,
        completed: false,
        createdAt: nowIso,
      };
      state.routines.push(created);
      saveState(state);
      return ok(created, 201);
    }
    const routineToggleMatch = path.match(/^\/api\/routines\/(\d+)\/toggle$/);
    if (routineToggleMatch && method === 'PUT') {
      const id = Number(routineToggleMatch[1]);
      const task = state.routines.find((r) => Number(r.id) === id);
      if (task) {
        task.completed = !task.completed;
        task.updatedAt = nowIso;
        const todayKey = new Date().toISOString().slice(0, 10);
        const history = state.routineHistory || {};
        const list = Array.isArray(history[todayKey]) ? [...history[todayKey]] : [];
        if (task.completed) {
          if (!list.includes(id)) list.push(id);
        } else {
          const idx = list.indexOf(id);
          if (idx >= 0) list.splice(idx, 1);
        }
        history[todayKey] = list;
        state.routineHistory = history;
        saveState(state);
        return ok({ completed: task.completed });
      }
      return ok({ completed: false });
    }
    const routineMatch = path.match(/^\/api\/routines\/(\d+)$/);
    if (routineMatch) {
      const id = Number(routineMatch[1]);
      if (method === 'PUT') {
        const idx = state.routines.findIndex((r) => Number(r.id) === id);
        if (idx >= 0) {
          state.routines[idx] = { ...state.routines[idx], ...body, id, updatedAt: nowIso };
          saveState(state);
          return ok(state.routines[idx]);
        }
        return ok({ ...body, id });
      }
      if (method === 'DELETE') {
        state.routines = state.routines.filter((r) => Number(r.id) !== id);
        saveState(state);
        return ok({ deleted: true });
      }
    }
    if (path === '/api/routines/reports' && method === 'GET') {
      const dayNames = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
      const total = state.routines.length || 1;
      const done = state.routines.filter((r) => r.completed).length;
      const todayPct = state.routines.length > 0 ? Math.round((done / total) * 100) : 0;
      const weeklyCompletion: Record<string, number> = {
        MONDAY: 0, TUESDAY: 0, WEDNESDAY: 0, THURSDAY: 0, FRIDAY: 0, SATURDAY: 0, SUNDAY: 0,
      };
      const history = state.routineHistory || {};
      const now = new Date();
      for (let i = 0; i < 7; i++) {
        const d = new Date(now.getTime() - i * 86400000);
        const key = d.toISOString().slice(0, 10);
        const dayLabel = dayNames[d.getDay()];
        const completedIds = Array.isArray(history[key]) ? history[key] : [];
        weeklyCompletion[dayLabel] = i === 0
          ? todayPct
          : state.routines.length > 0
          ? Math.min(100, Math.round((completedIds.length / total) * 100))
          : 0;
      }
      const values = Object.values(weeklyCompletion);
      const weeklyAverage = Math.round(values.reduce((sum, v) => sum + v, 0) / 7);
      const bestEntry = Object.entries(weeklyCompletion).sort((a, b) => b[1] - a[1])[0];
      return ok({
        weeklyCompletion,
        weeklyAverage,
        currentStreak: done > 0 ? 1 : 0,
        longestStreak: done > 0 ? 1 : 0,
        bestDay: bestEntry && bestEntry[1] > 0 ? bestEntry[0] : 'N/A',
      });
    }
    if (path === '/api/routines/sync-activity' && method === 'POST') {
      return ok({
        hasActivityToday: false,
        githubEventsToday: 0,
        latestRepo: '',
        leetcodeSolvedToday: 0,
        completedTaskTitles: [],
        message: 'External activity sync requires an internet connection.',
      });
    }

    // --- Coding Service ---
    if (path === '/api/coding/problems' && method === 'GET') {
      return ok([...state.codingProblems].sort((a, b) => (b.id || 0) - (a.id || 0)));
    }
    if (path === '/api/coding/problems' && method === 'POST') {
      const created = { ...body, id: state.nextId++, solvedAt: nowIso };
      state.codingProblems.unshift(created);
      saveState(state);
      return ok(created, 201);
    }
    const codingMatch = path.match(/^\/api\/coding\/problems\/(\d+)$/);
    if (codingMatch) {
      const id = Number(codingMatch[1]);
      if (method === 'PUT') {
        const idx = state.codingProblems.findIndex((p) => Number(p.id) === id);
        if (idx >= 0) {
          state.codingProblems[idx] = { ...state.codingProblems[idx], ...body, id };
          saveState(state);
          return ok(state.codingProblems[idx]);
        }
        return ok({ ...body, id });
      }
      if (method === 'DELETE') {
        state.codingProblems = state.codingProblems.filter((p) => Number(p.id) !== id);
        saveState(state);
        return ok({ deleted: true });
      }
    }
    if (path === '/api/coding/profile' && method === 'GET') {
      return ok(state.codingProfile || { dailyTarget: 2 });
    }
    if (path === '/api/coding/profile' && method === 'PUT') {
      state.codingProfile = { ...(state.codingProfile || {}), ...body };
      saveState(state);
      return ok(state.codingProfile);
    }
    if (path === '/api/coding/stats' && method === 'GET') {
      const all = state.codingProblems;
      const byTopic: Record<string, number> = {};
      for (const s of all) {
        const t = s.topic || 'General';
        byTopic[t] = (byTopic[t] || 0) + 1;
      }
      return ok({
        totalProblems: all.length,
        totalSolved: all.filter((s) => s.status === 'SOLVED').length,
        easyCount: all.filter((s) => s.difficulty === 'EASY').length,
        mediumCount: all.filter((s) => s.difficulty === 'MEDIUM').length,
        hardCount: all.filter((s) => s.difficulty === 'HARD').length,
        byTopic,
        dailyTarget: state.codingProfile?.dailyTarget ?? 2,
        profile: state.codingProfile,
      });
    }
    if (path === '/api/coding/sync' && method === 'POST') {
      return ok({ leetcodeRecentCount: 0, githubEventsToday: 0, syncedAt: nowIso });
    }

    // --- Job Service ---
    if (path === '/api/jobs' && method === 'GET') {
      let items = [...state.savedJobs];
      if (params.status) items = items.filter((j) => j.status === params.status);
      return ok(items.sort((a, b) => (b.id || 0) - (a.id || 0)));
    }
    if (path === '/api/jobs' && method === 'POST') {
      const created = { ...body, id: state.nextId++, createdAt: nowIso };
      state.savedJobs.unshift(created);
      saveState(state);
      return ok(created, 201);
    }
    const jobMatch = path.match(/^\/api\/jobs\/(\d+)$/);
    if (jobMatch) {
      const id = Number(jobMatch[1]);
      if (method === 'PUT') {
        const idx = state.savedJobs.findIndex((j) => Number(j.id) === id);
        if (idx >= 0) {
          state.savedJobs[idx] = { ...state.savedJobs[idx], ...body, id };
          saveState(state);
          return ok(state.savedJobs[idx]);
        }
        return ok({ ...body, id });
      }
      if (method === 'DELETE') {
        state.savedJobs = state.savedJobs.filter((j) => Number(j.id) !== id);
        saveState(state);
        return ok({ deleted: true });
      }
    }
    if (path === '/api/jobs/feed' && method === 'GET') {
      try {
        const q = encodeURIComponent(String(params.query || 'software engineer').trim());
        const res = await fetch(`https://remotive.com/api/remote-jobs?limit=15&search=${q}`);
        if (res.ok) {
          const json = await res.json();
          const jobs = Array.isArray(json?.jobs) ? json.jobs : [];
          return ok(
            jobs.map((job: any) => ({
              externalId: String(job.id ?? ''),
              company: job.company_name || 'Company',
              title: job.title || 'Role',
              location: job.candidate_required_location || 'Remote',
              jobType: String(job.job_type || 'FULL_TIME').toUpperCase(),
              salaryRange: job.salary || '',
              applyUrl: job.url || '',
              source: 'REMOTIVE',
              tags: job.category || 'Engineering',
            }))
          );
        }
      } catch {
        // Offline or network blocked; return empty feed gracefully
      }
      return ok([]);
    }

    return ok({});
  },
};
