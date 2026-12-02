import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Save, Trash2, UserCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  createSubdoc,
  deleteSubdoc,
  loadEditableStarterContext,
  saveOwnerProfile,
} from '../lib/firestoreStore';
import type {
  CandidateExperience,
  CandidateProject,
  CandidateSkill,
  CertificationRecord,
  EducationRecord,
  SkillCategory,
  SkillProficiency,
} from '../types/career';

export const CareerProfilePage: React.FC = () => {
  const { user } = useAuth();
  const {
    profile,
    skills,
    experiences,
    projects,
    education,
    certifications,
    resumes,
    showToast,
  } = useWorkspace();

  const [fullName, setFullName] = useState('');
  const [headline, setHeadline] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [currentCompany, setCurrentCompany] = useState('');
  const [yearsExperience, setYearsExperience] = useState(1);
  const [noticePeriod, setNoticePeriod] = useState('');
  const [minSalaryLpa, setMinSalaryLpa] = useState(4);
  const [preferredRoles, setPreferredRoles] = useState('');
  const [preferredLocations, setPreferredLocations] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [summary, setSummary] = useState('');

  // Quick Add states
  const [skillName, setSkillName] = useState('');
  const [skillCategory, setSkillCategory] = useState<SkillCategory>('Backend');
  const [skillProf, setSkillProf] = useState<SkillProficiency>('Proficient');

  const [expCompany, setExpCompany] = useState('');
  const [expRole, setExpRole] = useState('');
  const [expStart, setExpStart] = useState('');
  const [expTech, setExpTech] = useState('');
  const [expResp, setExpResp] = useState('');

  const [projTitle, setProjTitle] = useState('');
  const [projTech, setProjTech] = useState('');
  const [projDesc, setProjDesc] = useState('');

  const [eduInst, setEduInst] = useState('');
  const [eduDegree, setEduDegree] = useState('');
  const [eduYear, setEduYear] = useState('');

  const [certName, setCertName] = useState('');
  const [certIssuer, setCertIssuer] = useState('');

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName || '');
    setHeadline(profile.headline || '');
    setPhone(profile.phone || '');
    setLocation(profile.location || '');
    setCurrentCompany(profile.currentCompany || '');
    setYearsExperience(profile.yearsExperience ?? 1);
    setNoticePeriod(profile.noticePeriod || '');
    setMinSalaryLpa(profile.minSalaryLpa ?? 4);
    setPreferredRoles((profile.preferredRoles || []).join(', '));
    setPreferredLocations((profile.preferredLocations || []).join(', '));
    setLinkedinUrl(profile.linkedinUrl || '');
    setGithubUrl(profile.githubUrl || '');
    setPortfolioUrl(profile.portfolioUrl || '');
    setSummary(profile.summary || '');
  }, [profile]);

  const completeness = useMemo(() => {
    const checks = [
      Boolean(fullName.trim()),
      Boolean(headline.trim()),
      Boolean(summary.trim()),
      Boolean(location.trim()),
      skills.length >= 3,
      experiences.length >= 1,
      projects.length >= 1,
      education.length >= 1,
      resumes.length >= 1,
      Boolean(githubUrl.trim() || linkedinUrl.trim()),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [fullName, headline, summary, location, skills, experiences, projects, education, resumes, githubUrl, linkedinUrl]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    await saveOwnerProfile(user.uid, {
      fullName: fullName.trim(),
      headline: headline.trim(),
      phone: phone.trim() || undefined,
      location: location.trim(),
      currentCompany: currentCompany.trim() || undefined,
      yearsExperience: Number(yearsExperience) || 0,
      noticePeriod: noticePeriod.trim() || undefined,
      minSalaryLpa: Number(minSalaryLpa) || 0,
      preferredRoles: preferredRoles
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      preferredLocations: preferredLocations
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      linkedinUrl: linkedinUrl.trim() || undefined,
      githubUrl: githubUrl.trim() || undefined,
      portfolioUrl: portfolioUrl.trim() || undefined,
      summary: summary.trim(),
    });
    showToast('success', 'Saved career profile.');
  };

  const handleLoadStarter = async () => {
    if (!user) return;
    await loadEditableStarterContext(user.uid, user.email || '');
    showToast('success', 'Loaded editable starter context into your Career Profile.');
  };

  return (
    <div className="space-y-6">
      {/* Completeness Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Profile Completeness: <span className="font-mono tabular-nums">{completeness}%</span>
            </h2>
            <p className="text-xs text-slate-500">
              Calculated from your saved profile fields, skills, experience, projects, education, and resume.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleLoadStarter()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>Load Editable Starter Context</span>
        </button>
      </div>

      {/* Main Profile Form */}
      <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">Core Candidate Profile</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <input
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Headline (e.g. Java Full Stack Developer)"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm md:col-span-2"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Current Location"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <input
            value={currentCompany}
            onChange={(e) => setCurrentCompany(e.target.value)}
            placeholder="Current / Last Company"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            <span>Years of Experience</span>
            <input
              type="number"
              step="0.5"
              value={yearsExperience}
              onChange={(e) => setYearsExperience(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            <span>Notice Period</span>
            <input
              value={noticePeriod}
              onChange={(e) => setNoticePeriod(e.target.value)}
              placeholder="e.g. Immediate / 15 Days"
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            <span>Min Salary Target (LPA)</span>
            <input
              type="number"
              value={minSalaryLpa}
              onChange={(e) => setMinSalaryLpa(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
          </label>
          <input
            value={preferredRoles}
            onChange={(e) => setPreferredRoles(e.target.value)}
            placeholder="Preferred Roles (comma-separated)"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm md:col-span-2"
          />
          <input
            value={preferredLocations}
            onChange={(e) => setPreferredLocations(e.target.value)}
            placeholder="Preferred Locations (comma-separated)"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <input
            value={linkedinUrl}
            onChange={(e) => setLinkedinUrl(e.target.value)}
            placeholder="LinkedIn URL"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <input
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            placeholder="GitHub URL"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <input
            value={portfolioUrl}
            onChange={(e) => setPortfolioUrl(e.target.value)}
            placeholder="Portfolio URL"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
        </div>
        <textarea
          rows={3}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Concise career summary grounded in your actual experience..."
          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save Profile</span>
        </button>
      </form>

      {/* Skills + Experience + Projects Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Skills */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Skills ({skills.length})</h3>
          <div className="flex flex-wrap gap-2">
            <input
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="Skill (e.g. Spring Boot)"
              className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <select
              value={skillCategory}
              onChange={(e) => setSkillCategory(e.target.value as SkillCategory)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="Backend">Backend</option>
              <option value="Frontend">Frontend</option>
              <option value="Database">Database</option>
              <option value="Tools">Tools</option>
              <option value="Practices">Practices</option>
            </select>
            <select
              value={skillProf}
              onChange={(e) => setSkillProf(e.target.value as SkillProficiency)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Proficient">Proficient</option>
              <option value="Advanced">Advanced</option>
            </select>
            <button
              type="button"
              onClick={() => {
                if (!user || !skillName.trim()) return;
                void createSubdoc<CandidateSkill>(user.uid, 'skills', {
                  name: skillName.trim(),
                  category: skillCategory,
                  proficiency: skillProf,
                  verified: true,
                });
                setSkillName('');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
            {skills.map((s) => (
              <div key={s.id} className="py-2 flex items-center justify-between text-xs">
                <span>
                  <strong className="text-slate-900">{s.name}</strong> · {s.category} ·{' '}
                  {s.proficiency}
                </span>
                {user && s.id && (
                  <button
                    type="button"
                    onClick={() => void deleteSubdoc(user.uid, 'skills', s.id!)}
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Delete skill"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Work Experience */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Work Experience ({experiences.length})</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              value={expCompany}
              onChange={(e) => setExpCompany(e.target.value)}
              placeholder="Company"
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <input
              value={expRole}
              onChange={(e) => setExpRole(e.target.value)}
              placeholder="Role Title"
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <input
              value={expStart}
              onChange={(e) => setExpStart(e.target.value)}
              placeholder="Start (e.g. 2024-06)"
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
          <input
            value={expTech}
            onChange={(e) => setExpTech(e.target.value)}
            placeholder="Technologies used (comma-separated)"
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
          />
          <div className="flex gap-2">
            <input
              value={expResp}
              onChange={(e) => setExpResp(e.target.value)}
              placeholder="Key responsibility / achievement"
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!user || !expCompany.trim() || !expRole.trim()) return;
                void createSubdoc<CandidateExperience>(user.uid, 'experiences', {
                  company: expCompany.trim(),
                  role: expRole.trim(),
                  startDate: expStart.trim() || '2024',
                  isCurrent: true,
                  technologies: expTech
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  responsibilities: expResp.trim() ? [expResp.trim()] : [],
                });
                setExpCompany('');
                setExpRole('');
                setExpResp('');
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
            >
              Add Role
            </button>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {experiences.map((e) => (
              <div key={e.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">
                    {e.role} — {e.company}
                  </p>
                  <p className="text-slate-500 mt-0.5">{e.startDate}</p>
                </div>
                {user && e.id && (
                  <button
                    type="button"
                    onClick={() => void deleteSubdoc(user.uid, 'experiences', e.id!)}
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Delete experience"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Projects */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Projects ({projects.length})</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              placeholder="Project Title"
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <input
              value={projTech}
              onChange={(e) => setProjTech(e.target.value)}
              placeholder="Stack (comma-separated)"
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
          <div className="flex gap-2">
            <input
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
              placeholder="What you built and technical impact"
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!user || !projTitle.trim()) return;
                void createSubdoc<CandidateProject>(user.uid, 'projects', {
                  title: projTitle.trim(),
                  technologies: projTech
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  description: projDesc.trim(),
                });
                setProjTitle('');
                setProjTech('');
                setProjDesc('');
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
            >
              Add Project
            </button>
          </div>
          <div className="space-y-2 max-h-44 overflow-y-auto">
            {projects.map((p) => (
              <div key={p.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">{p.title}</p>
                  <p className="text-slate-600 mt-0.5">{p.description}</p>
                </div>
                {user && p.id && (
                  <button
                    type="button"
                    onClick={() => void deleteSubdoc(user.uid, 'projects', p.id!)}
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Delete project"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Education & Certifications */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Education ({education.length}) &amp; Certifications ({certifications.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              value={eduInst}
              onChange={(e) => setEduInst(e.target.value)}
              placeholder="Institution"
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <input
              value={eduDegree}
              onChange={(e) => setEduDegree(e.target.value)}
              placeholder="Degree"
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <div className="flex gap-1.5">
              <input
                value={eduYear}
                onChange={(e) => setEduYear(e.target.value)}
                placeholder="Year"
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!user || !eduInst.trim() || !eduDegree.trim()) return;
                  void createSubdoc<EducationRecord>(user.uid, 'education', {
                    institution: eduInst.trim(),
                    degree: eduDegree.trim(),
                    endYear: eduYear.trim(),
                  });
                  setEduInst('');
                  setEduDegree('');
                  setEduYear('');
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs"
              >
                Add
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              value={certName}
              onChange={(e) => setCertName(e.target.value)}
              placeholder="Certification Name"
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <input
              value={certIssuer}
              onChange={(e) => setCertIssuer(e.target.value)}
              placeholder="Issuer"
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!user || !certName.trim()) return;
                void createSubdoc<CertificationRecord>(user.uid, 'certifications', {
                  name: certName.trim(),
                  issuer: certIssuer.trim() || 'Self-reported',
                });
                setCertName('');
                setCertIssuer('');
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs"
            >
              Add Certification
            </button>
          </div>

          <div className="space-y-1.5 text-xs">
            {education.map((ed) => (
              <div key={ed.id} className="flex justify-between py-1 border-b border-slate-100">
                <span>
                  {ed.degree} — {ed.institution} ({ed.endYear})
                </span>
                {user && ed.id && (
                  <button
                    type="button"
                    onClick={() => void deleteSubdoc(user.uid, 'education', ed.id!)}
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Delete education"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
            {certifications.map((c) => (
              <div key={c.id} className="flex justify-between py-1 border-b border-slate-100">
                <span>
                  Cert: {c.name} ({c.issuer})
                </span>
                {user && c.id && (
                  <button
                    type="button"
                    onClick={() => void deleteSubdoc(user.uid, 'certifications', c.id!)}
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Delete certification"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
