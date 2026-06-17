package com.siva.aijobagent.service.application;

import com.siva.aijobagent.entity.Job;
import com.siva.aijobagent.entity.Resume;
import com.siva.aijobagent.entity.User;
import com.siva.aijobagent.service.ollama.OllamaService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class CoverLetterService {

    private final OllamaService ollamaService;

    public String generateCoverLetter(User user, Job job, Resume resume) {
        String prompt = String.format("""
                Write a professional, highly personalized cover letter for a Java Full Stack Developer application.
                Address it to the hiring team at %s. Highlight matching qualifications like Spring Boot, JPA, MySQL, and React.
                Keep it highly technical but conversational, stating key projects from the resume.
                Sign the cover letter as "%s" and keep it strictly under 200 words.
                
                JOB DETAILS:
                Title: %s
                Company: %s
                Description: %s
                
                CANDIDATE INFO:
                Name: %s
                Email: %s
                Parsed Skills: %s
                Parsed Projects: %s
                """,
                job.getCompany(),
                user.getName(),
                job.getTitle(),
                job.getCompany(),
                job.getDescription(),
                user.getName(),
                user.getEmail(),
                resume.getExtractedSkills(),
                resume.getExtractedProjects());

        return ollamaService.generate(prompt);
    }
}
