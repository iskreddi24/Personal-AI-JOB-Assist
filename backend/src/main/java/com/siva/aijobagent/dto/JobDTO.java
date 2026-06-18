package com.siva.aijobagent.dto;

import lombok.*;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobDTO {
    private Long id;
    private String jobId;
    private String title;
    private String company;
    private String location;
    private String jobType;
    private String experienceLevel;
    private Integer minSalary;
    private Integer maxSalary;
    private String currency;
    private String description;
    private String requirements;
    private String source;
    private String url;
    private Integer matchScore;
    private Boolean isApplied;
    private LocalDateTime postedAt;
    private LocalDateTime createdAt;
}