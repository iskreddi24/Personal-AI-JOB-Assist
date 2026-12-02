import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AIConversationRecord,
  ApplicationStage,
  AuditLogRecord,
  CandidateExperience,
  CandidateProfile,
  CandidateProject,
  CandidateSkill,
  CertificationRecord,
  CommunicationRecord,
  CompanyRecord,
  CoverLetterRecord,
  EducationRecord,
  InterviewSessionRecord,
  JobApplicationRecord,
  JobMatchRecord,
  JobRecord,
  JobSearchConfigRecord,
  JobSearchExecutionRecord,
  JobSourceRecord,
  ReminderRecord,
  ResumeRecord,
  TailoredResumeRecord,
} from '../types/career';

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

const inflightOwnerClaims = new Map<string, Promise<void>>();
const inflightBootstrap = new Map<string, Promise<void>>();

export async function claimOrVerifyOwner(user: User): Promise<void> {
  if (!user.emailVerified) {
    throw new Error('Your Google account email must be verified.');
  }

  const existingPromise = inflightOwnerClaims.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    const ownerLockRef = doc(db, 'config', 'owner');
    const ownerRootRef = doc(db, 'owners', user.uid);

    try {
      // Step 1: Atomically verify or claim /config/owner (all reads before writes)
      await runTransaction(db, async (tx) => {
        const lockSnap = await tx.get(ownerLockRef);
        if (!lockSnap.exists()) {
          tx.set(ownerLockRef, {
            ownerUid: user.uid,
            email: user.email || '',
            createdAt: serverTimestamp(),
          });
        } else {
          const data = lockSnap.data();
          if (data?.ownerUid && data.ownerUid !== user.uid) {
            throw new Error(
              'Access denied: This private career assistant is locked to its registered owner account.'
            );
          }
        }
      });

      // Step 2: Create /owners/{uid} after /config/owner is committed so isClaimedOwner() succeeds
      const rootSnap = await getDoc(ownerRootRef);
      if (!rootSnap.exists()) {
        await setDoc(ownerRootRef, {
          ownerUid: user.uid,
          fullName: user.displayName || 'Induri Siva Krishna Reddy',
          email: user.email || '',
          preferredRoles: [
            'Java Developer',
            'Full Stack Developer',
            'Software Engineer',
            'Backend Developer',
            'Frontend Developer',
          ],
          preferredLocations: ['Hyderabad', 'Remote'],
          workModes: ['Remote', 'Hybrid', 'Onsite'],
          excludeTraining: true,
          excludeBpo: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'config/owner');
    } finally {
      inflightOwnerClaims.delete(user.uid);
    }
  })();

  inflightOwnerClaims.set(user.uid, task);
  return task;
}

export async function logAuditEvent(
  ownerUid: string,
  action: string,
  resourceType: string,
  resourceId?: string,
  details?: string
): Promise<void> {
  const colPath = `owners/${ownerUid}/auditLogs`;
  try {
    await addDoc(collection(db, colPath), {
      ownerUid,
      action,
      resourceType,
      ...(resourceId ? { resourceId } : {}),
      ...(details ? { details } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write warning:', err);
  }
}

export function subscribeOwnerProfile(
  ownerUid: string,
  cb: (profile: CandidateProfile | null) => void
): Unsubscribe {
  const path = `owners/${ownerUid}`;
  return onSnapshot(
    doc(db, 'owners', ownerUid),
    (snap) => {
      cb(snap.exists() ? (snap.data() as CandidateProfile) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export async function saveOwnerProfile(
  ownerUid: string,
  updates: Partial<CandidateProfile>
): Promise<void> {
  const path = `owners/${ownerUid}`;
  const ref = doc(db, 'owners', ownerUid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerUid: _u, createdAt: _c, ...safeUpdates } = updates as Record<string, any>;
      await updateDoc(
        ref,
        stripUndefined({
          ...safeUpdates,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await setDoc(
        ref,
        stripUndefined({
          ...updates,
          ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function toSortableMs(val: any): number {
  if (!val) return 0;
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function subscribeSubcollection<T>(
  ownerUid: string,
  subcollection: string,
  cb: (items: T[]) => void,
  orderField: string = 'createdAt',
  direction: 'asc' | 'desc' = 'desc'
): Unsubscribe {
  const colPath = `owners/${ownerUid}/${subcollection}`;
  const q = query(collection(db, colPath), where('ownerUid', '==', ownerUid));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Record<string, any>) }))
        .sort((a, b) => {
          const msA = toSortableMs(a[orderField]);
          const msB = toSortableMs(b[orderField]);
          return direction === 'asc' ? msA - msB : msB - msA;
        }) as T[];
      cb(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, colPath)
  );
}

export async function createSubdoc<T extends Record<string, any>>(
  ownerUid: string,
  subcollection: string,
  data: Omit<T, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const colPath = `owners/${ownerUid}/${subcollection}`;
  const appendOnly = subcollection === 'searchRuns' || subcollection === 'auditLogs';
  try {
    const ref = await addDoc(
      collection(db, colPath),
      stripUndefined({
        ...data,
        ownerUid,
        createdAt: serverTimestamp(),
        ...(appendOnly ? {} : { updatedAt: serverTimestamp() }),
      })
    );
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, colPath);
  }
}

export async function updateSubdoc<T extends Record<string, any>>(
  ownerUid: string,
  subcollection: string,
  id: string,
  updates: Partial<T>
): Promise<void> {
  const docPath = `owners/${ownerUid}/${subcollection}/${id}`;
  try {
    await updateDoc(
      doc(db, colPathFor(ownerUid, subcollection), id),
      stripUndefined({
        ...updates,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

function colPathFor(ownerUid: string, subcollection: string): string {
  return `owners/${ownerUid}/${subcollection}`;
}

export async function deleteSubdoc(
  ownerUid: string,
  subcollection: string,
  id: string
): Promise<void> {
  const docPath = `owners/${ownerUid}/${subcollection}/${id}`;
  try {
    await deleteDoc(doc(db, colPathFor(ownerUid, subcollection), id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

export async function setActiveResume(ownerUid: string, resumeId: string): Promise<void> {
  const colPath = `owners/${ownerUid}/resumes`;
  try {
    const snap = await getDocs(
      query(collection(db, colPath), where('ownerUid', '==', ownerUid))
    );
    for (const d of snap.docs) {
      await updateDoc(d.ref, {
        isActive: d.id === resumeId,
        updatedAt: serverTimestamp(),
      });
    }
    await logAuditEvent(ownerUid, 'SET_ACTIVE_RESUME', 'resume', resumeId);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, colPath);
  }
}

export async function upsertJobMatch(
  ownerUid: string,
  jobId: string,
  matchData: Omit<JobMatchRecord, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const docPath = `owners/${ownerUid}/jobMatches/${jobId}`;
  try {
    const ref = doc(db, `owners/${ownerUid}/jobMatches`, jobId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const { ownerUid: _u, jobId: _j, ...safeMatchUpdates } = matchData as Record<string, any>;
      await updateDoc(
        ref,
        stripUndefined({
          ...safeMatchUpdates,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await setDoc(
        ref,
        stripUndefined({
          ...matchData,
          ownerUid,
          jobId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    return jobId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

export async function ensureInitialJobSourcesAndConfig(ownerUid: string): Promise<void> {
  const existingTask = inflightBootstrap.get(ownerUid);
  if (existingTask) return existingTask;

  const task = (async () => {
    const sourcesCol = `owners/${ownerUid}/jobSources`;
    const configDocRef = doc(db, `owners/${ownerUid}/searchConfigs`, 'default');

    try {
      const existingSources = await getDocs(
        query(collection(db, sourcesCol), where('ownerUid', '==', ownerUid))
      );
    if (existingSources.empty) {
      const defaults: Array<Omit<JobSourceRecord, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>> = [
        {
          adapterType: 'remotive',
          name: 'Remotive Software Dev Feed',
          accessType: 'public_feed',
          enabled: true,
          healthStatus: 'healthy',
          jobsFoundCount: 0,
        },
        {
          adapterType: 'arbeitnow',
          name: 'Arbeitnow Job Board API',
          accessType: 'public_feed',
          enabled: true,
          healthStatus: 'healthy',
          jobsFoundCount: 0,
        },
        {
          adapterType: 'remoteok',
          name: 'RemoteOK Public JSON Feed',
          accessType: 'public_feed',
          enabled: true,
          healthStatus: 'healthy',
          jobsFoundCount: 0,
        },
        {
          adapterType: 'greenhouse',
          name: 'Greenhouse ATS Board (Configure Token)',
          boardTokenOrUrl: '',
          accessType: 'official_api',
          enabled: false,
          healthStatus: 'unconfigured',
          lastError: 'Enter a company Greenhouse board token (e.g. razorpay, stripe) to enable.',
          jobsFoundCount: 0,
        },
        {
          adapterType: 'lever',
          name: 'Lever ATS Board (Configure Slug)',
          boardTokenOrUrl: '',
          accessType: 'official_api',
          enabled: false,
          healthStatus: 'unconfigured',
          lastError: 'Enter a company Lever slug to enable.',
          jobsFoundCount: 0,
        },
        {
          adapterType: 'linkedin',
          name: 'LinkedIn Jobs',
          accessType: 'restricted',
          enabled: false,
          healthStatus: 'blocked',
          lastError: 'Automated scraping blocked without partner API. Use Manual Job URL Import.',
          jobsFoundCount: 0,
        },
        {
          adapterType: 'naukri',
          name: 'Naukri',
          accessType: 'restricted',
          enabled: false,
          healthStatus: 'blocked',
          lastError: 'Automated scraping blocked without partner API. Use Manual Job URL Import.',
          jobsFoundCount: 0,
        },
        {
          adapterType: 'indeed',
          name: 'Indeed',
          accessType: 'restricted',
          enabled: false,
          healthStatus: 'blocked',
          lastError: 'Automated scraping blocked without publisher API. Use Manual Job URL Import.',
          jobsFoundCount: 0,
        },
      ];

      for (const src of defaults) {
        await addDoc(
          collection(db, sourcesCol),
          stripUndefined({
            ...src,
            ownerUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }

    const cfgSnap = await getDoc(configDocRef);
    if (!cfgSnap.exists()) {
      const defaultCfg: Omit<JobSearchConfigRecord, 'id' | 'createdAt' | 'updatedAt'> = {
        ownerUid,
        keywords: ['Java', 'Spring Boot', 'React', 'Full Stack', 'Software Engineer'],
        locations: ['Hyderabad', 'Remote', 'Bengaluru'],
        workModes: ['Remote', 'Hybrid', 'Onsite'],
        minSalaryLpa: 4,
        experienceLevels: ['0-2 years', '1-3 years'],
        excludeKeywords: ['voice process', 'bpo', 'telecaller'],
        intervalMinutes: 180,
        enabled: false,
      };
      await setDoc(configDocRef, {
        ...defaultCfg,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, sourcesCol);
  } finally {
    inflightBootstrap.delete(ownerUid);
  }
  })();

  inflightBootstrap.set(ownerUid, task);
  return task;
}

export async function loadEditableStarterContext(ownerUid: string, ownerEmail: string): Promise<void> {
  await saveOwnerProfile(ownerUid, {
    fullName: 'Induri Siva Krishna Reddy',
    headline: 'Java Full Stack & Software Developer (Spring Boot · React · REST APIs · SQL)',
    email: ownerEmail,
    location: 'Hyderabad, India',
    currentCompany: 'Sri Balaji Ads',
    yearsExperience: 1,
    noticePeriod: 'Immediate / 15 Days',
    immediateJoiner: true,
    preferredRoles: [
      'Java Developer',
      'Full Stack Developer',
      'Software Engineer',
      'Backend Developer',
      'React Developer',
    ],
    preferredLocations: ['Hyderabad', 'Remote', 'Bengaluru'],
    minSalaryLpa: 4,
    workModes: ['Remote', 'Hybrid', 'Onsite'],
    excludeTraining: true,
    excludeBpo: true,
    summary:
      'Software Developer with 1+ year of production full-stack experience building Java Spring Boot REST services, React frontends, SQL schemas, and interactive real-time web applications.',
  });

  const starterSkills: Array<Omit<CandidateSkill, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>> = [
    { name: 'Java', category: 'Backend', proficiency: 'Proficient', yearsUsed: 1.5, verified: true },
    { name: 'Spring Boot', category: 'Backend', proficiency: 'Proficient', yearsUsed: 1, verified: true },
    { name: 'REST API', category: 'Backend', proficiency: 'Proficient', yearsUsed: 1, verified: true },
    { name: 'React', category: 'Frontend', proficiency: 'Proficient', yearsUsed: 1, verified: true },
    { name: 'JavaScript', category: 'Frontend', proficiency: 'Proficient', yearsUsed: 1.5, verified: true },
    { name: 'TypeScript', category: 'Frontend', proficiency: 'Intermediate', yearsUsed: 0.8, verified: true },
    { name: 'Tailwind CSS', category: 'Frontend', proficiency: 'Proficient', yearsUsed: 1, verified: true },
    { name: 'MySQL', category: 'Database', proficiency: 'Proficient', yearsUsed: 1, verified: true },
    { name: 'PostgreSQL', category: 'Database', proficiency: 'Intermediate', yearsUsed: 0.8, verified: true },
    { name: 'Git', category: 'Tools', proficiency: 'Proficient', yearsUsed: 1.5, verified: true },
  ];

  const existingSkills = await getDocs(
    query(collection(db, `owners/${ownerUid}/skills`), where('ownerUid', '==', ownerUid))
  );
  if (existingSkills.empty) {
    for (const sk of starterSkills) {
      await createSubdoc<CandidateSkill>(ownerUid, 'skills', sk);
    }
  }

  const existingExp = await getDocs(
    query(collection(db, `owners/${ownerUid}/experiences`), where('ownerUid', '==', ownerUid))
  );
  if (existingExp.empty) {
    await createSubdoc<CandidateExperience>(ownerUid, 'experiences', {
      company: 'Sri Balaji Ads',
      role: 'Software Developer',
      location: 'Hyderabad / Onsite',
      startDate: '2024-06',
      isCurrent: true,
      responsibilities: [
        'Developed and maintained backend APIs and frontend modules for business operations and campaign workflows.',
        'Built responsive web interfaces using React, JavaScript, and modern CSS frameworks.',
        'Designed relational database queries and maintained clean integration across services.',
      ],
      technologies: ['Java', 'Spring Boot', 'React', 'JavaScript', 'MySQL', 'REST API'],
    });
  }

  await logAuditEvent(
    ownerUid,
    'LOAD_STARTER_CONTEXT',
    'profile',
    ownerUid,
    'Loaded editable starter profile context for Induri Siva Krishna Reddy.'
  );
}

export async function advanceApplicationStage(
  ownerUid: string,
  app: JobApplicationRecord,
  newStage: ApplicationStage,
  note?: string
): Promise<void> {
  if (!app.id) return;
  const now = new Date().toISOString();
  const nextTimeline = [
    ...(app.timeline || []),
    {
      stage: newStage,
      timestamp: now,
      note: note || `Moved to ${newStage}`,
    },
  ];
  await updateSubdoc<JobApplicationRecord>(ownerUid, 'applications', app.id, {
    stage: newStage,
    timeline: nextTimeline,
    ...(newStage === 'Applied' && !app.appliedAt ? { appliedAt: now } : {}),
  });
  await logAuditEvent(
    ownerUid,
    'APPLICATION_STAGE_CHANGED',
    'application',
    app.id,
    `${app.company} (${app.jobTitle}): ${app.stage} -> ${newStage}`
  );
}

export type WorkspaceSubscriptions = {
  profile: CandidateProfile | null;
  skills: CandidateSkill[];
  experiences: CandidateExperience[];
  projects: CandidateProject[];
  education: EducationRecord[];
  certifications: CertificationRecord[];
  resumes: ResumeRecord[];
  tailoredResumes: TailoredResumeRecord[];
  jobSources: JobSourceRecord[];
  searchConfigs: JobSearchConfigRecord[];
  searchExecutions: JobSearchExecutionRecord[];
  jobs: JobRecord[];
  matches: JobMatchRecord[];
  applications: JobApplicationRecord[];
  coverLetters: CoverLetterRecord[];
  companies: CompanyRecord[];
  communications: CommunicationRecord[];
  interviewSessions: InterviewSessionRecord[];
  reminders: ReminderRecord[];
  conversations: AIConversationRecord[];
  auditLogs: AuditLogRecord[];
};
