package com.careeros.job.repository;

import com.careeros.job.entity.SavedJob;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SavedJobRepository extends JpaRepository<SavedJob, Long> {
    List<SavedJob> findByUserIdOrderByIdDesc(Long userId);
    List<SavedJob> findByUserIdAndStatusOrderByIdDesc(Long userId, String status);
    Optional<SavedJob> findByIdAndUserId(Long id, Long userId);
}
