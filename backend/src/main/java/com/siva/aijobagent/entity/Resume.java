package com.siva.aijobagent.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import java.time.LocalDateTime;

@Entity
@Table(name = "resumes")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Resume {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "file_name", nullable = false)
    private String fileName;

    @Column(name = "file_path", nullable = false)
    private String filePath;

    @Lob
    @Column(name = "raw_text", columnDefinition = "LONGTEXT")
    private String rawText;

    @Lob
    @Column(name = "extracted_skills", columnDefinition = "LONGTEXT")
    private String extractedSkills;

    @Lob
    @Column(name = "extracted_projects", columnDefinition = "LONGTEXT")
    private String extractedProjects;

    @Lob
    @Column(name = "extracted_experience", columnDefinition = "LONGTEXT")
    private String extractedExperience;

    @Column(name = "ats_score")
    @Builder.Default
    private Integer atsScore = 0;

    @Lob
    @Column(name = "missing_keywords", columnDefinition = "LONGTEXT")
    private String missingKeywords;

    @Column(name = "is_active")
    @Builder.Default
    private Boolean isActive = true;

    @CreationTimestamp
    @Column(name = "uploaded_at", updatable = false)
    private LocalDateTime uploadedAt;
}
