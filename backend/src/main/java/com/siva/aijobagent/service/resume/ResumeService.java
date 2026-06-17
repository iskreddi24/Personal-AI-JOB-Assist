package com.siva.aijobagent.service.resume;

import com.siva.aijobagent.entity.Resume;
import com.siva.aijobagent.entity.User;
import com.siva.aijobagent.repository.ResumeRepository;
import com.siva.aijobagent.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class ResumeService {

    private final ResumeRepository resumeRepository;
    private final UserRepository userRepository;
    private final AtsService atsService;

    @Value("${app.upload.path}")
    private String uploadPath;

    @Transactional
    public Resume parseAndStore(Long userId, MultipartFile file) throws IOException {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User with ID " + userId + " not found."));

        // Safeguard upload directory
        Path dirPath = Paths.get(uploadPath);
        if (!Files.exists(dirPath)) {
            Files.createDirectories(dirPath);
        }

        String fileName = System.currentTimeMillis() + "_" + file.getOriginalFilename();
        Path targetLocation = dirPath.resolve(fileName);
        Files.copy(file.getInputStream(), targetLocation);

        log.info("Saved resume PDF to local disk at: {}", targetLocation);

        String pdfText = "";
        try {
            pdfText = extractTextFromPdf(targetLocation.toFile());
        } catch (Exception e) {
            log.error("Failed to parse PDF using Apache PDFBox: {}", e.getMessage());
            pdfText = "[Fallback Parse failed. Contact Administrator]";
        }

        // Deactivate existing resumes for this user
        List<Resume> activeResumes = resumeRepository.findByUserIdAndIsActiveTrue(userId);
        for (Resume active : activeResumes) {
            active.setIsActive(false);
            resumeRepository.save(active);
        }

        // Generate ATS Analysis with AtsService
        String skills = atsService.extractSkills(pdfText);
        String projects = atsService.extractProjects(pdfText);
        String experience = atsService.extractExperience(pdfText);
        int atsScore = atsService.calculateAtsScore(pdfText);
        String missingKeywords = atsService.extractMissingKeywords(pdfText);

        Resume resume = Resume.builder()
                .user(user)
                .fileName(file.getOriginalFilename())
                .filePath(targetLocation.toString())
                .rawText(pdfText)
                .extractedSkills(skills)
                .extractedProjects(projects)
                .extractedExperience(experience)
                .atsScore(atsScore)
                .missingKeywords(missingKeywords)
                .isActive(true)
                .build();

        return resumeRepository.save(resume);
    }

    private String extractTextFromPdf(File file) throws IOException {
        try (PDDocument document = Loader.loadPDF(file)) {
            PDFTextStripper stripper = new PDFTextStripper();
            return stripper.getText(document);
        }
    }

    public Optional<Resume> getActiveResume(Long userId) {
        return resumeRepository.findFirstByUserIdAndIsActiveTrueOrderByUploadedAtDesc(userId);
    }

    public List<Resume> getResumes(Long userId) {
        return resumeRepository.findByUserIdAndIsActiveTrue(userId);
    }
}
