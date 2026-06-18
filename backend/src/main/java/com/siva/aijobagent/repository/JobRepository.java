package com.siva.aijobagent.repository;

import com.siva.aijobagent.entity.Job;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface JobRepository extends JpaRepository<Job, Long> {
    Optional<Job> findByJobId(String jobId);
    
    @Query("SELECT j FROM Job j WHERE j.matchScore >= :minScore ORDER BY j.matchScore DESC")
    Page<Job> findHighMatchJobs(Integer minScore, Pageable pageable);
    
    Page<Job> findByCompanyContainingIgnoreCaseOrTitleContainingIgnoreCase(String company, String title, Pageable pageable);
}