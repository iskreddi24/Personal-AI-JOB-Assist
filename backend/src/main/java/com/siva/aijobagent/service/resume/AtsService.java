package com.siva.aijobagent.service.resume;

import com.siva.aijobagent.service.ollama.OllamaService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class AtsService {

    private final OllamaService ollamaService;

    public String extractSkills(String resumeText) {
        String prompt = """
                Extract all technical skills listed in the following resume.
                List standard developer keywords such as programming languages, libraries, databases, CI/CD tools, and frameworks.
                Format the result as a simple JSON string array. Do not return markdown, do not return extra talk.
                Example Output: ["Java", "Spring Boot", "React", "MySQL", "AWS", "Docker", "Git"]
                
                Resume Content:
                """ + cropText(resumeText, 2500);

        return ollamaService.generate(prompt);
    }

    public String extractProjects(String resumeText) {
        String prompt = """
                Extract academic or personal projects listed in this resume.
                Format the answer as a structured JSON array of objects, where each object has "title", "technologies", and "description".
                Do not include raw Markdown outside of clean JSON formatting.
                Example Output: 
                [{"title": "E-Commerce Microservice", "technologies": "Spring Boot, MySQL", "description": "Developed backend core API with state validation."}]
                
                Resume Content:
                """ + cropText(resumeText, 2500);

        return ollamaService.generate(prompt);
    }

    public String extractExperience(String resumeText) {
        String prompt = """
                Extract professional or internship work histories from the resume.
                Format the output as a valid JSON array of objects. Each object must have "company", "role", "duration", and "highlights".
                Return raw JSON ONLY. No decorative markdown explanation.
                
                Resume Content:
                """ + cropText(resumeText, 2500);

        return ollamaService.generate(prompt);
    }

    public int calculateAtsScore(String resumeText) {
        String prompt = """
                You are a senior hiring ATS scanning engine.
                Evaluate the following resume text. Score it from 0 (poor/unstructured) to 100 (complete premium standard).
                Consider keyword density for Java Full Stack Developer, metric-based impacts in bullets, formatting quality, and standard headings.
                Output ONLY a number between 0 and 100. Absolutely no conversational filler or explanation.
                
                Resume Content:
                """ + cropText(resumeText, 2000);

        try {
            String rawScore = ollamaService.generate(prompt).replaceAll("[^0-9]", "").trim();
            if (rawScore.isEmpty()) {
                return 75;
            }
            return Math.min(100, Math.max(0, Integer.parseInt(rawScore)));
        } catch (Exception e) {
            log.error("Failed to parse ATS score text. Defaulting to 75.", e);
            return 75;
        }
    }

    public String extractMissingKeywords(String resumeText) {
        String prompt = """
                Analyze this resume text and list missing keywords or highly demanded items specifically for a Senior or Junior Java Full Stack Developer role (0-2 years, target markets in Hyderabad and Bangalore).
                Include systems like Redis, Kafka, React Hooks, Spring Security, Docker, Microservices, and SQL patterns if they are missing or weak.
                Format the result as a simple JSON string array of strings. Do not explain your choices.
                Example Output: ["Kafka", "Docker", "JUnit", "AWS Cloud"]
                
                Resume Content:
                """ + cropText(resumeText, 2500);

        return ollamaService.generate(prompt);
    }

    private String cropText(String text, int maxLength) {
        if (text == null) return "";
        return text.substring(0, Math.min(text.length(), maxLength));
    }
}
