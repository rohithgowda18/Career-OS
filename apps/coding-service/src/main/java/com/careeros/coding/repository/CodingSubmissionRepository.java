package com.careeros.coding.repository;

import com.careeros.coding.entity.CodingSubmission;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CodingSubmissionRepository extends JpaRepository<CodingSubmission, Long> {
    List<CodingSubmission> findByUserIdOrderByIdDesc(Long userId);
    Optional<CodingSubmission> findByIdAndUserId(Long id, Long userId);
}
