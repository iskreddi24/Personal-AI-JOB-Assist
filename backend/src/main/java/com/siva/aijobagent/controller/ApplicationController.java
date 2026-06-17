package com.siva.aijobagent.controller;

import com.siva.aijobagent.entity.Job;
import com.siva.aijobagent.entity.JobApplication;
import com.siva.aijobagent.entity.Resume;
import com.siva.aijobagent.entity.User;
import com.siva.aijobagent.repository.JobRepository;
import com.siva.aijobagent.repository.UserRepository;
import com.siva.aijobagent.service.application.ApplicationService;
import com.siva.aijobagent.service.browser.AutoApplyService;
import com.siva.aijobagent.service.email.ColdEmailService;
import com.siva.aijobagent.service.resume.ResumeService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/applications")
@RequiredArgsConstructor
@Slf4j
@CrossOrigin(origins = "*")
public class ApplicationController {

    private final ApplicationService applicationService;
    private final AutoApplyService autoApplyService;
    private final ColdEmailService coldEmailService;
    private final JobRepository jobRepository;
    private final UserRepository userRepository;
    private final ResumeService resumeService;

    @GetMapping
    public ResponseEntity<List<JobApplication>> getMyApplications(@AuthenticationPrincipal Object principal) {
        Long userId = (principal instanceof Long) ? (Long) principal : 1L;
        return ResponseEntity.ok(applicationService.getApplicationsByUserId(userId));
    }

    @PostMapping("/apply")
    public ResponseEntity<?> applyForJob(
            @RequestBody Map<String, Long> request,
            @AuthenticationPrincipal Object principal) {
        
        Long userId = (principal instanceof Long) ? (Long) principal : 1L;
        Long jobId = request.get("jobId");

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new IllegalArgumentException("Job target not found."));
        Resume activeResume = resumeService.getActiveResume(userId)
                .orElseThrow(() -> new IllegalStateException("Please upload your parsed resume first before applying."));

        log.info("Triggering Playwright automation loop for Job application...");
        // Auto-apply (In local, starts browser and runs Human Confirmation stage)
        autoApplyService.runAutoApplyAgent(user, job, activeResume);

        // Register in MySQL
        JobApplication application = applicationService.createApplication(user, job, activeResume);
        return ResponseEntity.ok(application);
    }

    @PostMapping("/{jobId}/cold-outreach")
    public ResponseEntity<?> draftHrColdOutreach(
            @PathVariable Long jobId,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal Object principal) {
        
        Long userId = (principal instanceof Long) ? (Long) principal : 1L;
        String hrName = body.getOrDefault("hrName", "Hiring Recruiter");

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new IllegalArgumentException("Job target not found."));
        Resume activeResume = resumeService.getActiveResume(userId)
                .orElseThrow(() -> new IllegalStateException("Active resume not found."));

        log.info("Generating cold outreach copy for recruiter: {}", hrName);
        String emailPrompt = coldEmailService.draftColdEmail(user, job, activeResume, hrName);
        
        return ResponseEntity.ok(Map.of("emailBody", emailPrompt));
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateApplicationStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> request) {
        
        String status = request.get("status");
        String notes = request.get("notes");
        
        log.info("Updating application state to: {}", status);
        JobApplication updated = applicationService.updateStatus(id, status, notes, null);
        return ResponseEntity.ok(updated);
    }
}
