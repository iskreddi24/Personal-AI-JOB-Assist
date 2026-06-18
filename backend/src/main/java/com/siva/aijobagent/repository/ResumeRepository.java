package com.siva.aijobagent.repository;

import com.siva.aijobagent.entity.Resume;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface ResumeRepository extends JpaRepository<Resume, Long> {
    Optional<Resume> findByUserIdAndIsActiveTrue(Long userId);
    List<Resume> findAllByUserIdOrderByUploadedAtDesc(Long userId);
}