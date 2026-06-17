package com.siva.aijobagent.controller;

import com.siva.aijobagent.entity.Job;
import com.siva.aijobagent.repository.JobRepository;
import com.siva.aijobagent.service.hr.HrFinderService;
import com.siva.aijobagent.service.interview.InterviewPrepService;
import com.siva.aijobagent.service.job.JobSearchService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/jobs")
@RequiredArgsConstructor
@Slf4j
@CrossOrigin(origins = "*")
public class JobController {

    private final JobRepository jobRepository;
    private final JobSearchService jobSearchService;
    private final InterviewPrepService interviewPrepService;
    private final HrFinderService hrFinderService;

    @GetMapping
    public ResponseEntity<List<Job>> getAllJobs() {
        return ResponseEntity.ok(jobRepository.findAll());
    }

    @PostMapping("/scrape")
    public ResponseEntity<List<Job>> scrapeNewJobs(@RequestBody Map<String, String> request) {
        String keywords = request.getOrDefault("keywords", "Java Full Stack Developer");
        String location = request.getOrDefault("location", "Hyderabad");
        log.info("Scraping boards triggers for: keywords '{}', location '{}'", keywords, location);
        
        List<Job> parsed = jobSearchService.scrapeActivePortals(keywords, location);
        return ResponseEntity.ok(parsed);
    }

    @GetMapping("/{id}/interview-prep")
    public ResponseEntity<?> getInterviewPrep(@PathVariable Long id) {
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Job with ID " + id + " not found."));
        
        log.info("Generating interview prep guide for job: {} at {}", job.getTitle(), job.getCompany());
        String prepGuide = interviewPrepService.generateInterviewPreparationQuestions(
                job.getTitle(), job.getCompany(), job.getRequirements());
        
        return ResponseEntity.ok(Map.of("preparation", prepGuide));
    }

    @GetMapping("/{id}/hr-outreach")
    public ResponseEntity<?> getHrDetails(@PathVariable Long id) {
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Job with ID " + id + " not found."));

        log.info("Scanned HR targets for company: {}", job.getCompany());
        String hrDraft = hrFinderService.findPublicHringManagerDetails(job);
        return ResponseEntity.ok(Map.of("outreach", hrDraft));
    }
}
