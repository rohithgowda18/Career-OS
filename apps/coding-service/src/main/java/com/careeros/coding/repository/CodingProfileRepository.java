package com.careeros.coding.repository;

import com.careeros.coding.entity.CodingProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CodingProfileRepository extends JpaRepository<CodingProfile, Long> {
    Optional<CodingProfile> findByUserId(Long userId);
}
