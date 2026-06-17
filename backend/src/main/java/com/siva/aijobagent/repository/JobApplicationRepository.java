package com.siva.aijobagent.repository;

import com.siva.aijobagent.entity.JobApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface JobApplicationRepository extends JpaRepository<JobApplication, Long> {
    List<JobApplication> findByUserId(Long userId);
    List<JobApplication> findByUserIdAndStatus(Long userId, String status);
    Optional<JobApplication> findByUserIdAndJobId(Long userId, Long jobId);
}
