package com.siva.aijobagent.controller;

import com.siva.aijobagent.entity.Resume;
import com.siva.aijobagent.service.resume.ResumeService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/resumes")
@RequiredArgsConstructor
@Slf4j
@CrossOrigin(origins = "*")
public class ResumeController {

    private final ResumeService resumeService;

    @PostMapping("/upload")
    public ResponseEntity<?> uploadResume(
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal Object principal) {
        
        Long userId = (principal instanceof Long) ? (Long) principal : 1L; // Fallback to Admin User
        log.info("Request received to upload and parse resume file: {} for principal: {}", file.getOriginalFilename(), userId);

        try {
            Resume resume = resumeService.parseAndStore(userId, file);
            return ResponseEntity.ok(resume);
        } catch (IOException e) {
            log.error("Failed to parse and store candidate resume: {}", e.getMessage());
            return ResponseEntity.badRequest().body(Map.of("message", "Could not parse or write PDF: " + e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<List<Resume>> getAllResumes(@AuthenticationPrincipal Object principal) {
        Long userId = (principal instanceof Long) ? (Long) principal : 1L;
        return ResponseEntity.ok(resumeService.getResumes(userId));
    }

    @GetMapping("/active")
    public ResponseEntity<?> getActiveResume(@AuthenticationPrincipal Object principal) {
        Long userId = (principal instanceof Long) ? (Long) principal : 1L;
        return resumeService.getActiveResume(userId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
