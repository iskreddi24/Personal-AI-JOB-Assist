package com.siva.aijobagent.agent;

import com.siva.aijobagent.entity.Job;
import com.siva.aijobagent.entity.JobApplication;
import com.siva.aijobagent.entity.Resume;
import com.siva.aijobagent.entity.User;
import com.siva.aijobagent.service.application.ApplicationService;
import com.siva.aijobagent.service.browser.AutoApplyService;
import com.siva.aijobagent.service.email.ColdEmailService;
import com.siva.aijobagent.service.job.JobSearchService;
import com.siva.aijobagent.service.job.MatchingService;
import com.siva.aijobagent.service.resume.ResumeService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class MultiAgentOrchestrator {

    private final JobSearchService jobSearchService;
    private final MatchingService matchingService;
    private final ResumeService resumeService;
    private final ApplicationService applicationService;
    private final AutoApplyService autoApplyService;
    private final ColdEmailService coldEmailService;

    public List<Job> executeFullJobAgentCicle(User user) {
        log.info("══════════════════════════════════════════════════════════");
        log.info("🚀 STARTING MULTI-AGENT AUTONOMOUS JOB FINDING MATCH CYCLE");
        log.info("User: Induri Siva Krishna Reddy, Preferences: {}, Salary: 6-10 LPA", user.getPreferredRole());
        log.info("══════════════════════════════════════════════════════════");

        // 1. Fetch active parsed resume
        Resume activeResume = resumeService.getActiveResume(user.getId())
                .orElseThrow(() -> new IllegalStateException("Please upload an active parsed resume before running the agent."));

        // 2. Call Job Search Scraper Agent to fetch active jobs
        List<Job> rawJobs = jobSearchService.scrapeActivePortals(user.getPreferredRole(), user.getPreferredLocation());

        List<Job> matchedJobs = new ArrayList<>();

        // 3. Score JDs against resume skills
        for (Job job : rawJobs) {
            int score = matchingService.calculateMatchScore(job, activeResume);
            if (score >= 80) {
                matchedJobs.add(job);
                log.info("Intelligent Match Found! Job: {} at {}. Score: {}%.", job.getTitle(), job.getCompany(), score);
                
                // 4. Auto-Apply (Simulated, holding browser open for safety human checks)
                // In local configs, the candidate triggers this manually from dashboard for maximum safety.
                log.info("Automated Application generated. Waiting for candidate confirmation on dashboard.");
            }
        }

        log.info("══════════════════════════════════════════════════════════");
        log.info("✅ MULTI-AGENT CYCLE COMPLETE. Found {} matched vacancies.", matchedJobs.size());
        log.info("══════════════════════════════════════════════════════════");
        return matchedJobs;
    }
}
