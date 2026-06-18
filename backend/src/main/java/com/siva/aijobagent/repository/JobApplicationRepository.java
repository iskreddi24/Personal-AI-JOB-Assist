package com.siva.aijobagent.repository;

import com.siva.aijobagent.entity.JobApplication;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface JobApplicationRepository extends JpaRepository<JobApplication, Long> {
    Optional<JobApplication> findByUserIdAndJobId(Long userId, Long jobId);
    Page<JobApplication> findAllByUserIdOrderByAppliedAtDesc(Long userId, Pageable pageable);
    List<JobApplication> findByUserIdAndStatus(Long userId, String status);
    long countByUserIdAndStatus(Long userId, String status);
}