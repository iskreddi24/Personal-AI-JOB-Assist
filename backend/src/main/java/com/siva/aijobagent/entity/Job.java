package com.siva.aijobagent.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import java.time.LocalDateTime;
import java.util.*;

@Entity
@Table(name = "jobs", indexes = {
    @Index(name = "idx_job_id", columnList = "job_id", unique = true),
    @Index(name = "idx_company", columnList = "company"),
    @Index(name = "idx_match_score", columnList = "match_score")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Job {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, length = 100)
    private String jobId;

    @NotBlank(message = "Job title is required")
    @Column(nullable = false)
    private String title;

    @NotBlank(message = "Company is required")
    @Column(nullable = false)
    private String company;

    @Column(length = 255)
    private String location;

    @Column(length = 100)
    private String jobType;

    @Column(length = 100)
    private String experienceLevel;

    @Column
    private Integer minSalary;

    @Column
    private Integer maxSalary;

    @Column(length = 10, columnDefinition = "VARCHAR(10) DEFAULT 'INR'")
    private String currency;

    @Column(columnDefinition = "LONGTEXT")
    private String description;

    @Column(columnDefinition = "LONGTEXT")
    private String requirements;

    @Column(length = 100, columnDefinition = "VARCHAR(100) DEFAULT 'Scraped'")
    private String source;

    @Column(length = 512)
    private String url;

    @Column(columnDefinition = "INT DEFAULT 0")
    private Integer matchScore;

    @Column(columnDefinition = "BOOLEAN DEFAULT FALSE")
    private Boolean isApplied;

    @Column
    private LocalDateTime postedAt;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "job", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private List<JobApplication> applications = new ArrayList<>();
}