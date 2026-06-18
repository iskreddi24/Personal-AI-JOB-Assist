package com.siva.aijobagent.service;

import com.siva.aijobagent.dto.JobDTO;
import com.siva.aijobagent.entity.Job;
import com.siva.aijobagent.repository.JobRepository;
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
public class JobService {
    
    @Autowired
    private JobRepository jobRepository;
    
    public JobDTO getJobById(Long id) {
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Job not found with id: " + id));
        return convertToDTO(job);
    }
    
    public List<JobDTO> getAllJobs(int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<Job> jobs = jobRepository.findAll(pageable);
        return jobs.getContent().stream()
                .map(this::convertToDTO)
                .collect(Collectors.toList());
    }
    
    public List<JobDTO> getHighMatchJobs(Integer minScore, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<Job> jobs = jobRepository.findHighMatchJobs(minScore, pageable);
        return jobs.getContent().stream()
                .map(this::convertToDTO)
                .collect(Collectors.toList());
    }
    
    public List<JobDTO> searchJobs(String query, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<Job> jobs = jobRepository.findByCompanyContainingIgnoreCaseOrTitleContainingIgnoreCase(
                query, query, pageable);
        return jobs.getContent().stream()
                .map(this::convertToDTO)
                .collect(Collectors.toList());
    }
    
    public JobDTO createOrUpdateJob(JobDTO jobDTO) {
        Job job = Job.builder()
                .jobId(jobDTO.getJobId())
                .title(jobDTO.getTitle())
                .company(jobDTO.getCompany())
                .location(jobDTO.getLocation())
                .jobType(jobDTO.getJobType())
                .experienceLevel(jobDTO.getExperienceLevel())
                .minSalary(jobDTO.getMinSalary())
                .maxSalary(jobDTO.getMaxSalary())
                .currency(jobDTO.getCurrency())
                .description(jobDTO.getDescription())
                .requirements(jobDTO.getRequirements())
                .source(jobDTO.getSource())
                .url(jobDTO.getUrl())
                .matchScore(jobDTO.getMatchScore() != null ? jobDTO.getMatchScore() : 0)
                .isApplied(jobDTO.getIsApplied() != null ? jobDTO.getIsApplied() : false)
                .build();
        
        Job savedJob = jobRepository.save(job);
        log.info("Job saved: {} at {}", savedJob.getTitle(), savedJob.getCompany());
        return convertToDTO(savedJob);
    }
    
    public JobDTO updateMatchScore(Long jobId, Integer matchScore) {
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Job not found with id: " + jobId));
        job.setMatchScore(matchScore);
        Job updatedJob = jobRepository.save(job);
        log.info("Match score updated for job: {} to {}", jobId, matchScore);
        return convertToDTO(updatedJob);
    }
    
    public JobDTO updateJobAppliedStatus(Long jobId, Boolean isApplied) {
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Job not found with id: " + jobId));
        job.setIsApplied(isApplied);
        Job updatedJob = jobRepository.save(job);
        log.info("Job applied status updated: {} to {}", jobId, isApplied);
        return convertToDTO(updatedJob);
    }
    
    private JobDTO convertToDTO(Job job) {
        return JobDTO.builder()
                .id(job.getId())
                .jobId(job.getJobId())
                .title(job.getTitle())
                .company(job.getCompany())
                .location(job.getLocation())
                .jobType(job.getJobType())
                .experienceLevel(job.getExperienceLevel())
                .minSalary(job.getMinSalary())
                .maxSalary(job.getMaxSalary())
                .currency(job.getCurrency())
                .description(job.getDescription())
                .requirements(job.getRequirements())
                .source(job.getSource())
                .url(job.getUrl())
                .matchScore(job.getMatchScore())
                .isApplied(job.getIsApplied())
                .postedAt(job.getPostedAt())
                .createdAt(job.getCreatedAt())
                .build();
    }
}