package com.siva.aijobagent.dto;

import lombok.*;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobApplicationDTO {
    private Long id;
    private JobDTO job;
    private ResumeDTO resume;
    private String status;
    private String applicationUrl;
    private String coverLetter;
    private LocalDateTime appliedAt;
    private LocalDateTime interviewDate;
    private String interviewNotes;
    private LocalDateTime createdAt;
}