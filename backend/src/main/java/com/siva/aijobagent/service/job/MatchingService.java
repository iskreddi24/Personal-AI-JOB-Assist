package com.siva.aijobagent.service.job;

import com.siva.aijobagent.entity.Job;
import com.siva.aijobagent.entity.Resume;
import com.siva.aijobagent.repository.JobRepository;
import com.siva.aijobagent.service.ollama.EmbeddingService;
import com.siva.aijobagent.service.ollama.OllamaService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class MatchingService {

    private final OllamaService ollamaService;
    private final EmbeddingService embeddingService;
    private final JobRepository jobRepository;

    public int calculateMatchScore(Job job, Resume resume) {
        log.info("Calculating match score for job: {} at {} vs active resume.", job.getTitle(), job.getCompany());
        
        // 1. Double verification: Vector Similarity + LLM rating
        // First we look at Cosine Similarity of requirements vs skills
        double cosine = 0.8; // default fallback
        try {
            double[] jobVec = embeddingService.getEmbedding(job.getRequirements() + " " + job.getTitle());
            double[] resVec = embeddingService.getEmbedding(resume.getExtractedSkills());
            if (jobVec.length > 0 && resVec.length > 0) {
                cosine = embeddingService.calculateCosineSimilarity(jobVec, resVec);
                log.info("Cosine similarity calculated: {}", cosine);
            }
        } catch (Exception e) {
            log.warn("Vector embedding search failed: {}", e.getMessage());
        }

        // Second, use Ollama direct logic comparison
        String prompt = String.format("""
                You are an elite corporate technical recruiter scanning candidates for a Java Full Stack Developer position.
                Assess the similarity between the target Job Description (JD) and the candidate's resume content.
                Grade the fit as a score from 0 to 100 based on core skills, frameworks, and role compatibility.
                
                TARGET JOB TITLE: %s
                TARGET REQUIREMENTS: %s
                
                CANDIDATE EXTRACED SKILLS: %s
                CANDIDATE PROJECTS: %s
                CANDIDATE EXPERIENCE: %s
                
                Output ONLY a single integer score between 0 and 100. Absolutely no talk, no brackets, no trailing periods.
                """,
                job.getTitle(),
                job.getRequirements(),
                resume.getExtractedSkills(),
                resume.getExtractedProjects(),
                resume.getExtractedExperience());

        int llmScore = 75; // default fallback
        try {
            String ans = ollamaService.generate(prompt).replaceAll("[^0-9]", "").trim();
            if (!ans.isEmpty()) {
                llmScore = Integer.parseInt(ans);
            }
        } catch (Exception e) {
            log.error("Ollama score query failed: {}", e.getMessage());
        }

        // Combine scores: 40% vector similarity scale, 60% LLM logical fit
        int finalScore = (int) ((cosine * 100 * 0.4) + (llmScore * 0.6));
        finalScore = Math.min(100, Math.max(0, finalScore));
        
        log.info("Combined Match Score calculated: {}%", finalScore);
        
        // Save the score back to MySQL
        job.setMatchScore(finalScore);
        jobRepository.save(job);

        return finalScore;
    }

    public void scoreAllPendingJobs(Resume resume) {
        List<Job> unratedJobs = jobRepository.findAll();
        for (Job job : unratedJobs) {
            if (job.getMatchScore() == null || job.getMatchScore() == 0) {
                calculateMatchScore(job, resume);
            }
        }
    }
}
