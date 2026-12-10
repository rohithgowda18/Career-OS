package com.careeros.coding.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.Instant;

@Data
@Entity
@Table(name = "coding_profiles")
public class CodingProfile {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private Long userId;

    private String leetcodeUsername;
    private String githubUsername;
    private String codeforcesHandle;
    private Integer dailyTarget = 2;
    private Instant updatedAt = Instant.now();
}
