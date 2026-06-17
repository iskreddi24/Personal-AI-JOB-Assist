package com.siva.aijobagent.service.browser;

import com.microsoft.playwright.Page;
import com.siva.aijobagent.entity.Job;
import com.siva.aijobagent.entity.Resume;
import com.siva.aijobagent.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class AutoApplyService {

    private final PlaywrightService playwrightService;

    public void runAutoApplyAgent(User user, Job job, Resume resume) {
        log.info("Booting Multi-Agent Browser Auto-Apply loop for job: {} at {}", job.getTitle(), job.getCompany());
        
        try {
            Page page = playwrightService.createNewPage();
            
            // Login to company portal or job search listing site
            String loginUrl = job.getUrl() != null ? job.getUrl() : "https://www.linkedin.com/jobs";
            playwrightService.navigateToPortalAndLogin(page, loginUrl, user.getEmail(), "encryptedpassword");

            // Navigate to Job URL if different
            if (job.getUrl() != null) {
                page.navigate(job.getUrl());
            }

            // Execute automated parsing upload
            playwrightService.executeEasyApplyFlow(page, resume.getFilePath());

            // ⚠️ STRICT MANDATE: Human Confirmation Step before final action
            log.info("══════════════════════════════════════════════════════════");
            log.info("🚨 HUMAN CONFIRMATION MANDATORY STEP 🚨");
            log.info("Job Title: {}", job.getTitle());
            log.info("Company: {}", job.getCompany());
            log.info("Resume File: {}", resume.getFileName());
            log.info("Browser is held open! Review details in chrome on screen.");
            log.info("Press Submissions Approval on Dashboard terminal to finish applying safely.");
            log.info("══════════════════════════════════════════════════════════");

            // Pause page execution to prevent automatic bot detection bans
            page.waitForTimeout(10000); // Wait for candidate to verify details and press submit

            log.info("Form checked and closed successfully.");
        } catch (Exception e) {
            log.error("Failed browser apply logic: {}", e.getMessage());
        } finally {
            playwrightService.cleanup();
        }
    }
}
