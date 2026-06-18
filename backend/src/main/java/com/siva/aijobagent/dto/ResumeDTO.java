package com.siva.aijobagent.dto;

import lombok.*;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ResumeDTO {
    private Long id;
    private String fileName;
    private String rawText;
    private String extractedSkills;
    private String extractedProjects;
    private String extractedExperience;
    private Integer atsScore;
    private String missingKeywords;
    private Boolean isActive;
    private LocalDateTime uploadedAt;
}