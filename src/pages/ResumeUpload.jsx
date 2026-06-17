import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Upload, FileText, CheckCircle2, ChevronRight, AlertTriangle, Cpu, Bookmark } from 'lucide-react';

export default function ResumeUpload() {
  const [resume, setResume] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    fetchActiveResume();
  }, []);

  const fetchActiveResume = async () => {
    try {
      const response = await axios.get('/api/resumes/active');
      setResume(response.data);
    } catch (err) {
      console.warn('No resume is currently parsed on server side yet.');
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      await uploadFile(file);
    }
  };

  const handleFileInput = async (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      await uploadFile(file);
    }
  };

  const uploadFile = async (file) => {
    setLoading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await axios.post('/api/resumes/upload', formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResume(response.data);
    } catch (err) {
      console.error("PDF extraction failed: ", err);
    } finally {
      setLoading(false);
    }
  };

  const skills = resume?.extractedSkills ? JSON.parse(resume.extractedSkills) : [];
  const projects = resume?.extractedProjects ? JSON.parse(resume.extractedProjects) : [];
  const experiences = resume?.extractedExperience ? JSON.parse(resume.extractedExperience) : [];
  const missingKeywords = resume?.missingKeywords ? JSON.parse(resume.missingKeywords) : [];

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      
      {/* Title block */}
      <div className="border-b-2 border-[#141414] pb-6">
        <h2 className="text-3xl font-bold tracking-tight uppercase italic font-serif text-[#141414]">Parser & ATS Engine</h2>
        <p className="text-[#141414]/70 text-xs font-mono uppercase tracking-widest mt-1">
          Perform a deep scan of your structural metrics using our local Apache PDFBox framework.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Upload Resume Side Panel */}
        <div className="lg:col-span-1 space-y-6">
          <div 
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`border-2 border-dashed p-8 flex flex-col items-center justify-center text-center cursor-pointer min-h-64 transition-all ${
              dragActive ? 'border-blue-800 bg-[#ECEBE9]' : 'border-[#141414] bg-[#ECEBE9] hover:bg-[#D4D3D0]'
            }`}
          >
            {loading ? (
              <div className="space-y-3">
                <div className="h-10 w-10 animate-spin border-4 border-[#141414] border-t-transparent mx-auto" />
                <p className="text-xs font-mono text-[#141414]/70">Executing OCR on lines...</p>
              </div>
            ) : (
              <label className="space-y-4 cursor-pointer w-full">
                <input type="file" className="hidden" accept=".pdf" onChange={handleFileInput} />
                <div className="h-12 w-12 bg-[#141414] rounded-none flex items-center justify-center mx-auto border-2 border-[#141414]">
                  <Upload className="h-6 w-6 text-[#E4E3E0]" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#141414] uppercase tracking-tight">Drag & Drop Resume PDF</p>
                  <p className="text-xs text-[#141414]/60 mt-1">Only .pdf supported • Max file size: 25MB</p>
                </div>
                <div className="inline-flex px-3 py-1.5 bg-[#141414] text-[#E4E3E0] text-xs font-bold font-mono uppercase">
                  Browse Files
                </div>
              </label>
            )}
          </div>

          {/* ATS Scorecard display widget */}
          {resume && (
            <div className="border-2 border-[#141414] bg-[#ECEBE9] p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-[#141414] pb-4">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-[#141414]" />
                  <h3 className="font-bold text-[#141414] text-xs font-mono uppercase">ATS Scorecard</h3>
                </div>
                <span className="text-[9px] font-mono text-[#E4E3E0] bg-[#141414] px-2.5 py-1 uppercase font-bold">
                  PORTAL_PROCESSED
                </span>
              </div>
              <div className="flex items-center justify-center py-2">
                <div className="relative flex items-center justify-center">
                  {/* Radial progress representation */}
                  <div className="h-28 w-28 border-4 border-[#141414] bg-white flex flex-col items-center justify-center">
                    <span className="text-3xl font-bold font-mono text-[#141414]">{resume.atsScore}</span>
                    <span className="text-[9px] text-[#141414]/50 font-bold uppercase tracking-wider font-mono">Score</span>
                  </div>
                </div>
              </div>

              {/* Missing keywords warnings */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-[#141414]/80 text-xs font-semibold">
                  <AlertTriangle className="h-4 w-4 text-red-700" />
                  <span className="uppercase text-[10px] font-mono font-bold">Missing Java Keywords</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {missingKeywords.map((tag, idx) => (
                    <span key={idx} className="text-[10px] font-mono font-bold text-red-700 bg-red-700/5 px-2 py-1 border border-red-700/25">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Extracted Details lists */}
        <div className="lg:col-span-2 space-y-6">
          {resume ? (
            <div className="border-2 border-[#141414] bg-[#ECEBE9] p-6.5 md:p-8 space-y-8">
              
              {/* File details */}
              <div className="flex items-center justify-between border-b border-[#141414] pb-5">
                <div className="flex items-center gap-3">
                  <FileText className="h-8 w-8 text-[#141414]" />
                  <div>
                    <h3 className="font-bold text-[#141414] text-md tracking-tight uppercase font-mono">{resume.fileName}</h3>
                    <p className="text-[10px] text-[#141414]/60 font-mono">Parsed: {new Date(resume.uploadedAt).toLocaleString()}</p>
                  </div>
                </div>
              </div>

              {/* Technical skills lists */}
              <div className="space-y-3.5">
                <h4 className="text-xs font-bold text-[#141414]/75 uppercase tracking-wider font-mono">Key Skills Parsed</h4>
                <div className="flex flex-wrap gap-2">
                  {skills.map((skill, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-white px-3.5 py-1.5 border border-[#141414]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-blue-800 shrink-0" />
                      <span className="text-xs font-bold text-[#141414] font-mono">{skill}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Experience list */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-[#141414]/75 uppercase tracking-wider font-mono">Work Highlights</h4>
                <div className="space-y-4">
                  {experiences.map((exp, idx) => (
                    <div key={idx} className="border border-[#141414] bg-white p-5 flex items-start gap-4 transition-colors">
                      <div className="h-9 w-9 bg-[#D4D3D0] border border-[#141414] flex items-center justify-center shrink-0 text-[#141414]">
                        <Bookmark className="h-4.5 w-4.5" />
                      </div>
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center justify-between">
                          <h5 className="text-sm font-bold text-[#141414] tracking-tight uppercase font-mono">{exp.company}</h5>
                          <span className="text-[10px] font-mono text-[#141414]/60 font-bold">{exp.duration}</span>
                        </div>
                        <p className="text-xs font-serif italic text-[#141414]/70">{exp.role}</p>
                        <ul className="space-y-1 bg-[#ECEBE9] p-3 border border-[#141414]">
                          {exp.highlights?.map((hl, i) => (
                            <li key={i} className="text-xs text-[#141414] flex items-start gap-2">
                              <ChevronRight className="h-3 w-3 mt-1 text-[#141414]/50 shrink-0" />
                              <span className="leading-relaxed font-mono text-[11px]">{hl}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Projects list */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-[#141414]/75 uppercase tracking-wider font-mono">Extracted Projects</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {projects.map((proj, idx) => (
                    <div key={idx} className="border border-[#141414] bg-white p-5 space-y-3.5">
                      <div>
                        <h5 className="text-sm font-bold text-[#141414] tracking-tight uppercase font-mono">{proj.title}</h5>
                        <span className="text-[10px] font-mono font-bold text-blue-800 bg-blue-800/5 px-2 py-0.5 border border-blue-800/15 mt-1.5 inline-block">
                          {proj.technologies}
                        </span>
                      </div>
                      <p className="text-xs text-[#141414]/75 leading-relaxed font-mono">
                        {proj.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          ) : (
            <div className="border-2 border-dashed border-[#141414] bg-[#ECEBE9] p-16 text-center flex flex-col items-center justify-center min-h-[400px]">
              <FileText className="h-10 w-10 text-[#141414]/55 mb-4" />
              <p className="text-sm font-bold text-[#141414] uppercase tracking-wider">Parser Vault Empty</p>
              <p className="text-xs text-[#141414]/60 mt-1 max-w-sm leading-relaxed font-mono">
                Connect and upload your standard PDF curriculum resume to kick off the multi-agent job routing pipeline.
              </p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
