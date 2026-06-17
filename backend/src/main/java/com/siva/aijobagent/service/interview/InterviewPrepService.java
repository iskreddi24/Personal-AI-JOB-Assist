package com.siva.aijobagent.service.interview;

import com.siva.aijobagent.service.ollama.OllamaService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class InterviewPrepService {

    private final OllamaService ollamaService;

    public String generateInterviewPreparationQuestions(String title, String company, String requirements) {
        String prompt = String.format("""
                Act as an Elite Java Engineering Lead. Generate 4 high-probability system technical questions and highly educational answers customized for a Java Full Stack Developer (0-2 years experience, target: Induri Siva Krishna Reddy).
                
                JOB DETAILS:
                Role: %s
                Company: %s
                Required Skills: %s
                
                The questions MUST cover at least 3 of these areas specifically:
                1. Core Java Collections & Virtual Threads (Java 21 details)
                2. Spring Boot Microservices, REST mapping, and Spring Security Web configs
                3. Relational databases: SQL Joins, indexes, or transactions in MySQL
                4. React hooks (useState, useEffect, custom hooks) or state rendering
                
                Format each question clearly, followed by "MODEL ANSWER:" containing the code examples and technical deep dives. Clean Markdown output ONLY. No greeting.
                """,
                title,
                company,
                requirements);

        return ollamaService.generate(prompt);
    }
}
