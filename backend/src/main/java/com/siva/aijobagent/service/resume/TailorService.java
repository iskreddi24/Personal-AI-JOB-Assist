package com.siva.aijobagent.service.resume;

import com.siva.aijobagent.entity.Job;
import com.siva.aijobagent.entity.Resume;
import com.siva.aijobagent.service.ollama.OllamaService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class TailorService {

    private final OllamaService ollamaService;

    public String generateTailoredSummary(Resume resume, Job job) {
        String prompt = String.format("""
                You are a career development coach specializing in Java Full Stack Developer opportunities.
                Tailor an professional executive summary block for Induri Siva Krishna Reddy to fit this specific job opening.
                Make sure to highlight skills like Java, Spring Boot, React, or MySQL matching the job, showing 0-2 years of dedication.
                Keep it under 100 words. Return ONLY the compiled summary paragraph. No labels, no introductory phrases.
                
                Target Job: %s at %s
                Job Description: %s
                
                Candidate Extracted Resume:
                %s
                """,
                job.getTitle(),
                job.getCompany(),
                job.getDescription(),
                resume.getExtractedSkills());

        return ollamaService.generate(prompt);
    }

    public String generateTailoredSkills(Resume resume, Job job) {
        String prompt = String.format("""
                Rearrange and emphasize technical skills to match the job requirements perfectly.
                Ensure that core languages or systems requested in the JD are ordered first and paired properly.
                Format the response as a clear comma-separated list of skills.
                
                Target Job Title: %s
                Target Job Requirements: %s
                
                Candidate Raw Skills: %s
                """,
                job.getTitle(),
                job.getRequirements(),
                resume.getExtractedSkills());

        return ollamaService.generate(prompt);
    }
}
