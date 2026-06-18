package com.siva.aijobagent.service;

import com.siva.aijobagent.dto.JobApplicationDTO;
import com.siva.aijobagent.entity.JobApplication;
import com.siva.aijobagent.entity.Job;
import com.siva.aijobagent.entity.Resume;
import com.siva.aijobagent.entity.User;
import com.siva.aijobagent.repository.JobApplicationRepository;
import com.siva.aijobagent.repository.JobRepository;
import com.siva.aijobagent.repository.ResumeRepository;
import com.siva.aijobagent.repository.UserRepository;
import com.siva.aijobagent.exception.ResourceNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.stream.Collectors;

@Service
@Slf4j
@Transactional
public class JobApplicationService {
    
    @Autowired
    private JobApplicationRepository applicationRepository;
    
    @Autowired
    private UserRepository userRepository;
    
    @Autowired
    private JobRepository jobRepository;
    
    @Autowired
    private ResumeRepository resumeRepository;
    
    public JobApplicationDTO applyToJob(Long userId, Long jobId, Long resumeId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Job not found with id: " + jobId));
        
        if (applicationRepository.findByUserIdAndJobId(userId, jobId).isPresent()) {
            throw new IllegalArgumentException("Already applied to this job");
        }
        
        Resume resume = null;
        if (resumeId != null) {
            resume = resumeRepository.findById(resumeId)
                    .orElseThrow(() -> new ResourceNotFoundException("Resume not found with id: " + resumeId));
        }
        
        JobApplication application = JobApplication.builder()
                .user(user)
                .job(job)
                .resume(resume)
                .status("Applied")
                .coverLetter("")
                .build();
        
        JobApplication savedApplication = applicationRepository.save(application);
        job.setIsApplied(true);
        jobRepository.save(job);
        log.info("Job application created for user: {} to job: {}", userId, jobId);
        return convertToDTO(savedApplication);
    }
    
    public JobApplicationDTO getApplicationById(Long id) {
        JobApplication application = applicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + id));
        return convertToDTO(application);
    }
    
    public List<JobApplicationDTO> getUserApplications(Long userId, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<JobApplication> applications = applicationRepository.findAllByUserIdOrderByAppliedAtDesc(userId, pageable);
        return applications.getContent().stream()
                .map(this::convertToDTO)
                .collect(Collectors.toList());
    }
    
    public JobApplicationDTO updateApplicationStatus(Long applicationId, String status) {
        JobApplication application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + applicationId));
        
        application.setStatus(status);
        JobApplication updatedApplication = applicationRepository.save(application);
        log.info("Application status updated: {} to {}", applicationId, status);
        return convertToDTO(updatedApplication);
    }
    
    public JobApplicationDTO updateApplicationNotes(Long applicationId, String notes) {
        JobApplication application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + applicationId));
        
        application.setInterviewNotes(notes);
        JobApplication updatedApplication = applicationRepository.save(application);
        log.info("Application notes updated for id: {}", applicationId);
        return convertToDTO(updatedApplication);
    }
    
    public long getApplicationCountByStatus(Long userId, String status) {
        return applicationRepository.countByUserIdAndStatus(userId, status);
    }
    
    private JobApplicationDTO convertToDTO(JobApplication application) {
        return JobApplicationDTO.builder()
                .id(application.getId())
                .status(application.getStatus())
                .applicationUrl(application.getApplicationUrl())
                .coverLetter(application.getCoverLetter())
                .appliedAt(application.getAppliedAt())
                .interviewDate(application.getInterviewDate())
                .interviewNotes(application.getInterviewNotes())
                .createdAt(application.getCreatedAt())
                .build();
    }
}