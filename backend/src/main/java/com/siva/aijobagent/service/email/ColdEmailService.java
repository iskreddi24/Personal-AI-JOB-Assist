package com.siva.aijobagent.service.email;

import com.siva.aijobagent.entity.Job;
import com.siva.aijobagent.entity.Resume;
import com.siva.aijobagent.entity.User;
import com.siva.aijobagent.service.ollama.OllamaService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class ColdEmailService {

    private final OllamaService ollamaService;
    private final JavaMailSender mailSender;

    public String draftColdEmail(User user, Job job, Resume resume, String hrName) {
        String prompt = String.format("""
                Compose a brief, premium cold outreach email to a recruiter or hiring manager named %s for the %s vacancy at %s.
                Introduce myself (Induri Siva Krishna Reddy) as a highly capable Java Full Stack Developer with experience in Spring Boot, React, and MySQL database engineering (0-2 years, eager to work in Hyderabad, Bangalore, or remote).
                Highlight 1 core project or microservices passion. Ask for a brief 5-minute call to discuss how my profile aligns.
                Format the response with "Subject:" followed by the email subject line, and then the email body.
                Keep it under 150 words. Do not explain, return ONLY the full email text.
                
                Candidate Skills: %s
                Candidate Projects: %s
                """,
                hrName == null || hrName.isEmpty() ? "Hiring Manager" : hrName,
                job.getTitle(),
                job.getCompany(),
                resume.getExtractedSkills(),
                resume.getExtractedProjects());

        return ollamaService.generate(prompt);
    }

    public boolean sendColdEmailToHr(String hrEmail, String subject, String body) {
        try {
            log.info("Sending cold outreach email to: {}", hrEmail);
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(hrEmail);
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
            log.info("Cold outreach email successfully sent!");
            return true;
        } catch (Exception e) {
            log.error("Failed to send mail via Spring Mail module (check app password): {}", e.getMessage());
            return false;
        }
    }
}
