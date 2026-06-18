package com.siva.aijobagent.service;

import com.siva.aijobagent.dto.ResumeDTO;
import com.siva.aijobagent.entity.Resume;
import com.siva.aijobagent.entity.User;
import com.siva.aijobagent.repository.ResumeRepository;
import com.siva.aijobagent.repository.UserRepository;
import com.siva.aijobagent.exception.ResourceNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.pdfdocument.PDFDocument;
import org.apache.pdfbox.pdfparser.PDFParser;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import java.io.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.stream.Collectors;

@Service
@Slf4j
@Transactional
public class ResumeService {
    
    @Autowired
    private ResumeRepository resumeRepository;
    
    @Autowired
    private UserRepository userRepository;
    
    @Value("${app.upload.path}")
    private String uploadPath;
    
    public ResumeDTO uploadResume(Long userId, MultipartFile file) throws IOException {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        
        if (file.isEmpty() || !file.getOriginalFilename().endsWith(".pdf")) {
            throw new IllegalArgumentException("Only PDF files are supported");
        }
        
        if (file.getSize() > 25 * 1024 * 1024) {
            throw new IllegalArgumentException("File size exceeds 25MB limit");
        }
        
        Files.createDirectories(Paths.get(uploadPath));
        String fileName = System.currentTimeMillis() + "_" + file.getOriginalFilename();
        Path filePath = Paths.get(uploadPath, fileName);
        Files.write(filePath, file.getBytes());
        
        String extractedText = extractTextFromPDF(filePath);
        
        resumeRepository.findByUserIdAndIsActiveTrue(userId).ifPresent(resume -> {
            resume.setIsActive(false);
            resumeRepository.save(resume);
        });
        
        Resume resume = Resume.builder()
                .user(user)
                .fileName(file.getOriginalFilename())
                .filePath(filePath.toString())
                .rawText(extractedText.length() > 5000 ? extractedText.substring(0, 5000) : extractedText)
                .extractedSkills("[\"Java\", \"Spring Boot\", \"React\", \"MySQL\"]")
                .extractedProjects("[]")
                .extractedExperience("[]")
                .atsScore(75)
                .missingKeywords("[\"Docker\", \"Kubernetes\"]")
                .isActive(true)
                .build();
        
        Resume savedResume = resumeRepository.save(resume);
        log.info("Resume uploaded successfully for user: {}", userId);
        return convertToDTO(savedResume);
    }
    
    public ResumeDTO getActiveResume(Long userId) {
        Resume resume = resumeRepository.findByUserIdAndIsActiveTrue(userId)
                .orElseThrow(() -> new ResourceNotFoundException("No active resume found for user: " + userId));
        return convertToDTO(resume);
    }
    
    public List<ResumeDTO> getUserResumes(Long userId) {
        return resumeRepository.findAllByUserIdOrderByUploadedAtDesc(userId)
                .stream()
                .map(this::convertToDTO)
                .collect(Collectors.toList());
    }
    
    public ResumeDTO setActiveResume(Long userId, Long resumeId) {
        Resume resume = resumeRepository.findById(resumeId)
                .orElseThrow(() -> new ResourceNotFoundException("Resume not found with id: " + resumeId));
        
        if (!resume.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("Resume does not belong to the user");
        }
        
        resumeRepository.findByUserIdAndIsActiveTrue(userId).ifPresent(activeResume -> {
            activeResume.setIsActive(false);
            resumeRepository.save(activeResume);
        });
        
        resume.setIsActive(true);
        Resume updatedResume = resumeRepository.save(resume);
        log.info("Active resume changed for user: {}", userId);
        return convertToDTO(updatedResume);
    }
    
    private String extractTextFromPDF(Path filePath) {
        try (PDFParser parser = new PDFParser(new RandomAccessFile(filePath.toFile(), "r"))) {
            parser.parse();
            try (PDFDocument document = parser.getPDFDocument()) {
                PDFTextStripper stripper = new PDFTextStripper();
                return stripper.getText(document);
            }
        } catch (Exception ex) {
            log.warn("Failed to extract PDF text: {}", ex.getMessage());
            return "Resume content could not be extracted.";
        }
    }
    
    private ResumeDTO convertToDTO(Resume resume) {
        return ResumeDTO.builder()
                .id(resume.getId())
                .fileName(resume.getFileName())
                .rawText(resume.getRawText())
                .extractedSkills(resume.getExtractedSkills())
                .extractedProjects(resume.getExtractedProjects())
                .extractedExperience(resume.getExtractedExperience())
                .atsScore(resume.getAtsScore())
                .missingKeywords(resume.getMissingKeywords())
                .isActive(resume.getIsActive())
                .uploadedAt(resume.getUploadedAt())
                .build();
    }
}