package com.siva.aijobagent.service.application;

import com.siva.aijobagent.entity.Job;
import com.siva.aijobagent.entity.JobApplication;
import com.siva.aijobagent.entity.Resume;
import com.siva.aijobagent.entity.User;
import com.siva.aijobagent.repository.JobApplicationRepository;
import com.siva.aijobagent.repository.JobRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class ApplicationService {

    private final JobApplicationRepository applicationRepository;
    private final JobRepository jobRepository;
    private final CoverLetterService coverLetterService;

    public JobApplication registerApplication(User user, Job job, Resume resume) {
        log.info("Registering job application for User: {} on Job: {} at {}", user.getName(), job.getTitle(), job.getCompany());

        // Check if already registered
        Optional<JobApplication> existing = applicationRepository.findByUserIdAndJobId(user.getId(), job.getId());
        if (existing.isPresent()) {
            return existing.get();
        }

        // Generate tailored cover letter
        String cl = coverLetterService.generateCoverLetter(user, job, resume);

        JobApplication application = JobApplication.builder()
                .user(user)
                .job(job)
                .resume(resume)
                .status("Applied")
                .applicationUrl(job.getUrl())
                .coverLetter(cl)
                .appliedAt(LocalDateTime.now())
                .build();

        // Mark Job as Applied
        job.setIsApplied(true);
        jobRepository.save(job);

        return applicationRepository.save(application);
    }

    public List<JobApplication> getApplicationsByUserId(Long userId) {
        return applicationRepository.findByUserId(userId);
    }

    public JobApplication updateStatus(Long appId, String status, String notes, LocalDateTime interviewDate) {
        JobApplication app = applicationRepository.findById(appId)
                .orElseThrow(() -> new IllegalArgumentException("Job application ID " + appId + " not found."));
        
        app.setStatus(status);
        if (notes != null) app.setInterviewNotes(notes);
        if (interviewDate != null) app.setInterviewDate(interviewDate);

        return applicationRepository.save(app);
    }
}
